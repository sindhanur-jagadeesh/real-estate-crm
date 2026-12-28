import mongoose from 'mongoose';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import app from '../src/app.js';
import Lead from '../src/models/lead.js';
import Lease from '../src/models/lease.js';
import Property from '../src/models/property.js';
import Transaction from '../src/models/transaction.js';
import { connectTestDB, clearTestDB, disconnectTestDB, createUserWithToken } from './helpers.js';

describe('Lead Acceptance Transactional Workflow', () => {
  let agentAuth;
  let agentUser;

  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    ({ authHeader: agentAuth, user: agentUser } = await createUserWithToken({ role: 'agent' }));
  });

  it('accepting a valid lead atomically creates Lease & Transaction and updates Lead & Property', async () => {
    const property = await Property.create({
      title: 'HSR 2BHK',
      purpose: 'Rent',
      price: 40000,
      status: 'Available',
      address: { city: 'Bengaluru' },
      listedBy: agentUser._id
    });
    const lead = await Lead.create({
      name: 'Priya Menon',
      phone: '9999999999',
      source: 'Website',
      propertyOfInterest: property._id
    });

    const res = await request(app)
      .post(`/api/leads/${lead._id}/accept`)
      .set('Authorization', agentAuth);

    expect(res.status).toBe(200);
    expect(res.body.data.lead.status).toBe('Accepted');
    expect(res.body.data.property.status).toBe('Pending');
    expect(res.body.data.lease.monthlyRent).toBe(40000);
    expect(res.body.data.transaction.amount).toBe(40000);
    expect(await Lease.countDocuments({ lead: lead._id })).toBe(1);
    expect(await Transaction.countDocuments({ lead: lead._id })).toBe(1);
  });

  it('rejects accepting an already-accepted lead with 409', async () => {
    const property = await Property.create({
      title: 'Whitefield Villa',
      purpose: 'Sale',
      price: 1200000,
      address: { city: 'Bengaluru' },
      listedBy: agentUser._id
    });
    const lead = await Lead.create({ name: 'Kiran', propertyOfInterest: property._id });

    const first = await request(app).post(`/api/leads/${lead._id}/accept`).set('Authorization', agentAuth);
    expect(first.status).toBe(200);

    const second = await request(app).post(`/api/leads/${lead._id}/accept`).set('Authorization', agentAuth);
    expect(second.status).toBe(409);
  });

  it('handles missing lead, missing linked property, and sold property', async () => {
    const missingId = new mongoose.Types.ObjectId().toString();
    expect(
      (await request(app).post(`/api/leads/${missingId}/accept`).set('Authorization', agentAuth)).status
    ).toBe(404);

    const leadNoProp = await Lead.create({ name: 'No Prop Lead' });
    expect(
      (await request(app).post(`/api/leads/${leadNoProp._id}/accept`).set('Authorization', agentAuth)).status
    ).toBe(400);

    const soldProperty = await Property.create({
      title: 'Sold Flat',
      price: 500000,
      status: 'Sold',
      address: { city: 'Mumbai' },
      listedBy: agentUser._id
    });
    const leadSold = await Lead.create({ name: 'Late Buyer', propertyOfInterest: soldProperty._id });
    expect(
      (await request(app).post(`/api/leads/${leadSold._id}/accept`).set('Authorization', agentAuth)).status
    ).toBe(400);
  });

  it('rolls back Lease and Lead status when Transaction creation fails', async () => {
    const property = await Property.create({
      title: 'Rollback Apt',
      purpose: 'Rent',
      price: 30000,
      status: 'Available',
      address: { city: 'Chennai' },
      listedBy: agentUser._id
    });
    const lead = await Lead.create({ name: 'Rollback Lead', status: 'Qualified', propertyOfInterest: property._id });

    const spy = vi.spyOn(Transaction, 'create').mockRejectedValueOnce(new Error('Simulated DB failure'));

    const res = await request(app)
      .post(`/api/leads/${lead._id}/accept`)
      .set('Authorization', agentAuth);

    spy.mockRestore();

    expect(res.status).toBe(500);
    expect(await Lease.countDocuments({ lead: lead._id })).toBe(0);
    expect(await Transaction.countDocuments({ lead: lead._id })).toBe(0);
    const freshLead = await Lead.findById(lead._id);
    expect(freshLead.status).toBe('Qualified');
    const freshProp = await Property.findById(property._id);
    expect(freshProp.status).toBe('Available');
  });

  it('prevents duplicate records under concurrent acceptance requests', async () => {
    const property = await Property.create({
      title: 'Concurrent Apt',
      purpose: 'Rent',
      price: 25000,
      status: 'Available',
      address: { city: 'Hyderabad' },
      listedBy: agentUser._id
    });
    const lead = await Lead.create({ name: 'Race Lead', propertyOfInterest: property._id });

    const results = await Promise.all([
      request(app).post(`/api/leads/${lead._id}/accept`).set('Authorization', agentAuth),
      request(app).post(`/api/leads/${lead._id}/accept`).set('Authorization', agentAuth)
    ]);

    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([200, 409]);
    expect(await Lease.countDocuments({ lead: lead._id })).toBe(1);
    expect(await Transaction.countDocuments({ lead: lead._id })).toBe(1);
  });
});
