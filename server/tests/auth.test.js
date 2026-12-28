import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import app from '../src/app.js';
import { connectTestDB, clearTestDB, disconnectTestDB, createUserWithToken } from './helpers.js';

describe('Authentication & RBAC', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    process.env.NODE_ENV = 'test';
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('registers a user as default agent even if role is supplied, and logs in successfully', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice Agent', email: 'alice@crm.test', password: 'Password123!', role: 'admin' });

    expect(reg.status).toBe(201);
    expect(reg.body.success).toBe(true);
    expect(reg.body.user.role).toBe('agent');
    expect(reg.headers['set-cookie']).toBeDefined();

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'alice@crm.test', password: 'Password123!' });

    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe('alice@crm.test');
    expect(login.headers['set-cookie']).toBeDefined();
  });

  it('rejects invalid login credentials', async () => {
    await createUserWithToken({ email: 'bob@crm.test', password: 'Password123!' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'bob@crm.test', password: 'WrongPassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('rejects missing or invalid JWT tokens', async () => {
    const missing = await request(app).get('/api/properties');
    expect(missing.status).toBe(401);

    const invalid = await request(app)
      .get('/api/properties')
      .set('Authorization', 'Bearer not-a-valid-jwt');
    expect(invalid.status).toBe(401);
  });

  it('prevents viewer role from creating, updating, or deleting records', async () => {
    const { authHeader: agentAuth } = await createUserWithToken({ role: 'agent' });
    const { authHeader: viewerAuth } = await createUserWithToken({ role: 'viewer' });

    const created = await request(app)
      .post('/api/properties')
      .set('Authorization', agentAuth)
      .send({ title: 'Skyline Flat', price: 50000, address: { city: 'Bengaluru' } });
    expect(created.status).toBe(201);

    const id = created.body.data._id;

    expect((await request(app).get('/api/properties').set('Authorization', viewerAuth)).status).toBe(200);
    expect(
      (await request(app).post('/api/properties').set('Authorization', viewerAuth).send({ title: 'X', price: 1, address: { city: 'Pune' } })).status
    ).toBe(403);
    expect(
      (await request(app).put(`/api/properties/${id}`).set('Authorization', viewerAuth).send({ title: 'Updated' })).status
    ).toBe(403);
    expect(
      (await request(app).delete(`/api/properties/${id}`).set('Authorization', viewerAuth)).status
    ).toBe(403);
  });

  it('rejects unauthorized role switching in production', async () => {
    const { authHeader: agentAuth } = await createUserWithToken({ role: 'agent' });
    process.env.NODE_ENV = 'production';

    const res = await request(app)
      .post('/api/auth/switch-role')
      .set('Authorization', agentAuth)
      .send({ role: 'admin' });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('allows only admin and manager to view the user list', async () => {
    const { authHeader: adminAuth } = await createUserWithToken({ role: 'admin' });
    const { authHeader: managerAuth } = await createUserWithToken({ role: 'manager' });
    const { authHeader: agentAuth } = await createUserWithToken({ role: 'agent' });
    const { authHeader: viewerAuth } = await createUserWithToken({ role: 'viewer' });

    expect((await request(app).get('/api/auth/users').set('Authorization', adminAuth)).status).toBe(200);
    expect((await request(app).get('/api/auth/users').set('Authorization', managerAuth)).status).toBe(200);
    expect((await request(app).get('/api/auth/users').set('Authorization', agentAuth)).status).toBe(403);
    expect((await request(app).get('/api/auth/users').set('Authorization', viewerAuth)).status).toBe(403);
  });
});
