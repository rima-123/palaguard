# PalaGuard

**The forecast says +2°C. Your potato leaves will be at −2°C.**
Field-level frost early warning for small farmers, with a before-sunset action plan in English and Hindi.

Built for **AWS × WeMakeDevs Winter Hacks 2026** (Bharat Builds Tour) by **Team RANDOM**.

> "Pala" (पाला) is the Hindi word for frost.

---

## Problem

Every December and January, frost nights damage potato, mustard, tomato, pea and nursery crops across north India. The frustrating part for farmers is that it often happens on nights when the weather app showed a minimum of +2 or +3°C.

The reason is physics, not a bad forecast. Forecasts report **air temperature at 2 m height**. On clear, calm, dry nights, leaves radiate heat to the sky and become several degrees colder than the air around them. A generic weather app cannot tell a farmer:

1. whether *their crop at its current growth stage* is in danger tonight, and
2. what to do about it *while there is still daylight*.

## Solution

PalaGuard takes a field location, a crop and a growth stage, and for each of the next three nights:

- pulls the real hourly forecast (air temperature, dew point, wind, cloud cover) from Open-Meteo,
- estimates **leaf (canopy) temperature** hour by hour with a transparent radiative-cooling model,
- compares the coldest leaf temperature with the **damage threshold for that crop stage**,
- returns a risk level, the frost window, and a short action plan with a sunset deadline.

Saved fields are re-checked automatically every day at **15:00 India time** by a scheduled Lambda function, which stores an alert for every field at risk.

## Key features

- **Quick check, no sign-up**: place search or browser location, crop, stage, result.
- **Three-night outlook** with a selectable night, hourly chart (air vs estimated leaf vs threshold, frost window shaded) and an accessible hourly table.
- **"Why this night"** panel: cloud, wind, dew point and the leaf-to-air gap, so the result is explainable.
- **Action plan with deadlines** (for example "by 17:28: light irrigation"), in **English and Hindi**.
- **White frost vs black frost** detection (black frost gives no visible warning).
- **My fields** dashboard: up to 10 saved fields, outlook per field, alert feed, "Run evening check now".
- **Daily scheduled check** on AWS (EventBridge Scheduler → Lambda → DynamoDB).
- **Clearly labelled simulated scenarios** so the product can be demonstrated on a night with no real frost.
- **Local demo mode** that runs the same backend code without an AWS account, and says so on screen.

## Innovation

- It models the **crop**, not the weather. The core output is estimated leaf temperature against a crop-stage threshold, which is the number that decides damage.
- It is **explainable**. There is no ML model and no LLM. Every constant is published in the app ("How it works") and returned by `GET /catalog`. For a decision that can cost a season's income, a rule a farmer or agronomist can inspect is worth more than a black box.
- It is **time-aware**. The daily check runs at 3 PM because the useful actions (irrigating, covering) must happen before sunset.
- It deliberately **does not recommend smoke fires**, a common folk remedy with weak evidence that worsens winter air pollution.

## Real-world impact

Who it is for: smallholders growing frost-sensitive rabi crops and vegetable nurseries in north India; the same model applies anywhere radiative frost occurs.

We have **not** measured impact and make no numeric claims. What the project demonstrates is a working pipeline from public forecast data to a crop-specific, time-bound warning. See "Known limitations".

## Technology stack

| Layer | Choice |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router (hash routing), hand-written SVG chart |
| Backend | Node.js 22 (ES modules), zero runtime dependencies |
| AWS | Lambda, API Gateway (HTTP API), DynamoDB, EventBridge Scheduler, IAM, CloudWatch Logs |
| IaC | AWS SAM (`backend/template.yaml`) |
| Data | Open-Meteo forecast and geocoding APIs (keyless, CC BY 4.0) |
| Tests | `node:test` (backend), Vitest (frontend), HTTP smoke test script |

## AWS services used and why

