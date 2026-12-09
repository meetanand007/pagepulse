import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import app from '../src/app';
import { loadEnv } from '../src/config/env';
import { closePool } from '../src/db/pool';
import { executeStatement } from '../src/db/query';

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || 'PagePulse@123';
const TEST_DOMAIN = '@pagepulse.test';

describe('Environment, Authentication & Admin RBAC', () => {
  afterAll(async () => {
    await executeStatement('DELETE FROM users WHERE email LIKE ?', [`%${TEST_DOMAIN}`]);
    await closePool();
  });

  it('rejects missing required environment variables at startup', () => {
    expect(() => loadEnv({} as NodeJS.ProcessEnv)).toThrow(/Invalid environment configuration/);
  });

  it('registers a student, enforces student-only role, and rejects duplicates', async () => {
    const uniqueSuffix = Date.now();
    const email = `test.student.${uniqueSuffix}${TEST_DOMAIN}`;
    const studentId = `TST${String(uniqueSuffix).slice(-6)}`;

    // Reject privileged role injection on public registration
    const privilegeAttempt = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Role Spoof',
      email: `test.spoof.${uniqueSuffix}${TEST_DOMAIN}`,
      password: 'Password123!',
      studentId: `SPF${String(uniqueSuffix).slice(-6)}`,
      role: 'admin',
    });
    expect(privilegeAttempt.status).toBe(422);
    expect(privilegeAttempt.body.success).toBe(false);

    // Register valid student
    const regRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Test Student',
      email,
      password: 'Password123!',
      studentId,
      department: 'Computer Science',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data.token).toBeTypeOf('string');
    expect(regRes.body.data.user).toMatchObject({
      fullName: 'Test Student',
      email,
      studentId,
      role: 'student',
      isActive: true,
    });
    expect(regRes.body.data.user).not.toHaveProperty('password_hash');
    expect(regRes.body.data.user).not.toHaveProperty('passwordHash');

    // Duplicate email rejected with 409
    const dupRes = await request(app).post('/api/v1/auth/register').send({
      fullName: 'Duplicate Student',
      email,
      password: 'Password123!',
      studentId: `DUP${String(uniqueSuffix).slice(-6)}`,
    });
    expect(dupRes.status).toBe(409);

    // Login succeeds for new student
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email,
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toBeTypeOf('string');

    // /auth/me succeeds with token and fails without token
    const meUnauth = await request(app).get('/api/v1/auth/me');
    expect(meUnauth.status).toBe(401);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(email);

    // Student cannot access admin /users endpoint
    const studentUsersRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);
    expect(studentUsersRes.status).toBe(403);
  });

  it('blocks wrong passwords (401) and inactive accounts (403)', async () => {
    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@pagepulse.edu',
      password: 'WrongPassword999!',
    });
    expect(badLogin.status).toBe(401);

    const inactiveLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'kabir.m@pagepulse.edu',
      password: DEMO_PASSWORD,
    });
    expect(inactiveLogin.status).toBe(403);
    expect(inactiveLogin.body.error.code).toBe('ACCOUNT_INACTIVE');
  });

  it('enforces admin-only /users management and prevents self-deactivation', async () => {
    // Librarian login succeeds on /auth/login, blocked on /users
    const libLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'rajesh.lib@pagepulse.edu',
      password: DEMO_PASSWORD,
    });
    expect(libLogin.status).toBe(200);
    expect(libLogin.body.data.user.role).toBe('librarian');

    const libUsersRes = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${libLogin.body.data.token}`);
    expect(libUsersRes.status).toBe(403);

    // Admin login succeeds and manages users
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@pagepulse.edu',
      password: DEMO_PASSWORD,
    });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.token as string;
    const adminUserId = adminLogin.body.data.user.userId as number;

    const listRes = await request(app)
      .get('/api/v1/users?page=1&limit=5')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.meta).toMatchObject({ page: 1, limit: 5 });
    expect(Array.isArray(listRes.body.data)).toBe(true);

    // Admin cannot deactivate own account
    const selfDeactivate = await request(app)
      .patch(`/api/v1/users/${adminUserId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(selfDeactivate.status).toBe(409);

    // Admin can create a librarian and toggle status
    const suffix = Date.now();
    const createLib = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'Test Librarian',
        email: `test.lib.${suffix}${TEST_DOMAIN}`,
        password: 'Password123!',
        role: 'librarian',
        department: 'Central Library',
      });
    expect(createLib.status).toBe(201);
    expect(createLib.body.data.user.role).toBe('librarian');
    expect(createLib.body.data.user.studentId).toBeNull();

    const newLibId = createLib.body.data.user.userId as number;
    const deactivateLib = await request(app)
      .patch(`/api/v1/users/${newLibId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivateLib.status).toBe(200);
    expect(deactivateLib.body.data.user.isActive).toBe(false);
  });
});
