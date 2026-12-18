import test from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../src/router.mjs';
import { createMemoryStore } from '../src/store/memory.mjs';
import { createDynamoStore } from '../src/store/dynamo.mjs';
import { parseForecast, UpstreamError } from '../src/weather.mjs';
import { runCheck } from '../src/service.mjs';
import { fakeFetch, fakeOpenMeteoResponse, DEVICE } from './helpers.mjs';

function client(fetchImpl = fakeFetch()) {
  const store = createMemoryStore();
  const call = (method, path, { body, query, device = DEVICE } = {}) =>
    handleRequest(
      {
        method,
        path,
        query: query ?? {},
        headers: device ? { 'x-device-id': device } : {},
        body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      },
      { store, mode: 'test', fetchImpl },
    );
  return { call, store, fetchImpl };
}
const FIELD = { name: 'North plot', place: 'Agra', lat: 27.18, lon: 78.01, crop: 'potato', stage: 'vegetative' };

test('health and catalog', async () => {
  const { call } = client();
  const h = await call('GET', '/health');
  assert.equal(h.status, 200);
  assert.equal(h.body.store, 'memory');
  const c = await call('GET', '/catalog');
  assert.ok(c.body.crops.length >= 5);
  assert.ok(c.body.scenarios.length === 3);
});

test('assess with live path parses the upstream response', async () => {
  const { call, fetchImpl } = client();
  const r = await call('POST', '/assess', { body: { lat: 27.18, lon: 78.01, crop: 'potato', stage: 'vegetative' } });
  assert.equal(r.status, 200);
  assert.equal(r.body.source, 'open-meteo');
  assert.equal(r.body.simulated, false);
  assert.equal(r.body.nights.length, 3);
  assert.equal(r.body.nights[0].level, 'severe');
  assert.ok(r.body.nights[0].actions.length > 0);
  assert.equal(fetchImpl.calls.length, 1);
  assert.match(fetchImpl.calls[0], /wind_speed_unit=ms/);
  assert.match(fetchImpl.calls[0], /timezone=auto/);
});

test('assess with a scenario never calls the weather service and is marked simulated', async () => {
  const { call, fetchImpl } = client();
  const r = await call('POST', '/assess', {
    body: { lat: 27.18, lon: 78.01, crop: 'mustard', stage: 'flowering', scenario: 'severe-frost' },
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.simulated, true);
  assert.equal(r.body.source, 'simulated');
  assert.equal(fetchImpl.calls.length, 0);
});

test('assess validation', async () => {
  const { call } = client();
  const cases = [
    { lat: 95, lon: 78, crop: 'potato', stage: 'vegetative' },
    { lat: 'abc', lon: 78, crop: 'potato', stage: 'vegetative' },
    { lat: 27, lon: 78, crop: 'banana', stage: 'vegetative' },
    { lat: 27, lon: 78, crop: 'potato', stage: 'flowering' },
    { lat: 27, lon: 78, crop: '__proto__', stage: 'x' },
    { lat: 27, lon: 78, crop: 'potato', stage: 'vegetative', scenario: 'nope' },
  ];
  for (const body of cases) {
    const r = await call('POST', '/assess', { body });
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.equal(r.body.error, 'invalid_request');
  }
  assert.equal((await call('POST', '/assess', { body: '{not json' })).status, 400);
  assert.equal((await call('POST', '/assess', { body: '[1,2]' })).status, 400);
});

test('upstream failure maps to 502', async () => {
  const failing = async () => ({ ok: false, status: 503, json: async () => ({}) });
  const { call } = client(failing);
  const r = await call('POST', '/assess', { body: { lat: 27, lon: 78, crop: 'potato', stage: 'vegetative' } });
  assert.equal(r.status, 502);
  assert.equal(r.body.error, 'weather_unavailable');
  const throwing = async () => {
    throw new DOMException('timeout', 'TimeoutError');
  };
  const r2 = await client(throwing).call('GET', '/geocode', { query: { q: 'Agra' } });
  assert.equal(r2.status, 502);
});

test('geocode', async () => {
  const { call } = client();
  const r = await call('GET', '/geocode', { query: { q: 'Agra' } });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.results[0], { name: 'Agra', region: 'Uttar Pradesh, India', lat: 27.18, lon: 78.01 });
  assert.equal((await call('GET', '/geocode', { query: { q: 'a' } })).status, 400);
});

