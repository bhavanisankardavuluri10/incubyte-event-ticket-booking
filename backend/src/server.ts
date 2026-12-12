import "dotenv/config";
import { app } from "./app.js";
import { parseEnv } from "./config/env.js";
import { connectMongo, disconnectMongo } from "./db/mongoose.js";

async function start(): Promise<void> {
  const config = parseEnv();

  if (!config.mongodbUri) {
    throw new Error("MONGODB_URI is required to start the API.");
  }

  await connectMongo(config.mongodbUri);
  console.info("MongoDB connected.");

  const server = app.listen(config.port, () => {
    console.info(
      `CrowdCue API listening on port ${config.port} (email=${config.emailProvider})`,
    );
  });

  const shutdown = async () => {
    server.close(() => undefined);
    await disconnectMongo();
    process.exit(0);
  };

  process.once("SIGINT", () => void shutdown());
  process.once("SIGTERM", () => void shutdown());
}

void start();
