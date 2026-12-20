# Submission kit: PalaGuard

Hackathon: AWS × WeMakeDevs **Winter Hacks 2026** (Bharat Builds Tour, event 03)
Team: **RANDOM** (Rima Roy, team leader; Rahul Kumar)

The rules ask for three things: a **public repository**, a **demo video of up to three minutes** on YouTube (public or unlisted, viewable signed out), and a **short writeup** covering the problem, the build, and where AWS fits. Judges score only what is submitted and shown in the video.

---

## Project name

PalaGuard

## One-line pitch

Weather apps forecast the air; PalaGuard forecasts your crop's leaf temperature and tells you what to do before sunset.

## Short description (about 50 words)

PalaGuard is a frost early-warning tool for small farmers. It turns a real hourly forecast into an estimated leaf temperature for a specific crop and growth stage, flags dangerous nights up to three days ahead, and gives a time-bound action plan in English and Hindi. Saved fields are checked automatically every afternoon on AWS.

## Detailed description

Frost ("pala") damages potato, mustard, tomato, pea and nursery crops across north India every winter, often on nights when the forecast minimum was above zero. Forecasts report air temperature at 2 m. On clear, calm, dry nights, leaves radiate heat to the sky and run several degrees colder than that air.

PalaGuard closes that gap. A farmer picks a field location, a crop and its growth stage. The backend fetches the hourly forecast from Open-Meteo and, for each night hour, estimates canopy temperature from cloud cover, wind speed and dew point. The coldest value of the night is compared with the damage threshold for that crop stage. The result is one of four levels (no risk, watch, high risk, damage likely), the hours of the frost window, whether to expect white or black frost, and a short list of actions with a sunset deadline.

Fields can be saved. An Amazon EventBridge schedule triggers a Lambda function at 15:00 India time every day; it checks every saved field and writes alerts to DynamoDB, which the dashboard displays. The time is deliberate: irrigation and covering only help if done before sunset.

The model is deterministic and fully disclosed in the app. There is no LLM in the product.

## Problem statement

Farmers lose frost-sensitive crops on nights that generic forecasts do not flag, because air temperature is not leaf temperature, and because different crops and growth stages fail at very different temperatures. They need a warning that is specific to their crop, early enough to act, and in their language.

## Innovation and uniqueness

- Predicts **leaf temperature against a crop-stage threshold** instead of repeating the air forecast.
- **Explainable by design**: every constant is visible in the UI and the API; each result shows which driver (cloud, wind, dryness) caused it.
- **Timed for action**: daily check at 3 PM, actions carry the day's sunset time.
- Distinguishes **black frost**, which gives no visible warning.
- Leaves out smoke fires on evidence and air-quality grounds.
- Honest demo mode: simulated scenarios are marked in the API response and on screen.

## AWS services used

| Service | Role |
|---|---|
| AWS Lambda | Frost engine, REST API, daily batch check |
| Amazon API Gateway (HTTP API) | Public endpoint, CORS, throttling |
| Amazon DynamoDB | Fields and alerts, single-table design, TTL |
| Amazon EventBridge Scheduler | Daily 15:00 Asia/Kolkata trigger |
| AWS SAM CLI | Infrastructure as code, build and deploy |
| IAM, CloudWatch Logs | Least-privilege roles, logging |
| AWS Amplify Hosting (optional) | Static frontend hosting |

## Technical implementation

- **Backend**: Node.js 22 ES modules with zero runtime dependencies. A transport-independent router is called by both the Lambda handler and a local Node server, so local demo mode runs the same code as AWS. A store interface has DynamoDB and in-memory implementations.
- **Frost engine**: pure functions. Splits the hourly series into nights (18:00 to 09:00 local), estimates canopy temperature, derives risk level, frost window and frost type, then builds a bilingual action plan.
- **Frontend**: React 19, TypeScript (strict), Vite, Tailwind CSS 4. Hand-written responsive SVG chart with a table alternative. English and Hindi.
- **Infrastructure**: one SAM template; two Lambda functions (arm64), HTTP API with ten routes, DynamoDB on-demand with TTL, a time-zone-aware schedule, and IAM policies restricted to the needed DynamoDB actions on one table.
- **Quality**: 29 backend tests, 5 frontend tests, an HTTP smoke test that also runs against the deployed API, strict typecheck, lint, `cfn-lint`.

