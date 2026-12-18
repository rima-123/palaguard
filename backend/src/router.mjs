/**
 * Transport-independent request router.
 * Both the Lambda handler and the local dev server call handleRequest().
 */
import { randomUUID } from 'node:crypto';
import { CROPS, listCrops, getCritical } from './engine/crops.mjs';
import { listScenarios, SCENARIOS } from './engine/scenarios.mjs';
import { MODEL } from './engine/frost.mjs';
import { geocode, UpstreamError } from './weather.mjs';
import { assessField, runCheck } from './service.mjs';

const MAX_FIELDS = 10;
const DEVICE_RE = /^[A-Za-z0-9-]{16,64}$/;
const FIELD_ID_RE = /^[A-Za-z0-9-]{8,64}$/;

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
const bad = (msg) => new HttpError(400, 'invalid_request', msg);

function num(v, name, lo, hi) {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < lo || n > hi) {
    throw bad(`${name} must be a number between ${lo} and ${hi}`);
  }
  return n;
}

function cropStage(crop, stage) {
  if (typeof crop !== 'string' || !Object.hasOwn(CROPS, crop)) throw bad('Unknown crop');
  if (typeof stage !== 'string' || getCritical(crop, stage) === null) throw bad('Unknown growth stage for this crop');
  return { crop, stage };
}

function scenarioOf(v) {
  if (v === undefined || v === null || v === '' || v === 'live') return undefined;
  if (typeof v !== 'string' || !Object.hasOwn(SCENARIOS, v)) throw bad('Unknown scenario');
  return v;
}

function deviceOf(headers) {
  const id = headers['x-device-id'];
  if (!id || !DEVICE_RE.test(id)) throw new HttpError(401, 'missing_device', 'A valid x-device-id header is required');
  return id;
}

function parseBody(body) {
  if (body === undefined || body === null || body === '') return {};
  if (body.length > 4096) throw new HttpError(413, 'too_large', 'Request body is too large');
  try {
    const obj = JSON.parse(body);
    if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) throw new Error();
    return obj;
  } catch {
    throw bad('Body must be a JSON object');
  }
}

/**
 * @param {{method:string, path:string, query:Object, headers:Object, body?:string}} req
 * @param {{store:object, mode:string, fetchImpl?:Function}} deps
 * @returns {Promise<{status:number, body:object}>}
 */
export async function handleRequest(req, deps) {
  try {
    return await route(req, deps);
  } catch (err) {
    if (err instanceof HttpError) return { status: err.status, body: { error: err.code, message: err.message } };
    if (err instanceof UpstreamError) return { status: 502, body: { error: 'weather_unavailable', message: err.message } };
    console.error('unhandled', err);
    return { status: 500, body: { error: 'internal_error', message: 'Something went wrong' } };
  }
}

async function route(req, { store, mode, fetchImpl }) {
  const method = req.method.toUpperCase();
  const parts = req.path.replace(/\/+$/, '').split('/').filter(Boolean);
  const [a, b, c] = parts;
  const q = req.query ?? {};

  if (method === 'GET' && parts.length === 1 && a === 'health') {
    return ok({ ok: true, mode, store: store.name, modelVersion: MODEL.version });
  }

  if (method === 'GET' && parts.length === 1 && a === 'catalog') {
    return ok({ crops: listCrops(), scenarios: listScenarios(), model: MODEL });
  }

  if (method === 'GET' && parts.length === 1 && a === 'geocode') {
    const query = typeof q.q === 'string' ? q.q.trim() : '';
    if (query.length < 2 || query.length > 60) throw bad('q must be 2 to 60 characters');
    return ok({ results: await geocode(query, fetchImpl) });
  }

  if (method === 'POST' && parts.length === 1 && a === 'assess') {
    const body = parseBody(req.body);
    const input = {
      lat: num(body.lat, 'lat', -90, 90),
      lon: num(body.lon, 'lon', -180, 180),
      ...cropStage(body.crop, body.stage),
      scenario: scenarioOf(body.scenario),
    };
    return ok(await assessField(input, { fetchImpl }));
  }

  if (a === 'fields') {
    const deviceId = deviceOf(req.headers);

    if (method === 'GET' && parts.length === 1) {
      const fields = await store.listFields(deviceId);
      fields.sort((x, y) => (x.createdAt < y.createdAt ? -1 : 1));
      return ok({ fields });
    }

    if (method === 'POST' && parts.length === 1) {
      const body = parseBody(req.body);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (name.length < 1 || name.length > 40) throw bad('name must be 1 to 40 characters');
      const place = typeof body.place === 'string' ? body.place.trim().slice(0, 80) : '';
      const field = {
        id: randomUUID(),
        name,
        place,
        lat: num(body.lat, 'lat', -90, 90),
        lon: num(body.lon, 'lon', -180, 180),
        ...cropStage(body.crop, body.stage),
        createdAt: new Date().toISOString(),
      };
      const existing = await store.listFields(deviceId);
      if (existing.length >= MAX_FIELDS) throw new HttpError(409, 'limit_reached', `You can save up to ${MAX_FIELDS} fields`);
      await store.putField(deviceId, field);
      return { status: 201, body: { field } };
    }

    if (b && !FIELD_ID_RE.test(b)) throw bad('Invalid field id');

    if (method === 'DELETE' && parts.length === 2) {
      await store.deleteField(deviceId, b);
      return ok({ deleted: true });
    }

    if (method === 'GET' && parts.length === 3 && c === 'assessment') {
      const field = await store.getField(deviceId, b);
      if (!field) throw new HttpError(404, 'not_found', 'Field not found');
      const result = await assessField(
        { lat: field.lat, lon: field.lon, crop: field.crop, stage: field.stage, scenario: scenarioOf(q.scenario) },
        { fetchImpl },
      );
      return ok({ field, assessment: result });
    }
  }

  if (a === 'alerts') {
    const deviceId = deviceOf(req.headers);
    if (method === 'GET' && parts.length === 1) {
      return ok({ alerts: await store.listAlerts(deviceId) });
    }
    if (method === 'POST' && parts.length === 2 && b === 'run') {
      const body = parseBody(req.body);
      const fields = (await store.listFields(deviceId)).map((f) => ({ ...f, deviceId }));
      const summary = await runCheck(store, fields, { scenario: scenarioOf(body.scenario), fetchImpl, trigger: 'manual' });
      return ok(summary);
    }
  }

  throw new HttpError(404, 'not_found', 'No such route');
}

const ok = (body) => ({ status: 200, body });
