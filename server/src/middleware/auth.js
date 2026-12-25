import crypto from "node:crypto";
import { env } from "../config/env.js";
import { Session } from "../models/Session.js";
import { User } from "../models/User.js";

export function hashSessionToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: env.cookieSecure,
    path: "/",
    maxAge: env.sessionTtlHours * 60 * 60 * 1000,
  };
}

export async function createSession(userId) {
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + env.sessionTtlHours * 60 * 60 * 1000);

  await Session.create({ tokenHash, userId, expiresAt });
  return rawToken;
}

export async function requireAuth(req, res, next) {
  try {
    const rawToken = req.cookies?.[env.sessionCookieName];
    if (!rawToken || typeof rawToken !== "string") {
      return res.status(401).json({ error: "Authentication required." });
    }

    const tokenHash = hashSessionToken(rawToken);
    const session = await Session.findOne({
      tokenHash,
      expiresAt: { $gt: new Date() },
    }).lean();

    if (!session) {
      return res.status(401).json({ error: "Session expired or invalid." });
    }

    const user = await User.findById(session.userId);
    if (!user) {
      await Session.deleteOne({ _id: session._id });
      return res.status(401).json({ error: "User account not found." });
    }

    // Never trust userId or role sent by the client; always attach DB-verified user.
    req.user = user;
    req.sessionTokenHash = tokenHash;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ error: "You do not have permission to perform this action." });
    }
    return next();
  };
}
