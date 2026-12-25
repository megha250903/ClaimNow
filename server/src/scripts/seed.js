import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { connectDb, disconnectDb } from "../config/db.js";
import { User } from "../models/User.js";
import { Claim } from "../models/Claim.js";
import { Counter } from "../models/Counter.js";

const FICTIONAL_USERS = [
  {
    name: "Asha Rao",
    email: "asha.rao@claimnow.example",
    role: "employee",
  },
  {
    name: "Rohan Mehta",
    email: "rohan.mehta@claimnow.example",
    role: "employee",
  },
  {
    name: "Priya Nair",
    email: "priya.nair@claimnow.example",
    role: "finance",
  },
];

async function seed() {
  if (!env.demoPassword) {
    console.error(
      "DEMO_PASSWORD is not set. Copy .env.example to .env and set DEMO_PASSWORD before running seed."
    );
    process.exit(1);
  }

  await connectDb(env.mongoUri);
  console.log("Connected to MongoDB.");

  const passwordHash = await bcrypt.hash(env.demoPassword, 10);
  const usersByEmail = {};

  for (const data of FICTIONAL_USERS) {
    const user = await User.findOneAndUpdate(
      { email: data.email },
      { $set: { name: data.name, role: data.role, passwordHash } },
      { new: true, upsert: true }
    );
    usersByEmail[data.email] = user;
    console.log(`Seeded user: ${user.name} <${user.email}> (${user.role})`);
  }

  const existingCount = await Claim.countDocuments();
  if (existingCount === 0) {
    const asha = usersByEmail["asha.rao@claimnow.example"];
    const rohan = usersByEmail["rohan.mehta@claimnow.example"];
    const priya = usersByEmail["priya.nair@claimnow.example"];

    const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const sampleClaims = [
      {
        claimCode: "CLM-0001",
        employeeId: asha._id,
        employeeName: asha.name,
        category: "Travel",
        amount: 4250,
        purpose: "Airport cab and metro pass for Bengaluru workshop",
        status: "Approved",
        rejectionReason: null,
        decidedBy: priya._id,
        decidedAt: daysAgo(4),
        createdAt: daysAgo(6),
        history: [
          {
            status: "Pending",
            actorId: asha._id,
            actorName: asha.name,
            actorRole: asha.role,
            note: "Claim submitted",
            timestamp: daysAgo(6),
          },
          {
            status: "Approved",
            actorId: priya._id,
            actorName: priya.name,
            actorRole: priya.role,
            note: "Claim approved",
            timestamp: daysAgo(4),
          },
        ],
      },
      {
        claimCode: "CLM-0002",
        employeeId: asha._id,
        employeeName: asha.name,
        category: "Meals",
        amount: 1450,
        purpose: "Team lunch during quarterly planning",
        status: "Pending",
        rejectionReason: null,
        decidedBy: null,
        decidedAt: null,
        createdAt: daysAgo(2),
        history: [
          {
            status: "Pending",
            actorId: asha._id,
            actorName: asha.name,
            actorRole: asha.role,
            note: "Claim submitted",
            timestamp: daysAgo(2),
          },
        ],
      },
      {
        claimCode: "CLM-0003",
        employeeId: rohan._id,
        employeeName: rohan.name,
        category: "Travel",
        amount: 7800,
        purpose: "Return train tickets for Pune partner meeting",
        status: "Pending",
        rejectionReason: null,
        decidedBy: null,
        decidedAt: null,
        createdAt: daysAgo(1),
        history: [
          {
            status: "Pending",
            actorId: rohan._id,
            actorName: rohan.name,
            actorRole: rohan.role,
            note: "Claim submitted",
            timestamp: daysAgo(1),
          },
        ],
      },
      {
        claimCode: "CLM-0004",
        employeeId: rohan._id,
        employeeName: rohan.name,
        category: "Meals",
        amount: 2600,
        purpose: "Weekend dinner without client attendee list",
        status: "Rejected",
        rejectionReason: "Missing itemized receipt and attendee details",
        decidedBy: priya._id,
        decidedAt: daysAgo(3),
        createdAt: daysAgo(5),
        history: [
          {
            status: "Pending",
            actorId: rohan._id,
            actorName: rohan.name,
            actorRole: rohan.role,
            note: "Claim submitted",
            timestamp: daysAgo(5),
          },
          {
            status: "Rejected",
            actorId: priya._id,
            actorName: priya.name,
            actorRole: priya.role,
            note: "Missing itemized receipt and attendee details",
            timestamp: daysAgo(3),
          },
        ],
      },
    ];

    await Claim.insertMany(sampleClaims);
    await Counter.findOneAndUpdate(
      { _id: "claim" },
      { $set: { seq: sampleClaims.length } },
      { upsert: true }
    );
    console.log(`Seeded ${sampleClaims.length} fictional sample claims.`);
  } else {
    console.log(`Claims collection already has ${existingCount} record(s); skipping sample claims.`);
  }

  await disconnectDb();
  console.log("Seed complete.");
}

seed().catch(async (err) => {
  console.error("Seed failed:", err);
  await disconnectDb();
  process.exit(1);
});
