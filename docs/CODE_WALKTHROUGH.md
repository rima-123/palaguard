# Code walkthrough for the team

Read this once with the code open. After it, both of you should be able to explain any file. Suggested split for presenting: **Rima** takes the frost model and backend; **Rahul** takes the frontend and AWS. Swap if you prefer, but each of you should be able to cover the other's part in two sentences.

## The idea in five sentences

1. Forecasts give air temperature; frost damage depends on leaf temperature.
2. Leaves cool below air temperature on clear, calm, dry nights.
3. We estimate that cooling from three forecast variables.
4. We compare the coldest leaf estimate with what the crop can survive at its stage.
5. We turn the result into a risk level and actions with a sunset deadline.

## Backend, in reading order

### 1. `backend/src/engine/frost.mjs` (the heart, about 150 lines)

- `MODEL`: every constant in one object. It is returned by `GET /catalog` and rendered on the "How it works" page, so UI and code cannot drift apart.
- `estimateCanopyC(hour)`: the formula. Three factors between 0 and 1 (`clear`, `calm`, `dryness`) scale a maximum of 3.5°C extra cooling. Then the dew-point damping.
- `splitNights(hours, nowLocal)`: groups hourly rows into nights. An hour at or after 18:00 belongs to that date's night; an hour at or before 09:00 belongs to the previous date's night. Incomplete nights and nights that have already ended are dropped.
- `assessNight(night, criticalC)`: finds the coldest canopy hour, computes the margin, level, frost window and frost type, and summarises the drivers.
- `assess(forecast, criticalC)`: runs the two together.

Try it: change `maxRadiativeDepressionC` to 2.0, run `npm test` in `backend`, and see which tests fail and why.

### 2. `engine/crops.mjs`, `engine/advice.mjs`, `engine/scenarios.mjs`

- `crops.mjs`: a table of crop → stage → critical temperature, with English and Hindi names.
- `advice.mjs`: `buildActions(night, crop)` returns an ordered list. High and severe always start with "irrigate before sunset"; covers are added for tender crops or severe nights; a black-frost note is added when relevant. Each action has `text.en` and `text.hi`.
- `scenarios.mjs`: generates synthetic weather with a simple daily temperature curve. Used only when the caller passes `scenario`. Output is marked `source: "simulated"`.

### 3. `weather.mjs`

- `fetchForecast(lat, lon)`: builds the Open-Meteo URL (hourly temperature, dew point, wind in m/s, cloud cover; daily sunset; `timezone=auto`; one past day, four forecast days) with an 8-second timeout.
- `parseForecast(json)`: checks the shape and converts column arrays into row objects. Throws `UpstreamError` on anything unexpected, which the router maps to HTTP 502.
- `geocode(query)`: place search.

### 4. `service.mjs`

- `assessField(input)`: gets a forecast (live or simulated), runs the engine, attaches actions, returns the API response object.
- `runCheck(store, fields, opts)`: loops over fields, assesses tonight, stores an alert if the level is not `none`. A per-run cache means fields in the same ~1 km cell share one weather call. Errors on one field do not stop the loop.

### 5. `router.mjs`

One function, `handleRequest(req, deps)`. It validates everything (`num`, `cropStage`, `scenarioOf`, `deviceOf`, `parseBody`), dispatches on method and path, and converts thrown errors into `{status, body}`. It has no idea whether it is running in Lambda or locally.

### 6. `store/dynamo.mjs` and `store/memory.mjs`

Two objects with the same seven methods (`listFields`, `getField`, `putField`, `deleteField`, `listAllFields`, `putAlert`, `listAlerts`). The DynamoDB one imports the AWS SDK lazily, because the SDK is provided by the Lambda runtime and is not installed locally.

### 7. `handlers/api.mjs`, `handlers/scheduled.mjs`, `local-server.mjs`

Thin adapters. `api.mjs` turns an API Gateway event into the router's request object. `scheduled.mjs` loads all fields and calls `runCheck`. `local-server.mjs` does the same job as `api.mjs` for a plain Node HTTP server and adds CORS headers (API Gateway does that on AWS).

## Infrastructure: `backend/template.yaml`

Read top to bottom: one parameter (`AllowedOrigin`), globals (Node 22, arm64, 256 MB), then four resources: the table, the HTTP API, the API function with ten route events and an inline IAM policy, and the scheduled function with a `ScheduleV2` event. Outputs give you the API URL.

Be ready to answer: "What does `Transform: AWS::Serverless-2016-10-31` do?" It tells CloudFormation to expand SAM's short resource types into full Lambda, IAM, API Gateway and Scheduler resources.

## Frontend, in reading order

- `lib/api.ts`: one `request()` function with a 20-second timeout and a typed `ApiError`; `api.*` methods; `deviceId()` creates and stores a random UUID.
- `lib/app-context.tsx`: global state. Language, selected data source (live or scenario), catalogue and health loaded at start, `t()` for UI strings, `tr()` for bilingual objects from the API, `errorText()` to turn errors into messages.
- `lib/strings.ts`: all English and Hindi UI text. The `hi` object is typed so a missing key is a compile error.
- `components/forms.tsx`: `LocationPicker` (search, geolocation, shortcuts), `CropStageSelect`, `SourceSelect`.
- `components/AssessmentView.tsx`: three night tabs, then for the selected night a summary card, the plan, the drivers and the chart.
- `components/NightChart.tsx`: SVG chart built by hand. `scale()` maps values to pixels. A pointer handler finds the nearest hour for the read-out. Below it, the same data as a table.
- `pages/`: `Landing`, `Check` (the core flow), `Dashboard` (fields, per-field outlook, alerts, run-now), `FieldDetail`, `HowItWorks` (renders the model constants from the API).

State pattern used everywhere: `loading` → `error` (with retry) or data, and an explicit empty state when there is no data.

## Five things to practise explaining without notes

1. Why a leaf is colder than the air, and the three drivers.
2. One worked example: air 1.2°C, cloud 3%, wind 0.6 m/s, dew point −3.5°C → depression ≈ 3.2°C → leaf ≈ −2.0°C; potato threshold −1.0°C → margin −1.0 → severe.
3. The DynamoDB key design and why the alert key makes the job idempotent.
4. Why the router is separate from the Lambda handler.
5. What is not validated, and what you would do next.

## Useful commands while exploring

```bash
npm run dev                                   # everything locally
cd backend && npm test                        # model and API tests
npm run smoke                                 # every endpoint over HTTP
curl -s localhost:8787/catalog | less         # constants and crops
curl -s -X POST localhost:8787/assess -H 'content-type: application/json' \
  -d '{"lat":27.18,"lon":78.01,"crop":"potato","stage":"vegetative","scenario":"severe-frost"}' | less
```
