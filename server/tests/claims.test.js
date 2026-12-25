import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, beforeEach, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import request from "supertest";
import { createApp } from "../src/app.js";
import { connectDb, disconnectDb } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import { Claim } from "../src/models/Claim.js";
import { Counter } from "../src/models/Counter.js";
import { Notification } from "../src/models/Notification.js";
import { Session } from "../src/models/Session.js";
import { User } from "../src/models/User.js";

const testPassword = crypto.randomBytes(16).toString("hex");
let app;
let asha;
let rohan;
let priya;

async function loginAs(email) {
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/login")
    .send({ email, password: testPassword });
  assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(res.body)}`);
  return agent;
}

async function createClaim(agent, payload = {}) {
  return agent.post("/api/claims").send({
    category: "Travel",
    amount: 10000,
    purpose: "Client visit",
    ...payload,
  });
}

describe("ClaimNow API", () => {
  before(async () => {
    // Safety guard so tests never wipe a non-test database.
    const dbUri = env.mongoTestUri;
    assert.match(
      dbUri,
      /test/i,
      `Refusing to run destructive tests against non-test URI: ${dbUri}`
    );

    await connectDb(dbUri);
    app = createApp();
  });

  beforeEach(async () => {
    await Promise.all([
      Claim.deleteMany({}),
      Counter.deleteMany({}),
      Notification.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({}),
    ]);

    const passwordHash = await bcrypt.hash(testPassword, 4);
    [asha, rohan, priya] = await User.insertMany([
      {
        name: "Asha Rao",
        email: "asha.test@claimnow.example",
        passwordHash,
        role: "employee",
      },
      {
        name: "Rohan Mehta",
        email: "rohan.test@claimnow.example",
        passwordHash,
        role: "employee",
      },
      {
        name: "Priya Nair",
        email: "priya.test@claimnow.example",
        passwordHash,
        role: "finance",
      },
    ]);
  });

  after(async () => {
    await Promise.all([
      Claim.deleteMany({}),
      Counter.deleteMany({}),
      Notification.deleteMany({}),
      Session.deleteMany({}),
      User.deleteMany({}),
    ]);
    await disconnectDb();
  });

  it("blocks unauthenticated access to claims", async () => {
    const res = await request(app).get("/api/claims");
    assert.equal(res.status, 401);
  });

  it("rejects a zero (and negative) amount and saves no record", async () => {
    const ashaAgent = await loginAs(asha.email);

    const zeroRes = await createClaim(ashaAgent, { amount: 0 });
    assert.equal(zeroRes.status, 400);
    assert.ok(zeroRes.body.details?.amount);

    const negativeRes = await createClaim(ashaAgent, { amount: -250 });
    assert.equal(negativeRes.status, 400);
    assert.ok(negativeRes.body.details?.amount);

    assert.equal(await Claim.countDocuments(), 0);
  });

  it("rejects blank purpose and invalid category without saving", async () => {
    const ashaAgent = await loginAs(asha.email);

    const res = await createClaim(ashaAgent, {
      category: "Office Supplies",
      purpose: "   ",
    });
    assert.equal(res.status, 400);
    assert.ok(res.body.details?.category);
    assert.ok(res.body.details?.purpose);
    assert.equal(await Claim.countDocuments(), 0);
  });

  it("ignores client-supplied employeeId, role, and status on claim creation", async () => {
    const ashaAgent = await loginAs(asha.email);

    const res = await createClaim(ashaAgent, {
      employeeId: rohan._id.toString(),
      role: "finance",
      status: "Approved",
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.claim.employeeId, asha._id.toString());
    assert.equal(res.body.claim.employeeName, asha.name);
    assert.equal(res.body.claim.status, "Pending");
    assert.match(res.body.claim.claimCode, /^CLM-\d{4}$/);
    assert.equal(res.body.claim.history.length, 1);
    assert.equal(res.body.claim.history[0].actorName, asha.name);
    assert.equal(res.body.claim.history[0].status, "Pending");
    assert.ok(res.body.claim.history[0].timestamp);
  });

  it("prevents an employee from accessing another employee's claim", async () => {
    const ashaAgent = await loginAs(asha.email);
    const rohanAgent = await loginAs(rohan.email);
    const priyaAgent = await loginAs(priya.email);

    const created = await createClaim(ashaAgent, {
      category: "Meals",
      amount: 1200,
      purpose: "Client lunch",
    });
    assert.equal(created.status, 201);
    const claimId = created.body.claim.id;

    // Direct access by another employee must be denied
    const detailRes = await rohanAgent.get(`/api/claims/${claimId}`);
    assert.equal(detailRes.status, 403);

    // List for another employee must exclude Asha's claim
    const rohanList = await rohanAgent.get("/api/claims");
    assert.equal(rohanList.status, 200);
    assert.equal(rohanList.body.claims.length, 0);

    // Finance can see all claims
    const financeList = await priyaAgent.get("/api/claims");
    assert.equal(financeList.status, 200);
    assert.equal(financeList.body.claims.length, 1);
    assert.equal(financeList.body.claims[0].id, claimId);
  });

  it("prevents employees from approving or rejecting claims", async () => {
    const ashaAgent = await loginAs(asha.email);
    const created = await createClaim(ashaAgent);
    const claimId = created.body.claim.id;

    const approveRes = await ashaAgent.post(`/api/claims/${claimId}/approve`);
    assert.equal(approveRes.status, 403);

    const rejectRes = await ashaAgent
      .post(`/api/claims/${claimId}/reject`)
      .send({ reason: "Self reject" });
    assert.equal(rejectRes.status, 403);

    const saved = await Claim.findById(claimId);
    assert.equal(saved.status, "Pending");
  });

  it("fails when rejecting without a reason and leaves claim Pending", async () => {
    const ashaAgent = await loginAs(asha.email);
    const priyaAgent = await loginAs(priya.email);

    const created = await createClaim(ashaAgent);
    const claimId = created.body.claim.id;

    const missingRes = await priyaAgent.post(`/api/claims/${claimId}/reject`).send({});
    assert.equal(missingRes.status, 400);
    assert.ok(missingRes.body.details?.reason);

    const blankRes = await priyaAgent
      .post(`/api/claims/${claimId}/reject`)
      .send({ reason: "   " });
    assert.equal(blankRes.status, 400);
    assert.ok(blankRes.body.details?.reason);

    const stillPending = await Claim.findById(claimId);
    assert.equal(stillPending.status, "Pending");
    assert.equal(stillPending.history.length, 1);

    // Rejecting with a valid reason succeeds and appends history
    const okRes = await priyaAgent
      .post(`/api/claims/${claimId}/reject`)
      .send({ reason: "Receipt missing" });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.claim.status, "Rejected");
    assert.equal(okRes.body.claim.rejectionReason, "Receipt missing");
    assert.equal(okRes.body.claim.history.length, 2);
    assert.equal(okRes.body.claim.history[1].actorName, priya.name);
    assert.equal(okRes.body.claim.history[1].status, "Rejected");
  });

  it("rejects a second decision on an already completed claim", async () => {
    const ashaAgent = await loginAs(asha.email);
    const priyaAgent = await loginAs(priya.email);

    const created = await createClaim(ashaAgent);
    const claimId = created.body.claim.id;

    const first = await priyaAgent.post(`/api/claims/${claimId}/approve`);
    assert.equal(first.status, 200);
    assert.equal(first.body.claim.status, "Approved");
    assert.equal(first.body.claim.history.length, 2);

    const secondApprove = await priyaAgent.post(`/api/claims/${claimId}/approve`);
    assert.equal(secondApprove.status, 409);

    const secondReject = await priyaAgent
      .post(`/api/claims/${claimId}/reject`)
      .send({ reason: "Changed mind" });
    assert.equal(secondReject.status, 409);

    const saved = await Claim.findById(claimId);
    assert.equal(saved.status, "Approved");
    assert.equal(saved.history.length, 2);
  });

  it("allows only one decision when two Finance requests arrive concurrently", async () => {
    const ashaAgent = await loginAs(asha.email);
    const financeAgentOne = await loginAs(priya.email);
    const financeAgentTwo = await loginAs(priya.email);

    const created = await createClaim(ashaAgent);
    const claimId = created.body.claim.id;

    const [resA, resB] = await Promise.all([
      financeAgentOne.post(`/api/claims/${claimId}/approve`),
      financeAgentTwo
        .post(`/api/claims/${claimId}/reject`)
        .send({ reason: "Duplicate review" }),
    ]);

    const statuses = [resA.status, resB.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    const saved = await Claim.findById(claimId);
    assert.ok(["Approved", "Rejected"].includes(saved.status));
    assert.equal(saved.history.length, 2);
  });

  it("filters claims by status and rejects unknown status values", async () => {
    const ashaAgent = await loginAs(asha.email);
    const priyaAgent = await loginAs(priya.email);

    const c1 = await createClaim(ashaAgent, { purpose: "One" });
    await createClaim(ashaAgent, { purpose: "Two" });
    await priyaAgent.post(`/api/claims/${c1.body.claim.id}/approve`);

    const pendingRes = await priyaAgent.get("/api/claims?status=Pending");
    assert.equal(pendingRes.status, 200);
    assert.equal(pendingRes.body.claims.length, 1);
    assert.equal(pendingRes.body.claims[0].purpose, "Two");

    const approvedRes = await priyaAgent.get("/api/claims?status=Approved");
    assert.equal(approvedRes.status, 200);
    assert.equal(approvedRes.body.claims.length, 1);
    assert.equal(approvedRes.body.claims[0].purpose, "One");

    const invalidRes = await priyaAgent.get("/api/claims?status=Draft");
    assert.equal(invalidRes.status, 400);
  });

  it("notifies Finance when a new claim is submitted and restricts bell API to Finance", async () => {
    const ashaAgent = await loginAs(asha.email);
    const priyaAgent = await loginAs(priya.email);

    // Employees cannot access Finance notifications
    const employeeNotifRes = await ashaAgent.get("/api/notifications");
    assert.equal(employeeNotifRes.status, 403);

    const created = await createClaim(ashaAgent, {
      category: "Travel",
      amount: 10000,
      purpose: "Client visit",
    });
    assert.equal(created.status, 201);

    const listRes = await priyaAgent.get("/api/notifications");
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.unreadCount, 1);
    assert.equal(listRes.body.notifications.length, 1);
    assert.equal(listRes.body.notifications[0].claimId, created.body.claim.id);
    assert.equal(listRes.body.notifications[0].isRead, false);
    assert.match(listRes.body.notifications[0].message, /CLM-0001/);

    const readOneRes = await priyaAgent.patch(
      `/api/notifications/${listRes.body.notifications[0].id}/read`
    );
    assert.equal(readOneRes.status, 200);
    assert.equal(readOneRes.body.unreadCount, 0);
    assert.equal(readOneRes.body.notification.isRead, true);

    await createClaim(ashaAgent, {
      category: "Meals",
      amount: 500,
      purpose: "Coffee meeting",
    });
    const markAllRes = await priyaAgent.post("/api/notifications/read-all");
    assert.equal(markAllRes.status, 200);
    assert.equal(markAllRes.body.unreadCount, 0);
  });
});
