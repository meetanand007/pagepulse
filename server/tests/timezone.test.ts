import type { RowDataPacket } from 'mysql2/promise';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { closePool, pool, verifySessionTimezone } from '../src/db/pool';

interface ConnectionTzRow extends RowDataPacket {
  connId: number;
  sessionTimeZone: string;
  globalTimeZone: string;
  libraryDate: string;
}

describe('MySQL connection pool session timezone (+05:30)', () => {
  afterAll(async () => {
    await closePool();
  });

  it('sets @@session.time_zone to +05:30 on every newly created pooled connection', async () => {
    const connections = await Promise.all([
      pool.getConnection(),
      pool.getConnection(),
      pool.getConnection(),
      pool.getConnection(),
    ]);

    try {
      const results = await Promise.all(
        connections.map(async (conn) => {
          const [rows] = await conn.query<ConnectionTzRow[]>(
            'SELECT CONNECTION_ID() AS connId, @@session.time_zone AS sessionTimeZone, @@global.time_zone AS globalTimeZone, CAST(CURDATE() AS CHAR) AS libraryDate'
          );
          return rows[0];
        })
      );

      const distinctConnIds = new Set<number>();
      for (const row of results) {
        expect(row).toBeDefined();
        expect(row?.sessionTimeZone).toBe('+05:30');
        expect(row?.libraryDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        if (row) {
          distinctConnIds.add(row.connId);
        }
      }

      // Confirm 4 distinct physical MySQL sessions were acquired and initialized
      expect(distinctConnIds.size).toBe(4);
    } finally {
      for (const conn of connections) {
        conn.release();
      }
    }
  });

  it('passes verifySessionTimezone() health helper', async () => {
    const check = await verifySessionTimezone();
    expect(check.ok).toBe(true);
    expect(check.sessionTimeZone).toBe('+05:30');
    expect(check.libraryDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('reports +05:30 timezone on GET /api/v1/health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      success: true,
      data: {
        status: 'ok',
        database: 'connected',
        timezone: '+05:30',
      },
    });
  });
});
