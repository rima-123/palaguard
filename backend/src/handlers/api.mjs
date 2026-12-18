/**
 * AWS Lambda handler for Amazon API Gateway HTTP API (payload format 2.0).
 */
import { handleRequest } from '../router.mjs';
import { createDynamoStore } from '../store/dynamo.mjs';

let storePromise;
const defaultStore = () => (storePromise ??= createDynamoStore(process.env.TABLE_NAME));

/** Factory so tests can inject a store. */
export function createHandler(getStore = defaultStore) {
  return async function handler(event) {
    const store = await getStore();
    const body = event.isBase64Encoded && event.body ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    // HTTP API lowercases header names.
    const res = await handleRequest(
      {
        method: event.requestContext?.http?.method ?? 'GET',
        path: event.rawPath ?? '/',
        query: event.queryStringParameters ?? {},
        headers: event.headers ?? {},
        body,
      },
      { store, mode: 'aws' },
    );
    return {
      statusCode: res.status,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
      body: JSON.stringify(res.body),
    };
  };
}

export const handler = createHandler();
