const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const connectDB = require('../src/config/db');

const alice = { name: 'Alice', email: 'alice@example.com', password: 'Passw0rd!' };
const bob = { name: 'Bob', email: 'bob@example.com', password: 'Passw0rd!' };
const validResource = { name: 'web-1', provider: 'aws', type: 'compute', region: 'ap-south-1', monthlyCost: 120, cpuUsage: 55, memoryUsage: 60 };

let aliceToken;
let bobToken;
let resourceId;
const as = (token) => ({ Authorization: `Bearer ${token}` });

beforeAll(async () => {
  await connectDB(process.env.MONGO_URI);
  await mongoose.connection.dropDatabase();
  await mongoose.model('User').init(); // make sure the unique email index exists
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

describe('health', () => {
  test('reports the database as connected', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
  });
});

describe('auth', () => {
  test('registers a user and never returns the password', async () => {
    const res = await request(app).post('/api/auth/register').send(alice);
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.password).toBeUndefined();
    aliceToken = res.body.token;
    bobToken = (await request(app).post('/api/auth/register').send(bob)).body.token;
  });

  test('rejects a duplicate email with 409', async () => {
    const res = await request(app).post('/api/auth/register').send(alice);
    expect(res.status).toBe(409);
  });

  test('rejects a short password with a simple error response', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...alice, email: 'new@example.com', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message: 'Password must be at least 8 characters' } });
  });

  test('logs in with correct credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: alice.email, password: alice.password });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });

  test('rejects a wrong password with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: alice.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  test('blocks protected routes without a token', async () => {
    const res = await request(app).get('/api/resources');
    expect(res.status).toBe(401);
  });

  test('blocks protected routes with a bad token', async () => {
    const res = await request(app).get('/api/resources').set(as('not-a-real-token'));
    expect(res.status).toBe(401);
  });
});

describe('resources', () => {
  test('creates a resource', async () => {
    const res = await request(app).post('/api/resources').set(as(aliceToken)).send(validResource);
    expect(res.status).toBe(201);
    expect(res.body.resource.name).toBe('web-1');
    resourceId = res.body.resource._id;
  });

  test.each([
    ['name', 123, 'Name must be text'],
    ['name', '', 'Name is required'],
    ['name', 'x'.repeat(101), 'Name cannot exceed 100 characters'],
    ['provider', 'oracle', 'Provider must be one of: aws, azure, gcp'],
    ['type', 'unknown', 'Type must be one of: compute, database, storage, volume, network'],
    ['region', 123, 'Region must be text'],
    ['region', '', 'Region is required'],
    ['monthlyCost', -5, 'Monthly cost must be zero or more'],
    ['monthlyCost', undefined, 'Monthly cost must be zero or more'],
    ['cpuUsage', 150, 'CPU usage must be 0 to 100'],
    ['memoryUsage', -1, 'Memory usage must be 0 to 100'],
    ['attached', 'maybe', 'Attached must be true or false'],
    ['status', 'paused', 'Status must be one of: running, stopped'],
  ])('validates resource %s', async (field, value, message) => {
    const res = await request(app)
      .post('/api/resources')
      .set(as(aliceToken))
      .send({ ...validResource, [field]: value });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: { message } });
  });

  test('lists and filters resources', async () => {
    const all = await request(app).get('/api/resources').set(as(aliceToken));
    expect(all.body.resources).toHaveLength(1);
    const none = await request(app).get('/api/resources?provider=gcp').set(as(aliceToken));
    expect(none.body.resources).toHaveLength(0);
  });

  test('lists only resources owned by the authenticated user', async () => {
    const res = await request(app).get('/api/resources').set(as(bobToken));
    expect(res.status).toBe(200);
    expect(res.body.resources).toHaveLength(0);
  });

  test('updates a resource', async () => {
    const res = await request(app).put(`/api/resources/${resourceId}`).set(as(aliceToken)).send({ ...validResource, monthlyCost: 150 });
    expect(res.status).toBe(200);
    expect(res.body.resource.monthlyCost).toBe(150);
  });

  test("hides another user's resource (404)", async () => {
    const res = await request(app).get(`/api/resources/${resourceId}`).set(as(bobToken));
    expect(res.status).toBe(404);
    const del = await request(app).delete(`/api/resources/${resourceId}`).set(as(bobToken));
    expect(del.status).toBe(404);
  });

  test('returns 400 for a malformed id', async () => {
    const res = await request(app).get('/api/resources/not-an-id').set(as(aliceToken));
    expect(res.status).toBe(400);
  });

  test('imports valid CSV rows and reports bad ones', async () => {
    const csv = ['name,provider,type,region,monthlyCost,cpuUsage', 'db-1,azure,database,centralindia,300,5', 'bad-1,oracle,compute,x,10,5'].join('\n');
    const res = await request(app).post('/api/resources/import').set(as(aliceToken)).send({ csv });
    expect(res.status).toBe(201);
    expect(res.body.imported).toBe(1);
    expect(res.body.errors).toHaveLength(1);
    expect(res.body.errors[0].line).toBe(3);
  });

  test('rejects a CSV with missing columns', async () => {
    const res = await request(app).post('/api/resources/import').set(as(aliceToken)).send({ csv: 'name,provider\na,aws' });
    expect(res.status).toBe(400);
  });

  test('reports invalid attached values instead of importing them as true', async () => {
    const csv = ['name,provider,type,region,monthlyCost,attached', 'disk-1,aws,volume,us-east-1,10,maybe'].join('\n');
    const res = await request(app).post('/api/resources/import').set(as(aliceToken)).send({ csv });

    expect(res.status).toBe(201);
    expect(res.body.imported).toBe(0);
    expect(res.body.errors).toEqual([{ line: 2, message: 'Attached must be true or false' }]);
  });
});

