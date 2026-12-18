/**
 * DynamoDB store (single table).
 *
 *   PK = DEVICE#<deviceId>
 *   SK = FIELD#<fieldId>                 saved field
 *   SK = ALERT#<eveningDate>#<fieldId>   frost alert, expires through TTL
 *
 * The AWS SDK v3 is provided by the Lambda Node.js runtime, so it is imported
 * lazily and is not a package dependency.
 */

const ALERT_TTL_DAYS = 7;

export async function createDynamoStore(tableName, injected = null) {
  let doc;
  let cmd;
  if (injected) {
    ({ doc, cmd } = injected);
  } else {
    const { DynamoDBClient } = await import('@aws-sdk/client-dynamodb');
    const lib = await import('@aws-sdk/lib-dynamodb');
    doc = lib.DynamoDBDocumentClient.from(new DynamoDBClient({}), {
      marshallOptions: { removeUndefinedValues: true },
    });
    cmd = lib;
  }
  const strip = ({ PK, SK, ttl, ...rest }) => rest;

  async function queryAll(pk, prefix, forward = true) {
    const out = [];
    let ExclusiveStartKey;
    do {
      const res = await doc.send(
        new cmd.QueryCommand({
          TableName: tableName,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
          ExpressionAttributeValues: { ':pk': pk, ':sk': prefix },
          ScanIndexForward: forward,
          ExclusiveStartKey,
        }),
      );
      out.push(...(res.Items ?? []));
      ExclusiveStartKey = res.LastEvaluatedKey;
    } while (ExclusiveStartKey);
    return out.map(strip);
  }

  return {
    name: 'dynamodb',
    listFields: (deviceId) => queryAll(`DEVICE#${deviceId}`, 'FIELD#'),
    async getField(deviceId, fieldId) {
      const res = await doc.send(
        new cmd.GetCommand({ TableName: tableName, Key: { PK: `DEVICE#${deviceId}`, SK: `FIELD#${fieldId}` } }),
      );
      return res.Item ? strip(res.Item) : null;
    },
    async putField(deviceId, field) {
      await doc.send(
        new cmd.PutCommand({
          TableName: tableName,
          Item: { PK: `DEVICE#${deviceId}`, SK: `FIELD#${field.id}`, ...field, deviceId },
        }),
      );
    },
    async deleteField(deviceId, fieldId) {
      await doc.send(
        new cmd.DeleteCommand({ TableName: tableName, Key: { PK: `DEVICE#${deviceId}`, SK: `FIELD#${fieldId}` } }),
      );
      const alerts = await queryAll(`DEVICE#${deviceId}`, 'ALERT#');
      for (const a of alerts.filter((x) => x.fieldId === fieldId)) {
        await doc.send(
          new cmd.DeleteCommand({
            TableName: tableName,
            Key: { PK: `DEVICE#${deviceId}`, SK: `ALERT#${a.date}#${fieldId}` },
          }),
        );
      }
    },
    async listAllFields() {
      // Scan is acceptable at hackathon scale. See docs/ARCHITECTURE.md for the
      // sparse GSI that replaces it at larger scale.
      const out = [];
      let ExclusiveStartKey;
      do {
        const res = await doc.send(
          new cmd.ScanCommand({
            TableName: tableName,
            FilterExpression: 'begins_with(SK, :sk)',
            ExpressionAttributeValues: { ':sk': 'FIELD#' },
            ExclusiveStartKey,
          }),
        );
        out.push(...(res.Items ?? []));
        ExclusiveStartKey = res.LastEvaluatedKey;
      } while (ExclusiveStartKey);
      return out.map(strip);
    },
    async putAlert(deviceId, alert) {
      const ttl = Math.floor(Date.now() / 1000) + ALERT_TTL_DAYS * 86400;
      await doc.send(
        new cmd.PutCommand({
          TableName: tableName,
          Item: { PK: `DEVICE#${deviceId}`, SK: `ALERT#${alert.date}#${alert.fieldId}`, ...alert, deviceId, ttl },
        }),
      );
    },
    listAlerts: (deviceId) => queryAll(`DEVICE#${deviceId}`, 'ALERT#', false),
  };
}
