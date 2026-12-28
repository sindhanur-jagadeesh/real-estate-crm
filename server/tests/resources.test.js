import mongoose from 'mongoose';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import app from '../src/app.js';
import { connectTestDB, clearTestDB, disconnectTestDB, createUserWithToken } from './helpers.js';

describe('Resource CRUD & Invariants', () => {
  let agentAuth;

  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    ({ authHeader: agentAuth } = await createUserWithToken({ role: 'agent' }));
  });

  it('supports property create, read, update, search, and delete', async () => {
    const createRes = await request(app)
      .post('/api/properties')
      .set('Authorization', agentAuth)
      .send({
        title: 'Koramangala 3BHK',
        purpose: 'Rent',
        price: 65000,
        address: { city: 'Bengaluru' }
      });

    expect(createRes.status).toBe(201);
    const id = createRes.body.data._id;

    const listRes = await request(app)
      .get('/api/properties?limit=1&q=Koramangala')
      .set('Authorization', agentAuth);
    expect(listRes.status).toBe(200);
    expect(listRes.body.count).toBe(1);
    expect(listRes.body.total).toBe(1);

    const getRes = await request(app).get(`/api/properties/${id}`).set('Authorization', agentAuth);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.title).toBe('Koramangala 3BHK');

    const updateRes = await request(app)
      .put(`/api/properties/${id}`)
      .set('Authorization', agentAuth)
      .send({ price: 70000 });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.price).toBe(70000);

    const deleteRes = await request(app).delete(`/api/properties/${id}`).set('Authorization', agentAuth);
    expect(deleteRes.status).toBe(200);
  });

  it('rejects invalid property payloads', async () => {
    const res = await request(app)
      .post('/api/properties')
      .set('Authorization', agentAuth)
      .send({ price: -50 }); // missing title + city, negative price

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('manages lead lifecycle and blocks direct status=Accepted bypass', async () => {
    const blockedCreate = await request(app)
      .post('/api/leads')
      .set('Authorization', agentAuth)
      .send({ name: 'Bypass Lead', status: 'Accepted' });
    expect(blockedCreate.status).toBe(400);

    const created = await request(app)
      .post('/api/leads')
      .set('Authorization', agentAuth)
      .send({ name: 'Riya Sharma', email: 'riya@example.com', source: 'Website' });
    expect(created.status).toBe(201);
    const id = created.body.data._id;

    const blockedUpdate = await request(app)
      .put(`/api/leads/${id}`)
      .set('Authorization', agentAuth)
      .send({ status: 'Accepted' });
    expect(blockedUpdate.status).toBe(400);

    const validUpdate = await request(app)
      .put(`/api/leads/${id}`)
      .set('Authorization', agentAuth)
      .send({ status: 'Qualified' });
    expect(validUpdate.status).toBe(200);
    expect(validUpdate.body.data.status).toBe('Qualified');

    expect((await request(app).delete(`/api/leads/${id}`).set('Authorization', agentAuth)).status).toBe(200);
  });

  it('supports lease and transaction CRUD operations', async () => {
    const prop = await request(app)
      .post('/api/properties')
      .set('Authorization', agentAuth)
      .send({ title: 'Indiranagar Studio', price: 32000, purpose: 'Rent', address: { city: 'Bengaluru' } });
    const lead = await request(app)
      .post('/api/leads')
      .set('Authorization', agentAuth)
      .send({ name: 'Arjun Nair', source: 'Referral', propertyOfInterest: prop.body.data._id });

    const lease = await request(app)
      .post('/api/leases')
      .set('Authorization', agentAuth)
      .send({
        lead: lead.body.data._id,
        property: prop.body.data._id,
        tenantName: 'Arjun Nair',
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        monthlyRent: 32000
      });
    expect(lease.status).toBe(201);

    const tx = await request(app)
      .post('/api/transactions')
      .set('Authorization', agentAuth)
      .send({
        lead: lead.body.data._id,
        property: prop.body.data._id,
        type: 'Rent Payment',
        amount: 32000,
        status: 'Completed'
      });
    expect(tx.status).toBe(201);

    const txUpdate = await request(app)
      .put(`/api/transactions/${tx.body.data._id}`)
      .set('Authorization', agentAuth)
      .send({ method: 'UPI' });
    expect(txUpdate.status).toBe(200);
    expect(txUpdate.body.data.method).toBe('UPI');

    expect((await request(app).delete(`/api/transactions/${tx.body.data._id}`).set('Authorization', agentAuth)).status).toBe(200);
    expect((await request(app).delete(`/api/leases/${lease.body.data._id}`).set('Authorization', agentAuth)).status).toBe(200);
  });

  it('returns 404 for nonexistent ids and 400 for malformed ids', async () => {
    const missingId = new mongoose.Types.ObjectId().toString();
    expect((await request(app).get(`/api/properties/${missingId}`).set('Authorization', agentAuth)).status).toBe(404);
    expect((await request(app).get('/api/properties/not-an-id').set('Authorization', agentAuth)).status).toBe(400);
  });
});
