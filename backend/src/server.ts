import { createApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./config/db";

async function bootstrap() {
  const app = createApp();

  // Verify DB connectivity at startup (fails fast on bad configuration).
  await prisma.$connect();

  const server = app.listen(env.port, () => {
    console.log(`[inu-campserve] API listening on http://localhost:${env.port}`);
    console.log(`[inu-campserve] Health: http://localhost:${env.port}/health`);
  });

  const shutdown = async (signal: string) => {
    console.log(`[inu-campserve] Received ${signal}. Shutting down...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

bootstrap().catch(async (error) => {
  console.error("[inu-campserve] Failed to start server:", error);
  await prisma.$disconnect().catch(() => undefined);
  process.exit(1);
});
