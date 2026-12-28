import http from 'http';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import app from '../src/app.js';
import { initSocket, getIO } from '../src/socket.js';
import Property from '../src/models/property.js';
import Lead from '../src/models/lead.js';
import Transaction from '../src/models/transaction.js';
import { connectTestDB, clearTestDB, disconnectTestDB, createUserWithToken } from './helpers.js';

describe('Analytics KPIs & Socket.IO Events', () => {
  let server;
  let port;
  let agentAuth;
  let agentToken;
  let agentUser;

  beforeAll(async () => {
    await connectTestDB();
    server = http.createServer(app);
    initSocket(server);
    await new Promise((resolve) => server.listen(0, resolve));
    port = server.address().port;
  });

  afterAll(async () => {
    const io = getIO();
    if (io) io.close();
    await new Promise((resolve) => server.close(resolve));
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    ({ authHeader: agentAuth, token: agentToken, user: agentUser } = await createUserWithToken({ role: 'agent' }));
  });

  it('handles empty database analytics cleanly', async () => {
    const res = await request(app).get('/api/analytics/kpis').set('Authorization', agentAuth);
    expect(res.status).toBe(200);
    expect(res.body.data.revenueTrend).toEqual([]);
    expect(res.body.data.conversion).toEqual({
      total: 0,
      accepted: 0,
      conversionRate: 0,
      bySource: []
    });
    expect(res.body.data.listingPopularity).toEqual([]);
  });

  it('computes weekly revenue trend, conversion rate, and listing popularity accurately', async () => {
    const propA = await Property.create({ title: 'Popular Loft', price: 50000, address: { city: 'Bengaluru' }, listedBy: agentUser._id });
    const propB = await Property.create({ title: 'Quiet Studio', price: 20000, address: { city: 'Pune' }, listedBy: agentUser._id });

    const l1 = await Lead.create({ name: 'L1', source: 'Website', status: 'Accepted', propertyOfInterest: propA._id });
    await Lead.create({ name: 'L2', source: 'Website', status: 'New', propertyOfInterest: propA._id });
    await Lead.create({ name: 'L3', source: 'Referral', status: 'Accepted', propertyOfInterest: propB._id });
    await Lead.create({ name: 'L4', source: 'Referral', status: 'Rejected', propertyOfInterest: null });

    await Transaction.create([
      { lead: l1._id, property: propA._id, type: 'Lease', amount: 50000, date: new Date('2026-10-05T10:00:00Z'), status: 'Completed' },
      { lead: l1._id, property: propA._id, type: 'Rent Payment', amount: 25000, date: new Date('2026-10-06T10:00:00Z'), status: 'Completed' },
      { lead: l1._id, property: propA._id, type: 'Rent Payment', amount: 99999, date: new Date('2026-10-06T10:00:00Z'), status: 'Pending' }
    ]);

    const res = await request(app).get('/api/analytics/kpis').set('Authorization', agentAuth);
    expect(res.status).toBe(200);

    const { revenueTrend, conversion, listingPopularity } = res.body.data;
    expect(revenueTrend).toHaveLength(1);
    expect(revenueTrend[0].revenue).toBe(75000);
    expect(revenueTrend[0].count).toBe(2);

    expect(conversion.total).toBe(4);
    expect(conversion.accepted).toBe(2);
    expect(conversion.conversionRate).toBe(50);

    expect(listingPopularity[0].title).toBe('Popular Loft');
    expect(listingPopularity[0].leads).toBe(2);
    expect(listingPopularity[1].title).toBe('Quiet Studio');
    expect(listingPopularity[1].leads).toBe(1);
  });

  it('rejects unauthenticated sockets and emits property.created to authenticated clients', async () => {
    const unauthError = await new Promise((resolve) => {
      const bad = ioClient(`http://127.0.0.1:${port}`, { reconnection: false });
      bad.on('connect_error', (err) => {
        bad.disconnect();
        resolve(err);
      });
    });
    expect(unauthError.message).toMatch(/Unauthorized/i);

    const client = ioClient(`http://127.0.0.1:${port}`, {
      auth: { token: agentToken },
      reconnection: false
    });

    await new Promise((resolve) => client.on('connect', resolve));

    const eventPromise = new Promise((resolve) => {
      client.once('property.created', resolve);
    });

    const res = await request(app)
      .post('/api/properties')
      .set('Authorization', agentAuth)
      .send({ title: 'Realtime Condo', price: 45000, address: { city: 'Goa' } });

    expect(res.status).toBe(201);
    const payload = await eventPromise;
    expect(payload.title).toBe('Realtime Condo');

    client.disconnect();
  });
});
