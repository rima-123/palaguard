# Architecture

## Overview

```mermaid
flowchart TB
  subgraph Client
    B[React SPA<br/>Vite, TypeScript, Tailwind]
  end
  subgraph AWS [AWS account, ap-south-1]
    G[API Gateway HTTP API<br/>CORS, throttling]
    A[Lambda: ApiFunction<br/>src/handlers/api.mjs]
    C[Lambda: EveningCheckFunction<br/>src/handlers/scheduled.mjs]
    S[EventBridge Scheduler<br/>cron 0 15 * * ? *  Asia/Kolkata]
    T[(DynamoDB single table<br/>PK, SK, ttl)]
    W[CloudWatch Logs]
  end
  O[Open-Meteo<br/>forecast + geocoding]

  B -- HTTPS JSON, x-device-id --> G --> A
  A --> T
  A --> O
  S --> C
  C --> T
  C --> O
  A & C --> W
```

## Request flow: quick check

```mermaid
sequenceDiagram
  participant U as Browser
  participant G as API Gateway
  participant L as Lambda (ApiFunction)
  participant O as Open-Meteo
  U->>G: POST /assess {lat, lon, crop, stage}
  G->>L: HTTP API v2 event
  L->>L: validate input
  L->>O: GET /v1/forecast (hourly temp, dew point, wind, cloud, sunset)
  O-->>L: 5 days of hourly data, local time
  L->>L: split into nights, estimate canopy temp, compare with threshold, build actions
  L-->>U: 200 {nights:[{level, minCanopyC, window, hours[], actions[]}]}
```

## Daily flow: evening check

```mermaid
sequenceDiagram
  participant S as EventBridge Scheduler
  participant L as Lambda (EveningCheckFunction)
  participant D as DynamoDB
  participant O as Open-Meteo
  S->>L: 15:00 Asia/Kolkata
  L->>D: Scan (SK begins_with FIELD#)
  loop each field (forecast cached per ~1 km cell)
    L->>O: forecast
    L->>L: assess tonight
    alt level is watch, high or severe
      L->>D: PutItem ALERT#date#fieldId with ttl = now + 7 days
    end
  end
  L->>L: log {fields, checked, alerts, failed}
```

## Code layout

```
backend/
  template.yaml              SAM template (all AWS resources)
  src/
    engine/frost.mjs         canopy model, night splitting, risk bands   (pure)
    engine/crops.mjs         crop and stage thresholds                   (pure)
    engine/advice.mjs        action plan, English + Hindi                (pure)
    engine/scenarios.mjs     SIMULATED weather generators                (pure)
    weather.mjs              Open-Meteo client and response parser
    service.mjs              assessField(), runCheck()
    router.mjs               validation + routing, transport independent
    store/dynamo.mjs         DynamoDB implementation of the store
    store/memory.mjs         in-memory implementation (local demo, tests)
    handlers/api.mjs         Lambda entry: API Gateway event -> router
    handlers/scheduled.mjs   Lambda entry: schedule -> runCheck
    local-server.mjs         local demo HTTP server -> router
frontend/src/
  lib/                       api client, types, i18n strings, formatting, app context
  components/                Layout, forms, AssessmentView, NightChart, ui primitives
  pages/                     Landing, Check, Dashboard, FieldDetail, HowItWorks
```

The key design choice: **`router.mjs` knows nothing about Lambda or HTTP servers, and nothing about DynamoDB.** It takes `{method, path, query, headers, body}` plus a `store` object. That is why local demo mode and the deployed API run identical logic, and why the whole API is unit tested without AWS.

## The frost model

For every hour of a night (18:00 to 09:00 local time):

```
clear   = 1 - cloud_cover / 100
calm    = clamp((3.0 - wind) / (3.0 - 0.5), 0, 1)          wind in m/s at 10 m
dryness = clamp((T_air - T_dew) / 8, 0, 1)
depression = 0.5 + 3.5 * clear * calm * (0.6 + 0.4 * dryness)
T_canopy   = T_air - depression
if T_canopy < T_dew:  T_canopy = T_dew - 0.5 * (T_dew - T_canopy)
```

