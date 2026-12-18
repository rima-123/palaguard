/**
 * AWS Lambda handler invoked once a day by Amazon EventBridge Scheduler
 * (15:00 India time, a few hours before sunset so farmers still have time
 * to irrigate or cover). Checks every saved field and stores alerts.
 */
import { createDynamoStore } from '../store/dynamo.mjs';
import { runCheck } from '../service.mjs';

let storePromise;
const getStore = () => (storePromise ??= createDynamoStore(process.env.TABLE_NAME));

export async function handler() {
  const store = await getStore();
  const fields = await store.listAllFields();
  const summary = await runCheck(store, fields, { trigger: 'schedule' });
  const { results, ...counts } = summary;
  console.log(JSON.stringify({ event: 'evening_check_done', fields: fields.length, ...counts }));
  return counts;
}
