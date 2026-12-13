const request = require('supertest');

process.env.CLIENT_ORIGIN = '';
const app = require('../src/app');

test('does not allow arbitrary origins when no client origin is configured', async () => {
  const res = await request(app).get('/health').set('Origin', 'https://untrusted.example');

  expect(res.headers['access-control-allow-origin']).toBeUndefined();
});