| Service | Why it is here |
|---|---|
| **AWS Lambda** | Runs the frost engine and the REST API. Bursty, seasonal traffic fits pay-per-request. arm64, 256 MB. |
| **Amazon API Gateway (HTTP API)** | Public HTTPS endpoint, CORS, throttling (10 req/s, burst 20). |
| **Amazon DynamoDB** | Single table for fields and alerts, on-demand billing, TTL expires alerts after 7 days. |
| **Amazon EventBridge Scheduler** | Triggers the daily 15:00 Asia/Kolkata check with a time-zone-aware cron. |
| **AWS SAM CLI** | One template, `sam build && sam deploy`. Also one of the AWS open-source tools listed by the hackathon. |
| **IAM** | Two function roles, each limited to the DynamoDB actions it needs on this one table. |
| *(optional)* **AWS Amplify Hosting** | Static hosting for the built frontend. |

Not used on purpose: Bedrock or any LLM (the output must be deterministic and inspectable), Cognito (see limitations), SNS SMS (needs DLT registration in India, not feasible in a hackathon).

## System architecture

```mermaid
flowchart LR
  U[Farmer's browser<br/>React + TypeScript] -->|HTTPS JSON| G[Amazon API Gateway<br/>HTTP API]
  G --> L1[AWS Lambda<br/>ApiFunction]
  L1 -->|Query / Get / Put / Delete| D[(Amazon DynamoDB<br/>fields + alerts, TTL)]
  L1 -->|hourly forecast, geocoding| O[Open-Meteo API]
  S[Amazon EventBridge Scheduler<br/>15:00 Asia/Kolkata daily] --> L2[AWS Lambda<br/>EveningCheckFunction]
  L2 -->|Scan fields, Put alerts| D
  L2 --> O
  subgraph Frost engine, shared by both functions
    E1[canopy temperature model] --> E2[crop-stage thresholds] --> E3[action plan EN + HI]
  end
  L1 -.-> E1
  L2 -.-> E1
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/API.md](docs/API.md), [docs/CODE_WALKTHROUGH.md](docs/CODE_WALKTHROUGH.md).

## Installation (local demo mode)

Requires Node.js 22 or newer.

```bash
npm run setup                               # installs backend and frontend dependencies
cp frontend/.env.example frontend/.env      # Windows: copy frontend\.env.example frontend\.env
npm run dev                                 # API on :8787, web app on :5173
```

Open http://localhost:5173.

Local demo mode runs the **same router and frost engine** as the Lambda function, on a small Node HTTP server with a file-backed in-memory store instead of DynamoDB. Weather still comes live from Open-Meteo. The yellow bar under the header states that this is not an AWS deployment.

```bash
npm test          # 29 backend tests + 5 frontend tests
npm run smoke     # HTTP test of every endpoint (local server + mock weather upstream)
npm run check     # typecheck + lint + production build
```

## AWS deployment

Full guide with console steps, costs and cleanup: **[docs/AWS_DEPLOYMENT.md](docs/AWS_DEPLOYMENT.md)**. Short version:

```bash
aws configure                 # your own IAM user or SSO profile, region ap-south-1
cd backend
sam build
sam deploy                    # creates stack "palaguard" in ap-south-1
cd ..
echo "VITE_API_BASE_URL=<ApiUrl output>" > frontend/.env
npm run build                 # static site in frontend/dist
API_URL=<ApiUrl output> npm run smoke     # verifies the deployed API end to end
```

Or run `bash scripts/deploy.sh`. Remove everything with `bash scripts/cleanup.sh`.

## Environment variables

There are no secrets in this project.

| Where | Variable | Purpose |
|---|---|---|
| `frontend/.env` | `VITE_API_BASE_URL` | API base URL. `http://localhost:8787` locally, the `ApiUrl` stack output on AWS. |
| Lambda (set by SAM) | `TABLE_NAME` | DynamoDB table name. |
| Local API (optional) | `PORT`, `ALLOWED_ORIGIN`, `LOCAL_STORE` | See `.env.example`. |
| Any backend (optional) | `OPEN_METEO_FORECAST_URL`, `OPEN_METEO_GEOCODE_URL` | Override the upstream, used by the smoke test. |

AWS credentials are never stored in the repo. They come from your AWS CLI profile at deploy time and from the Lambda execution role at run time.

## Usage

1. **Quick check**: choose a location (search, "Use my location", or a shortcut), crop and stage, then "Check frost risk".
2. Read tonight's level, select other nights, hover or touch the chart, open the hourly table.
3. **Save the field** to have it checked every day at 15:00 IST.
4. **My fields**: see the three-night outlook per field and the alert feed. "Run evening check now" runs the same code as the schedule for your fields.
5. **Weather data** selector: switch between the live forecast and three simulated scenarios for demonstrations.
6. Toggle **हिंदी / English** in the header.

