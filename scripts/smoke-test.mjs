/**
 * End-to-end HTTP smoke test.
 *
 * Default: starts a mock weather upstream (synthetic data in the Open-Meteo
 * JSON shape) plus the local API server, then exercises every endpoint over
 * real HTTP. Nothing leaves your machine.
 *
 *   npm run smoke
 *
 * Against a deployed stack (uses the real Open-Meteo service and DynamoDB):
 *
 *   API_URL=https://xxxx.execute-api.ap-south-1.amazonaws.com npm run smoke
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const remote = process.env.API_URL?.replace(/\/+$/, '');
let base = remote;
let api, mock;

if (!remote) {
  const { fakeOpenMeteoResponse } = await import(join(root, 'backend/tests/helpers.mjs'));
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  mock = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.url.startsWith('/search')) {
      res.end(JSON.stringify({ results: [{ name: 'Agra', admin1: 'Uttar Pradesh', country: 'India', latitude: 27.18, longitude: 78.01 }] }));
    } else res.end(JSON.stringify(fakeOpenMeteoResponse('severe-frost', today)));
  });
  await new Promise((r) => mock.listen(8799, r));
  api = spawn(process.execPath, [join(root, 'backend/src/local-server.mjs')], {
    env: {
      ...process.env,
      PORT: '8798',
      LOCAL_STORE: 'ephemeral',
      OPEN_METEO_FORECAST_URL: 'http://127.0.0.1:8799/forecast',
      OPEN_METEO_GEOCODE_URL: 'http://127.0.0.1:8799/search',
    },
    stdio: 'ignore',
  });
  base = 'http://127.0.0.1:8798';
  for (let i = 0; i < 50; i++) {
    try { await fetch(`${base}/health`); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
}

const device = `smoke-${randomUUID()}`;
const call = async (method, path, body) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'x-device-id': device, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
};
let passed = 0;
const step = async (name, fn) => { await fn(); passed++; console.log(`  ok  ${name}`); };

console.log(`Smoke test against ${base} ${remote ? '(deployed)' : '(local server + mock weather upstream)'}`);
try {
  let fieldId;
  await step('GET /health', async () => {
    const r = await call('GET', '/health');
    assert.equal(r.status, 200);
    assert.equal(r.body.mode, remote ? 'aws' : 'local-demo');
  });
  await step('GET /catalog', async () => assert.ok((await call('GET', '/catalog')).body.crops.length >= 5));
  await step('GET /geocode?q=Agra', async () => {
    const r = await call('GET', '/geocode?q=Agra');
    assert.equal(r.status, 200);
    assert.ok(r.body.results.length >= 1);
  });
  await step('POST /assess (live path)', async () => {
    const r = await call('POST', '/assess', { lat: 27.18, lon: 78.01, crop: 'potato', stage: 'vegetative' });
    assert.equal(r.status, 200);
    assert.equal(r.body.source, 'open-meteo');
    assert.ok(r.body.nights.length >= 1 && r.body.nights[0].hours.length === 16);
  });
  await step('POST /assess (simulated scenario)', async () => {
    const r = await call('POST', '/assess', { lat: 27.18, lon: 78.01, crop: 'potato', stage: 'vegetative', scenario: 'severe-frost' });
    assert.equal(r.body.simulated, true);
    assert.equal(r.body.nights[0].level, 'severe');
  });
  await step('POST /assess rejects bad input with 400', async () =>
    assert.equal((await call('POST', '/assess', { lat: 999, lon: 0, crop: 'potato', stage: 'vegetative' })).status, 400));
  await step('POST /fields', async () => {
    const r = await call('POST', '/fields', { name: 'Smoke plot', place: 'Agra', lat: 27.18, lon: 78.01, crop: 'potato', stage: 'vegetative' });
    assert.equal(r.status, 201);
    fieldId = r.body.field.id;
  });
  await step('GET /fields', async () => assert.equal((await call('GET', '/fields')).body.fields.length, 1));
  await step('GET /fields/{id}/assessment', async () => assert.equal((await call('GET', `/fields/${fieldId}/assessment`)).status, 200));
  await step('POST /alerts/run (simulated)', async () => {
    const r = await call('POST', '/alerts/run', { scenario: 'severe-frost' });
    assert.deepEqual([r.body.checked, r.body.alerts], [1, 1]);
  });
  await step('GET /alerts', async () => assert.equal((await call('GET', '/alerts')).body.alerts[0].level, 'severe'));
  await step('DELETE /fields/{id}', async () => {
    assert.equal((await call('DELETE', `/fields/${fieldId}`)).status, 200);
    assert.equal((await call('GET', '/fields')).body.fields.length, 0);
  });
  if (!remote) {
    await step('CORS preflight', async () => {
      const r = await fetch(`${base}/fields`, { method: 'OPTIONS' });
      assert.equal(r.status, 204);
      assert.ok(r.headers.get('access-control-allow-headers').includes('x-device-id'));
    });
  }
  console.log(`\n${passed} checks passed`);
} catch (err) {
  console.error('\nSMOKE TEST FAILED:', err.message);
  process.exitCode = 1;
} finally {
  api?.kill();
  mock?.close();
}
