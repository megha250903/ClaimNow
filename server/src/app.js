import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "./config/env.js";
import authRoutes from "./routes/auth.js";
import claimRoutes from "./routes/claims.js";
import notificationRoutes from "./routes/notifications.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());

  if (env.clientOrigin) {
    app.use(
      cors({
        origin: env.clientOrigin,
        credentials: true,
      })
    );
  }

  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/api/health", (req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? "ok" : "degraded",
      database: dbReady ? "connected" : "disconnected",
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/claims", claimRoutes);
  app.use("/api/notifications", notificationRoutes);

  // Unknown API routes always return JSON 404
  app.use("/api", notFoundHandler);

  // Serve built React app in production (single-service deploy avoids cross-site cookie issues)
  const clientDistDir = path.resolve(__dirname, "../../client/dist");
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get("*", (req, res) => {
      res.sendFile(path.join(clientDistDir, "index.html"));
    });
  } else {
    app.use(notFoundHandler);
  }

  app.use(errorHandler);
  return app;
}
