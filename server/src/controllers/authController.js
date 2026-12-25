import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { Session } from "../models/Session.js";
import { createSession, getCookieOptions } from "../middleware/auth.js";

const DEMO_ACCOUNTS = [
  { name: "Asha Rao", email: "asha.rao@claimnow.example", role: "Employee" },
  { name: "Rohan Mehta", email: "rohan.mehta@claimnow.example", role: "Employee" },
  { name: "Priya Nair", email: "priya.nair@claimnow.example", role: "Finance" },
];

// Exposes fictional demo credentials only when explicitly enabled (never hardcoded in source).
export function getDemoConfig(req, res) {
  const autofillEnabled = Boolean(env.enableDemoAutofill && env.demoPassword);
  return res.json({
    enabled: autofillEnabled,
    accounts: DEMO_ACCOUNTS,
    ...(autofillEnabled ? { demoPassword: env.demoPassword } : {}),
  });
}

export async function login(req, res, next) {
  try {
    const email =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const rawToken = await createSession(user._id);
    res.cookie(env.sessionCookieName, rawToken, getCookieOptions());

    return res.json({ user: user.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
}

export async function logout(req, res, next) {
  try {
    await Session.deleteOne({ tokenHash: req.sessionTokenHash });
    res.clearCookie(env.sessionCookieName, {
      httpOnly: true,
      sameSite: "lax",
      secure: env.cookieSecure,
      path: "/",
    });
    return res.json({ message: "Logged out." });
  } catch (err) {
    return next(err);
  }
}

export function getMe(req, res) {
  return res.json({ user: req.user.toPublicJSON() });
}
