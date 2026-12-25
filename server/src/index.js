import { env } from "./config/env.js";
import { connectDb, disconnectDb } from "./config/db.js";
import { createApp } from "./app.js";

async function start() {
  await connectDb(env.mongoUri);
  console.log("Connected to MongoDB.");

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`ClaimNow server listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    console.log("\nShutting down...");
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