describe('dashboard', () => {
  test('summarises spend and recommends stopping the idle database', async () => {
    const res = await request(app).get('/api/dashboard/summary').set(as(aliceToken));
    expect(res.status).toBe(200);
    expect(res.body.totalCost).toBe(450);
    expect(res.body.potentialSavings).toBe(300);
    expect(res.body.recommendations[0].rule).toBe('idle');
    expect(res.body.byProvider).toEqual([
      { provider: 'aws', count: 1, cost: 150 },
      { provider: 'azure', count: 1, cost: 300 },
      { provider: 'gcp', count: 0, cost: 0 },
    ]);
    expect(res.body.recommendations.every((item) => typeof item.monthlySavings === 'number')).toBe(true);
  });

  test('flags over-budget spend after the budget is set', async () => {
    await request(app).put('/api/auth/me').set(as(aliceToken)).send({ monthlyBudget: 100 }).expect(200);
    const res = await request(app).get('/api/dashboard/summary').set(as(aliceToken));
    expect(res.body.overBudget).toBe(true);
    expect(res.body.recommendations.find((r) => r.rule === 'over-budget')).toMatchObject({ monthlySavings: 0 });
  });
});

describe('incidents', () => {
  let incidentId;
  let deploymentId;

  test('creates an incident linked to a resource', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set(as(aliceToken))
      .send({ title: 'High CPU', severity: 'high', resource: resourceId });
    expect(res.status).toBe(201);
    incidentId = res.body.incident._id;
  });

  test("refuses to link another user's resource", async () => {
    const res = await request(app).post('/api/incidents').set(as(bobToken)).send({ title: 'Sneaky', resource: resourceId });
    expect(res.status).toBe(404);
  });

  test('creates an unlinked deployment', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set(as(aliceToken))
      .send({ title: 'Release v1.5', kind: 'deployment' });
    expect(res.status).toBe(201);
    expect(res.body.incident.kind).toBe('deployment');
    expect(res.body.incident.resource).toBeNull();
    deploymentId = res.body.incident._id;
  });

  test('lists only the current user incidents and deployments', async () => {
    const aliceIncidents = await request(app).get('/api/incidents').set(as(aliceToken));
    expect(aliceIncidents.status).toBe(200);
    expect(aliceIncidents.body.incidents).toHaveLength(2);
    expect(aliceIncidents.body.incidents.find((item) => item._id === incidentId).resource.name).toBe('web-1');
    expect(aliceIncidents.body.incidents.find((item) => item._id === deploymentId).resource).toBeNull();

    const bobIncidents = await request(app).get('/api/incidents').set(as(bobToken));
    expect(bobIncidents.status).toBe(200);
    expect(bobIncidents.body.incidents).toHaveLength(0);
  });

  test('rejects an empty title', async () => {
    const res = await request(app).post('/api/incidents').set(as(aliceToken)).send({ title: '  ' });
    expect(res.status).toBe(400);
  });

  test('resolves and deletes a deployment', async () => {
    const resolved = await request(app).patch(`/api/incidents/${deploymentId}/resolve`).set(as(aliceToken));
    expect(resolved.status).toBe(200);
    expect(resolved.body.incident.status).toBe('resolved');
    await request(app).delete(`/api/incidents/${deploymentId}`).set(as(aliceToken)).expect(204);
  });

  test('resolves an incident', async () => {
    const res = await request(app).patch(`/api/incidents/${incidentId}/resolve`).set(as(aliceToken));
    expect(res.status).toBe(200);
    expect(res.body.incident.status).toBe('resolved');
  });

  test('deletes an incident', async () => {
    await request(app).delete(`/api/incidents/${incidentId}`).set(as(aliceToken)).expect(204);
  });
});

describe('unknown routes', () => {
  test('return a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Route not found');
  });
});
