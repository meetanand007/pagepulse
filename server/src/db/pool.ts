import type { PoolConnection as CorePoolConnection } from 'mysql2';
import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';
import { env } from '../config/env';

export const pool: Pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  ...(env.DB_SSL === 'disabled'
    ? {}
    : { ssl: { rejectUnauthorized: env.DB_SSL === 'required' } }),
  waitForConnections: true,
  connectionLimit: env.DB_POOL_LIMIT,
  queueLimit: 0,
  timezone: env.LIBRARY_TIMEZONE,
  dateStrings: true,
  namedPlaceholders: false,
});

// Ensure every newly created physical MySQL connection sets the library session timezone.
// PromisePool forwards 'connection' from the underlying core mysql2 pool, passing a
// callback-style PoolConnection whose queued SET time_zone runs before caller queries.
pool.on('connection', (connection) => {
  const coreConn = connection as unknown as CorePoolConnection;
  coreConn.query('SET time_zone = ?', [env.LIBRARY_TIMEZONE], (err) => {
    if (err) {
      console.error('Failed to set MySQL session time_zone on new connection:', err.message);
    }
  });
});

interface SessionTimezoneRow extends RowDataPacket {
  ok: number;
  sessionTimeZone: string;
  libraryDate: string;
}

export async function verifySessionTimezone(): Promise<{
  ok: boolean;
  sessionTimeZone: string;
  libraryDate: string;
}> {
  const [rows] = await pool.query<SessionTimezoneRow[]>(
    'SELECT 1 AS ok, @@session.time_zone AS sessionTimeZone, CAST(CURDATE() AS CHAR) AS libraryDate'
  );
  const row = rows[0];
  if (!row) {
    throw new Error('Database session timezone verification returned no rows');
  }
  if (row.sessionTimeZone !== env.LIBRARY_TIMEZONE) {
    throw new Error(
      `Expected MySQL session time_zone ${env.LIBRARY_TIMEZONE}, got ${row.sessionTimeZone}`
    );
  }
  return {
    ok: row.ok === 1,
    sessionTimeZone: row.sessionTimeZone,
    libraryDate: row.libraryDate,
  };
}

export async function closePool(): Promise<void> {
  await pool.end();
}
