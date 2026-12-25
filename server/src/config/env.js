import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load repo-root .env so commands work from either root or server/
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

function parseBoolean(value, fallback) {
  if (value === undefined || value === "") return fallback;
  return value.toLowerCase() === "true";
}

function parsePositiveInt(value, fallback) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : fallback;
}

const nodeEnv = process.env.NODE_ENV || "development";

export const env = {
  nodeEnv,
  isProduction: nodeEnv === "production",
  port: parsePositiveInt(process.env.PORT, 5000),
  mongoUri: process.env.MONGO_URI || "mongodb://127.0.0.1:27017/claimnow",
  mongoTestUri:
    process.env.MONGO_TEST_URI || "mongodb://127.0.0.1:27017/claimnow_test",
  sessionCookieName: "claimnow_session",
  sessionTtlHours: parsePositiveInt(process.env.SESSION_TTL_HOURS, 24),
  cookieSecure: parseBoolean(process.env.COOKIE_SECURE, nodeEnv === "production"),
  clientOrigin: process.env.CLIENT_ORIGIN || "",
  demoPassword: process.env.DEMO_PASSWORD || "",
  enableDemoAutofill: parseBoolean(
    process.env.ENABLE_DEMO_AUTOFILL,
    nodeEnv !== "production"
  ),
};
