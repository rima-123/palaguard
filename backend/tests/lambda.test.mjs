import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHandler } from '../src/handlers/api.mjs';
import { createMemoryStore } from '../src/store/memory.mjs';

const event = JSON.parse(readFileSync(new URL('../events/assess.json', import.meta.url), 'utf8'));
const handler = createHandler(async () => createMemoryStore());

test('Lambda handler maps an API Gateway HTTP API v2 event to a JSON response', async () => {
  const res = await handler(event);
  assert.equal(res.statusCode, 200);
  assert.match(res.headers['content-type'], /application\/json/);
  const body = JSON.parse(res.body);
  assert.equal(body.simulated, true);
  assert.equal(body.nights[0].level, 'severe');
});

test('Lambda handler decodes base64 bodies and reads query parameters', async () => {
  const b64 = await handler({ ...event, body: Buffer.from(event.body).toString('base64'), isBase64Encoded: true });
  assert.equal(b64.statusCode, 200);
  const health = await handler({ rawPath: '/health', requestContext: { http: { method: 'GET' } } });
  assert.equal(JSON.parse(health.body).mode, 'aws');
  const bad = await handler({ rawPath: '/geocode', queryStringParameters: { q: 'x' }, requestContext: { http: { method: 'GET' } } });
  assert.equal(bad.statusCode, 400);
});
