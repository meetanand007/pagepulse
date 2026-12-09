import bcrypt from 'bcryptjs';
import { closePool, verifySessionTimezone } from '../db/pool';
import { executeStatement } from '../db/query';

async function main(): Promise<void> {
  await verifySessionTimezone();
  const demoPassword = process.env.DEMO_USER_PASSWORD || 'PagePulse@123';
  const hash = await bcrypt.hash(demoPassword, 10);

  const result = await executeStatement(
    `UPDATE users
     SET password_hash = ?
     WHERE email LIKE '%@pagepulse.edu'`,
    [hash]
  );

  console.log(`Updated password hashes for ${result.affectedRows} demo @pagepulse.edu accounts.`);
}

main()
  .catch((err) => {
    console.error('Failed to update demo passwords:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
