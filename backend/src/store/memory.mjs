/**
 * In-memory store for LOCAL DEMO MODE and tests.
 * Optionally persists to a JSON file so data survives a restart.
 * This is not DynamoDB and is never used when deployed to AWS.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export function createMemoryStore(filePath = null) {
  let items = new Map(); // key = `${pk}|${sk}`

  if (filePath && existsSync(filePath)) {
    try {
      items = new Map(JSON.parse(readFileSync(filePath, 'utf8')));
    } catch {
      items = new Map();
    }
  }
  const save = () => {
    if (!filePath) return;
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, JSON.stringify([...items.entries()]));
  };
  const query = (pk, prefix) =>
    [...items.entries()]
      .filter(([k]) => k.startsWith(`${pk}|${prefix}`))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([, v]) => v);

  return {
    name: 'memory',
    async listFields(deviceId) {
      return query(`DEVICE#${deviceId}`, 'FIELD#');
    },
    async getField(deviceId, fieldId) {
      return items.get(`DEVICE#${deviceId}|FIELD#${fieldId}`) ?? null;
    },
    async putField(deviceId, field) {
      items.set(`DEVICE#${deviceId}|FIELD#${field.id}`, { ...field, deviceId });
      save();
    },
    async deleteField(deviceId, fieldId) {
      items.delete(`DEVICE#${deviceId}|FIELD#${fieldId}`);
      for (const k of [...items.keys()]) {
        if (k.startsWith(`DEVICE#${deviceId}|ALERT#`) && k.endsWith(`#${fieldId}`)) items.delete(k);
      }
      save();
    },
    async listAllFields() {
      return [...items.entries()].filter(([k]) => k.includes('|FIELD#')).map(([, v]) => v);
    },
    async putAlert(deviceId, alert) {
      items.set(`DEVICE#${deviceId}|ALERT#${alert.date}#${alert.fieldId}`, { ...alert, deviceId });
      save();
    },
    async listAlerts(deviceId) {
      return query(`DEVICE#${deviceId}`, 'ALERT#').reverse();
    },
  };
}