test('field lifecycle, device isolation, alerts', async () => {
  const { call } = client();
  assert.equal((await call('GET', '/fields', { device: null })).status, 401);
  assert.equal((await call('GET', '/fields', { device: 'short' })).status, 401);
  assert.deepEqual((await call('GET', '/fields')).body.fields, []);

  const created = await call('POST', '/fields', { body: FIELD });
  assert.equal(created.status, 201);
  const id = created.body.field.id;
  assert.equal((await call('POST', '/fields', { body: { ...FIELD, name: '' } })).status, 400);

  const other = 'another-device-9876543210';
  assert.deepEqual((await call('GET', '/fields', { device: other })).body.fields, []);
  assert.equal((await call('GET', `/fields/${id}/assessment`, { device: other })).status, 404);

  const a = await call('GET', `/fields/${id}/assessment`, { query: { scenario: 'cloudy-mild' } });
  assert.equal(a.status, 200);
  assert.equal(a.body.assessment.simulated, true);
  assert.equal(a.body.field.name, 'North plot');

  assert.deepEqual((await call('GET', '/alerts')).body.alerts, []);
  const quiet = await call('POST', '/alerts/run', { body: { scenario: 'cloudy-mild' } });
  assert.deepEqual([quiet.body.checked, quiet.body.alerts], [1, 0]);

  const run = await call('POST', '/alerts/run', { body: { scenario: 'severe-frost' } });
  assert.deepEqual([run.body.checked, run.body.alerts, run.body.failed], [1, 1, 0]);
  await call('POST', '/alerts/run', { body: { scenario: 'severe-frost' } }); // idempotent per night
  const alerts = (await call('GET', '/alerts')).body.alerts;
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].level, 'severe');
  assert.equal(alerts[0].simulated, true);
  assert.equal(alerts[0].fieldName, 'North plot');
  assert.ok(alerts[0].topAction.hi);

  assert.equal((await call('DELETE', `/fields/${id}`)).status, 200);
  assert.deepEqual((await call('GET', '/fields')).body.fields, []);
  assert.deepEqual((await call('GET', '/alerts')).body.alerts, []);
});

test('field limit', async () => {
  const { call } = client();
  for (let i = 0; i < 10; i++) assert.equal((await call('POST', '/fields', { body: FIELD })).status, 201);
  const r = await call('POST', '/fields', { body: FIELD });
  assert.equal(r.status, 409);
});

test('unknown route and bad ids', async () => {
  const { call } = client();
  assert.equal((await call('GET', '/nope')).status, 404);
  assert.equal((await call('DELETE', '/fields/!!')).status, 400);
});

test('parseForecast rejects malformed payloads and skips gaps', () => {
  assert.throws(() => parseForecast({}), UpstreamError);
  const j = fakeOpenMeteoResponse();
  delete j.hourly.cloud_cover;
  assert.throws(() => parseForecast(j), UpstreamError);
  const k = fakeOpenMeteoResponse();
  k.hourly.temperature_2m[0] = null;
  assert.equal(parseForecast(k).hours.length, k.hourly.time.length - 1);
});

test('batch run shares one forecast call for nearby fields and survives a bad field', async () => {
  const store = createMemoryStore();
  const fetchImpl = fakeFetch();
  const fields = [
    { ...FIELD, id: 'aaaaaaaa-1', deviceId: DEVICE },
    { ...FIELD, id: 'aaaaaaaa-2', deviceId: DEVICE, lat: 27.181 },
    { ...FIELD, id: 'aaaaaaaa-3', deviceId: DEVICE, lat: null },
  ];
  const s = await runCheck(store, fields, { fetchImpl, trigger: 'schedule' });
  assert.equal(fetchImpl.calls.length, 1);
  assert.deepEqual([s.checked, s.alerts, s.failed], [2, 2, 1]);
  assert.equal((await store.listAlerts(DEVICE))[0].trigger, 'schedule');
});

test('DynamoDB store sends the expected commands (fake client, no AWS call)', async () => {
  const sent = [];
  const mk = (type) =>
    class {
      constructor(input) {
        this.type = type;
        this.input = input;
      }
    };
  const cmd = {
    QueryCommand: mk('Query'),
    GetCommand: mk('Get'),
    PutCommand: mk('Put'),
    DeleteCommand: mk('Delete'),
    ScanCommand: mk('Scan'),
  };
  const doc = {
    async send(c) {
      sent.push(c);
      if (c.type === 'Query') return { Items: [{ PK: 'DEVICE#d', SK: 'ALERT#2026-12-18#f1', fieldId: 'f1', date: '2026-12-18', ttl: 1 }] };
      if (c.type === 'Get') return { Item: { PK: 'DEVICE#d', SK: 'FIELD#f1', id: 'f1' } };
      return {};
    },
  };
  const store = await createDynamoStore('T', { doc, cmd });
  assert.deepEqual(await store.getField('d', 'f1'), { id: 'f1' });
  await store.putField('d', { id: 'f1', name: 'x' });
  await store.putAlert('d', { fieldId: 'f1', date: '2026-12-18', level: 'high' });
  const alerts = await store.listAlerts('d');
  assert.equal(alerts[0].PK, undefined);
  await store.deleteField('d', 'f1');
  await store.listAllFields();

  const put = sent.find((c) => c.type === 'Put' && c.input.Item.SK.startsWith('ALERT#'));
  assert.equal(put.input.Item.PK, 'DEVICE#d');
  assert.equal(put.input.Item.SK, 'ALERT#2026-12-18#f1');
  assert.ok(put.input.Item.ttl > Date.now() / 1000);
  const dels = sent.filter((c) => c.type === 'Delete').map((c) => c.input.Key.SK);
  assert.deepEqual(dels, ['FIELD#f1', 'ALERT#2026-12-18#f1']);
  assert.ok(sent.every((c) => c.input.TableName === 'T'));
});
