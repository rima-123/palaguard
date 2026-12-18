# API reference

Base URL: `http://localhost:8787` (local demo) or the `ApiUrl` stack output (AWS).
All bodies are JSON. Errors have the shape `{"error": "<code>", "message": "<text>"}`.

Routes under `/fields` and `/alerts` require the header `x-device-id` (16 to 64 characters, letters, digits, hyphens). It scopes data to one browser. It is not authentication.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Mode and store in use |
| GET | `/catalog` | Crops, stages, thresholds, scenarios, model constants |
| GET | `/geocode?q=` | Place search (proxied to Open-Meteo geocoding) |
| POST | `/assess` | One-off assessment, nothing stored |
| GET | `/fields` | List saved fields |
| POST | `/fields` | Save a field (max 10 per device) |
| DELETE | `/fields/{id}` | Delete a field and its alerts |
| GET | `/fields/{id}/assessment` | Assessment for a saved field. Optional `?scenario=` |
| GET | `/alerts` | Alerts for this device, newest first |
| POST | `/alerts/run` | Run the evening check now for this device's fields |

## GET /health

```json
{ "ok": true, "mode": "local-demo", "store": "memory", "modelVersion": "1.0.0" }
```

`mode` is `aws` and `store` is `dynamodb` when deployed.

## POST /assess

Request:

```json
{ "lat": 27.18, "lon": 78.01, "crop": "potato", "stage": "vegetative", "scenario": "severe-frost" }
```

`scenario` is optional. Omit it (or send `"live"`) for the real forecast. Valid ids: `severe-frost`, `cloudy-mild`, `windy-cold`.

Response `200` (hours shortened):

```json
{
  "source": "simulated",
  "scenario": "severe-frost",
  "simulated": true,
  "timezone": "Asia/Kolkata",
  "generatedForLocalTime": "2026-12-18T15:00",
  "location": { "lat": 27.18, "lon": 78.01 },
  "crop": "potato",
  "stage": "vegetative",
  "criticalC": -1,
  "modelVersion": "1.0.0",
  "nights": [
    {
      "date": "2026-12-18",
      "level": "severe",
      "criticalC": -1,
      "minAirC": 1.2,
      "minCanopyC": -2,
      "minAt": "2026-12-19T06:00",
      "marginC": -1,
      "frostType": "black",
      "window": { "start": "2026-12-19T04:00", "end": "2026-12-19T07:00", "hours": 4 },
      "sunset": "2026-12-18T17:28",
      "drivers": { "avgCloudPct": 3, "avgWindMs": 0.6, "minDewC": -3.5, "radiativeGapC": 3.2 },
      "hours": [ { "time": "2026-12-18T18:00", "airC": 13.2, "dewC": -3.5, "windMs": 0.6, "cloudPct": 3, "canopyC": 9.4 } ],
      "actions": [ { "id": "irrigate", "priority": "high", "by": "17:28", "text": { "en": "...", "hi": "..." } } ]
    }
  ]
}
```

`level` is one of `none`, `watch`, `high`, `severe`. `date` is the evening the night starts. All times are local to the field.

## POST /fields

```json
{ "name": "North plot", "place": "Agra", "lat": 27.18, "lon": 78.01, "crop": "potato", "stage": "vegetative" }
```

Response `201`: `{ "field": { "id": "<uuid>", "name": "...", "createdAt": "..." } }`

## POST /alerts/run

Request: `{ "scenario": "severe-frost" }` or `{}` for the live forecast.
Response: `{ "checked": 2, "alerts": 2, "failed": 0, "results": [ { "fieldId": "...", "level": "severe", "date": "2026-12-18" } ] }`

An alert is stored for each field whose level tonight is `watch` or higher. Alerts created from a scenario carry `"simulated": true`.

## Error codes

| Status | `error` | When |
|---|---|---|
| 400 | `invalid_request` | Validation failed; `message` says which field |
| 401 | `missing_device` | `x-device-id` missing or malformed |
| 404 | `not_found` | Unknown route or field |
| 409 | `limit_reached` | More than 10 fields |
| 413 | `too_large` | Body over 4 KB |
| 502 | `weather_unavailable` | Open-Meteo failed or timed out (8 s) |
| 500 | `internal_error` | Unexpected; details only in CloudWatch Logs |

## Try it

```bash
curl -s localhost:8787/catalog | head -c 300
curl -s -X POST localhost:8787/assess -H 'content-type: application/json' \
  -d '{"lat":27.18,"lon":78.01,"crop":"potato","stage":"vegetative"}'
```