## Screenshots

The demo video below walks through every screen: landing page, quick check, hourly chart, action plan in Hindi, My fields and alerts.

## Demo video

Watch the demo (2 min 50 s): https://youtu.be/5gV1zFsVqUg

Script and shot list: [docs/DEMO_VIDEO.md](docs/DEMO_VIDEO.md).

## Current status

The project runs **locally with AWS SAM CLI**. It has not been deployed to the AWS cloud. The SAM template in `backend/template.yaml` is ready for `sam deploy`.

## Known limitations

- **The leaf temperature model is a heuristic.** It follows well-established physics qualitatively (clear sky, calm wind and dry air increase radiative cooling) but its constants have not been calibrated against field sensors.
- **Crop thresholds are indicative.** They were compiled from general agronomy references and have not been reviewed by an agronomist. They vary with variety, hardening and exposure time.
- **Forecast resolution.** Open-Meteo data is for a grid cell of several kilometres. Cold-air pockets inside a field are not captured.
- **No authentication.** Fields are scoped by a random device id kept in the browser. Anyone who obtains that id can read or change those fields, and clearing browser storage loses them. Cognito is the planned fix.
- **Alerts are in-app only.** There is no SMS, WhatsApp or push delivery yet.
- **Open-Meteo's free tier is for non-commercial use** and has no SLA.
- **The scheduled check uses a table Scan**, which is fine at this scale but needs a GSI later (described in the architecture doc).
- **Not verified from the build environment:** a live call to Open-Meteo and a real AWS deployment. See "Testing status" below.

## Testing status

Executed while building (18 December 2026):

- Backend unit and handler tests: 29 passing (`node:test`).
- Frontend unit tests: 5 passing (Vitest). TypeScript strict typecheck and ESLint clean. Production build succeeds.
- HTTP smoke test: 13 checks passing against the local server with a mock weather upstream.
- Headless Chrome walkthrough at 1280 px and 375 px: landing → simulated check → save field → add second field via search → run check → alerts → Hindi → delete → missing-field error. No horizontal overflow, no unexpected console errors.
- `cfn-lint` on `backend/template.yaml`: clean.

Still to be done by the team (could not be done in the build environment):

- A real request to Open-Meteo (the build sandbox had no access to it). First thing to check after `npm run dev`.
- `sam build` and `sam deploy` to a real AWS account, then `API_URL=... npm run smoke`.
- Browser geolocation ("Use my location") on a real phone.
- Screen reader pass.

## Future roadmap

1. Calibrate the model against low-cost leaf temperature sensors and IMD station minimums, and publish the error.
2. Agronomist review of thresholds with a State Agricultural University or KVK.
3. Alert delivery by WhatsApp or SMS (DLT-registered) and voice calls in local languages.
4. Amazon Cognito phone-number sign-in so fields follow the farmer across devices.
5. More crops and languages (Punjabi, Bengali, Marathi).
6. Village-level aggregate view for extension officers and FPOs.

## Team

**Team RANDOM**

- Rima Roy (team leader)
- Rahul Kumar

## AI tool usage disclosure

The hackathon rules allow AI coding tools and ask teams to list them.

- **Claude (Anthropic)** was used to research the rules, propose and select the idea, generate the code, tests and documentation in this repository, and assemble the demo video (screen capture, captions and audio merge). The voice-over was recorded by the team.
- The team is responsible for reviewing, running, deploying and presenting the project.
- The product itself does **not** use generative AI. The frost model is deterministic code in `backend/src/engine/`.

## Credits and licences

- Weather and geocoding data: [Open-Meteo.com](https://open-meteo.com/), CC BY 4.0.
- Code: MIT, see [LICENSE](LICENSE).

## Push to GitHub

```bash
git init
git add .
git commit -m "PalaGuard: field-level frost early warning (Winter Hacks 2026)"
git branch -M main
git remote add origin https://github.com/rima-123/palaguard.git
git push -u origin main
```

Create the empty **public** repository on GitHub first. Do not backdate commits: the rules disqualify repositories whose history does not match the event dates (17 to 20 December 2026).
