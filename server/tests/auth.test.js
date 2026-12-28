import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { connectTestDB, clearTestDB, disconnectTestDB, createUserWithToken } from './helpers.js';

describe('Authentication & RBAC', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalRoleSwitcher = process.env.ENABLE_ROLE_SWITCHER;

  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    process.env.NODE_ENV = 'test';
    delete process.env.ENABLE_ROLE_SWITCHER;
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalRoleSwitcher === undefined) {
      delete process.env.ENABLE_ROLE_SWITCHER;
    } else {
      process.env.ENABLE_ROLE_SWITCHER = originalRoleSwitcher;
    }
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

  it('disables role switching in production even for admins and even if ENABLE_ROLE_SWITCHER=true', async () => {
    const { authHeader: adminAuth } = await createUserWithToken({ role: 'admin' });
    process.env.NODE_ENV = 'production';
    process.env.ENABLE_ROLE_SWITCHER = 'true';

    const res = await request(app)
      .post('/api/auth/switch-role')
      .set('Authorization', adminAuth)
      .send({ role: 'viewer' });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('allows role switching only when NODE_ENV=development and ENABLE_ROLE_SWITCHER=true', async () => {
    const { authHeader: agentAuth } = await createUserWithToken({ role: 'agent' });
    process.env.NODE_ENV = 'development';

    const disabledByDefault = await request(app)
      .post('/api/auth/switch-role')
      .set('Authorization', agentAuth)
      .send({ role: 'viewer' });
    expect(disabledByDefault.status).toBe(403);

    process.env.ENABLE_ROLE_SWITCHER = 'true';
    const enabledRes = await request(app)
      .post('/api/auth/switch-role')
      .set('Authorization', agentAuth)
      .send({ role: 'viewer' });
    expect(enabledRes.status).toBe(200);
    expect(enabledRes.body.role).toBe('viewer');
    expect(enabledRes.headers['set-cookie']).toBeDefined();
  });

  it('uses authoritative DB role so a stale admin JWT loses privileges immediately after downgrade', async () => {
    const { user, authHeader: staleAdminAuth } = await createUserWithToken({ role: 'admin' });

    // Confirm admin access works before downgrade.
    expect((await request(app).get('/api/auth/users').set('Authorization', staleAdminAuth)).status).toBe(200);

    // Downgrade role directly in the database while the old JWT remains valid.
    await User.findByIdAndUpdate(user._id, { role: 'viewer' });

    process.env.NODE_ENV = 'production';
    process.env.ENABLE_ROLE_SWITCHER = 'true';

    const meRes = await request(app).get('/api/auth/me').set('Authorization', staleAdminAuth);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.role).toBe('viewer');

    expect((await request(app).get('/api/auth/users').set('Authorization', staleAdminAuth)).status).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/properties')
          .set('Authorization', staleAdminAuth)
          .send({ title: 'Should Fail', price: 1000, address: { city: 'Delhi' } })
      ).status
    ).toBe(403);

    // Also verify DB role stays authoritative in development when switcher is not opted in.
    process.env.NODE_ENV = 'development';
    delete process.env.ENABLE_ROLE_SWITCHER;
    expect((await request(app).get('/api/auth/users').set('Authorization', staleAdminAuth)).status).toBe(403);
  });
});