Then, per night:

```
margin = min(T_canopy) - critical(crop, stage)
severe  if margin < 0
high    if margin < 1.5
watch   if margin < 3.5
none    otherwise
frost window = hours where T_canopy <= critical + 1.0
frost type   = "hoar" if min T_canopy <= 0 and dew point is within 0.5 of it or above, else "black"
```

Why these terms:

- **Cloud**: clouds return long-wave radiation to the ground. Clear sky maximises net loss.
- **Wind**: wind mixes the warmer air above the surface inversion down to the crop. Calm air lets the leaf decouple from the 2 m air.
- **Dryness**: water vapour is the main absorber of long-wave radiation in clear air; dry air radiates more freely.
- **Dew-point damping**: when a surface reaches the dew point, condensation or deposition releases latent heat and slows cooling.
- **Watch band of 3.5°C**: covers typical forecast error for night minimums plus within-field variation.

The 4°C maximum gap between leaf and 2 m air is in the range commonly reported for radiative frost nights. The constants were chosen by reasoning, **not fitted to measurements**. This is stated in the app.

Crop thresholds are in `engine/crops.mjs`. They are indicative values in the spirit of the critical-temperature tables in FAO's *Frost Protection: fundamentals, practice and economics* (Snyder and de Melo-Abreu, 2005) and, for wheat, Kansas State University's *Spring Freeze Injury to Kansas Wheat* (C646). They were written from general knowledge of those sources, not copied from them, and must be validated before real use.

## Database schema

Single DynamoDB table, on-demand billing.

| Item | PK | SK | Attributes |
|---|---|---|---|
| Field | `DEVICE#<deviceId>` | `FIELD#<fieldId>` | `id, name, place, lat, lon, crop, stage, createdAt, deviceId` |
| Alert | `DEVICE#<deviceId>` | `ALERT#<YYYY-MM-DD>#<fieldId>` | `fieldId, fieldName, crop, stage, date, level, minAirC, minCanopyC, criticalC, window, frostType, topAction{en,hi}, simulated, trigger, createdAt, ttl` |

Access patterns:

| Need | Operation |
|---|---|
| A device's fields | `Query PK = DEVICE#id AND begins_with(SK, "FIELD#")` |
| One field | `GetItem` |
| A device's alerts, newest first | `Query ... begins_with(SK, "ALERT#")`, `ScanIndexForward = false` |
| All fields for the daily run | `Scan` with filter `begins_with(SK, "FIELD#")` |

The alert sort key makes the daily run **idempotent**: running twice for the same night overwrites the same item. TTL removes alerts after 7 days at no cost.

## Scalability

- Lambda and DynamoDB on-demand scale with traffic without configuration changes.
- **First bottleneck: the daily Scan.** Fix: add a sparse GSI (`GSI1PK = "FIELD"`, `GSI1SK = <geohash>`) and have the scheduler fan out one invocation per region through SQS, so each worker handles a bounded batch.
- **Second bottleneck: the weather API.** The batch already caches forecasts per ~1 km cell. At scale, group fields by forecast grid cell so cost grows with area covered, not with number of farmers, and move to a licensed or self-hosted Open-Meteo instance.
- Reads of assessments could be cached per grid cell and model run (forecasts update every few hours).

## Security

- No secrets anywhere: the weather API is keyless and AWS access is by IAM role.
- Least-privilege function roles (see `docs/AWS_DEPLOYMENT.md`).
- Input validation on every route: numeric ranges, enum checks with `Object.hasOwn` (no prototype keys), string length limits, 4 KB body limit, id format checks.
- API Gateway throttling and a 10-field cap per device limit abuse.
- Only coordinates rounded to 3 decimals are sent to the weather provider.
- **Gap:** the device id is an identifier, not authentication. Documented in the README.

## Accessibility

Semantic landmarks and a skip link, labelled form controls, visible focus rings, 44 px minimum touch targets, risk shown by text and shape as well as colour, an hourly data table as an alternative to the chart, `lang` attribute switched with the language, reduced-motion respected.
