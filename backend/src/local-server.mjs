/**
 * LOCAL DEMO MODE server.
 *
 * Runs the same router as the Lambda function on http://localhost:8787 with a
 * file-backed in-memory store instead of DynamoDB. Weather is still fetched
 * live from Open-Meteo. This is NOT an AWS deployment and /health says so.
 */
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { handleRequest } from './router.mjs';
import { createMemoryStore } from './store/memory.mjs';

const PORT = Number(process.env.PORT || 8787);
const ORIGIN = process.env.ALLOWED_ORIGIN || 'http://localhost:5173';
const dataFile = join(dirname(fileURLToPath(import.meta.url)), '..', '.local-data', 'store.json');
const store = createMemoryStore(process.env.LOCAL_STORE === 'ephemeral' ? null : dataFile);

const cors = {
  'access-control-allow-origin': ORIGIN,
  'access-control-allow-headers': 'content-type,x-device-id',
  'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS',
  'access-control-max-age': '600',
};

const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, cors).end();
    return;
  }
  const url = new URL(req.url, `http://${req.headers.host}`);
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 8192) break;
  }
  const out = await handleRequest(
    {
      method: req.method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      headers: req.headers,
      body,
    },
    { store, mode: 'local-demo' },
  );
  res.writeHead(out.status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(out.body));
});

server.listen(PORT, () => {
  console.log(`PalaGuard LOCAL DEMO API on http://localhost:${PORT} (in-memory store, not AWS)`);
});
