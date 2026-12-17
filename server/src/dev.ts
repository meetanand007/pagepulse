import app from './app';
import { env } from './config/env';
import { closePool, verifySessionTimezone } from './db/pool';
import { startServerWithDependencies } from './startup';

async function main(): Promise<void> {
  const { shutdown } = await startServerWithDependencies({
    app,
    port: env.PORT,
    verifyConnection: verifySessionTimezone,
    closeDatabase: closePool,
  });

  const handleSignal = async (): Promise<void> => {
    await shutdown();
    process.exit(0);
  };

  process.on('SIGINT', () => void handleSignal());
  process.on('SIGTERM', () => void handleSignal());
}

main().catch((err) => {
  console.error('Failed to start PagePulse API:', err instanceof Error ? err.message : err);
  process.exit(1);
});
