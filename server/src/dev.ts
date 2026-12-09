import app from './app';
import { env } from './config/env';
import { closePool, verifySessionTimezone } from './db/pool';

async function startServer(): Promise<void> {
  const dbCheck = await verifySessionTimezone();
  console.log(
    `MySQL connected (session time_zone=${dbCheck.sessionTimeZone}, libraryDate=${dbCheck.libraryDate})`
  );

  const server = app.listen(env.PORT, () => {
    console.log(`PagePulse API listening on http://localhost:${env.PORT}/api/v1`);
  });

  const shutdown = async (): Promise<void> => {
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start PagePulse API:', err instanceof Error ? err.message : err);
  process.exit(1);
});