## Social impact

Intended users are smallholders with frost-sensitive winter crops. A correct warning the afternoon before lets a farmer take cheap protective steps (a light irrigation, covering a nursery). We have not run a field trial and make no claims about losses prevented.

## Scalability

Serverless and pay-per-request throughout. Forecasts are fetched per grid cell, so cost grows with area covered rather than number of farmers. Next steps at scale: a sparse GSI plus SQS fan-out for the daily run, cached assessments per cell, and a licensed or self-hosted weather source. Details in `docs/ARCHITECTURE.md`.

## Challenges faced

- **Local AWS setup.** Getting AWS SAM local, Docker and DynamoDB Local to work together took the most time. The Lambda function runs inside a container, so it cannot reach a local database without an explicit endpoint setting.
- **A misleading status bar.** While testing with SAM local, the app showed "Connected to AWS" although nothing was deployed. We learned that a status message must be checked against what is really running, and we state clearly in the video that the project runs locally.
- **Keeping the model explainable.** We wanted a frost model that a farmer or agronomist can check, so we kept it to a few clear rules instead of a black box.
- **Time handling.** Nights cross midnight, so a check made at 2 AM must still show the night in progress.
- **Being honest about demo data.** There was no real frost night during the hackathon, so we added simulated scenarios and labelled them on screen and in the API response.
- **The three-minute video limit.** Our first voice recording was too long, so we had to tighten and re-record parts of it.

## Future scope

Sensor calibration and published error; agronomist-reviewed thresholds; WhatsApp, SMS and voice alerts; Cognito phone sign-in; more crops and languages; an aggregate view for extension officers and FPOs.

## AI assistance disclosure

Required by the rules ("AI coding tools are allowed. List the ones you used in the writeup").

- **Claude (Anthropic)**: idea research and selection, code, tests, documentation, and demo video assembly (screen capture, captions, audio merge). The voice-over was recorded by the team.

The product itself contains no generative AI.

## Links

- GitHub repository: https://github.com/rima-123/palaguard
- Demo video (YouTube, unlisted): https://youtu.be/5gV1zFsVqUg
- Live deployment: not deployed to the cloud. The project runs locally with AWS SAM CLI.

---

## 30-second elevator pitch

"Last night's forecast said plus two degrees. This morning the potato crop was black. That happens every winter, because forecasts measure the air and frost happens on the leaf. PalaGuard takes the real forecast for your field, estimates how cold your crop's leaves will get from cloud, wind and humidity, and compares that with what your crop can survive at its current stage. If tonight is dangerous, you know by three in the afternoon, with a plan: irrigate lightly before sunset, cover the nursery. It runs on Lambda, API Gateway, DynamoDB and EventBridge, costs almost nothing, and every number in the model is open for anyone to check."

---

## Submission checklist

**Eligibility and accounts**

- [ ] Both members are checked in to Winter Hacks with their own WeMakeDevs accounts
- [ ] Both members have AWS Builder Center profiles with student verification complete
- [ ] Registration details match the Builder Center profiles (needed for the Amazon fast-track)

**Repository**

- [ ] Public GitHub repo, pushed during the event (17 to 20 Dec), no backdated commits
- [ ] No `.env`, credentials, `node_modules` or `.aws-sam` committed
- [ ] README links (video, repo, deployment) filled in
- [ ] Screenshots added

**AWS**

- [ ] `sam deploy` succeeded in your account
- [ ] `API_URL=... npm run smoke` passes against the deployed API
- [ ] App shows the green "Connected to AWS" bar

**Video (up to 3:00)**

- [ ] Shows what it does, who it is for, and **where AWS fits** (console shots, not just a mention)
- [ ] Every feature you want credit for is on screen
- [ ] Simulated data is visibly labelled when used
- [ ] Uploaded to YouTube as public or unlisted; tested in a signed-out or incognito window

**Writeup**

- [ ] Problem, build, where AWS fits
- [ ] AI tools listed
- [ ] "Challenges" section reflects your own experience

**Submit**

- [ ] One submission for the team through the hackathon form, before the deadline
- [ ] Confirmation received
