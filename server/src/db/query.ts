import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from './pool';

export type QueryParam = string | number | boolean | Date | null;

export async function queryRows<T extends RowDataPacket>(
  sql: string,
  params: QueryParam[] = [],
  conn?: PoolConnection
): Promise<T[]> {
  const executor = conn ?? pool;
  const [rows] = await executor.query<T[]>(sql, params);
  return rows;
}

export async function queryOne<T extends RowDataPacket>(
  sql: string,
  params: QueryParam[] = [],
  conn?: PoolConnection
): Promise<T | null> {
  const rows = await queryRows<T>(sql, params, conn);
  return rows[0] ?? null;
}

export async function executeStatement(
  sql: string,
  params: QueryParam[] = [],
  conn?: PoolConnection
): Promise<ResultSetHeader> {
  const executor = conn ?? pool;
  const [result] = await executor.query<ResultSetHeader>(sql, params);
  return result;
}

export async function withTransaction<T>(
  work: (conn: PoolConnection) => Promise<T>
): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (error) {
    try {
      await conn.rollback();
    } catch {
      // Preserve original transaction error
    }
    throw error;
  } finally {
    conn.release();
  }
}
