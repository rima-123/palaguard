# AWS deployment guide

Nothing in this guide has been run by the tool that generated the project. The template passes `cfn-lint`, but the first real `sam deploy` is yours. Budget 20 to 30 minutes.

## What gets created

| Resource | Name in template | Notes |
|---|---|---|
| DynamoDB table | `Table` | On-demand billing, TTL on `ttl` |
| HTTP API | `HttpApi` | CORS, throttling 10 req/s, burst 20 |
| Lambda function | `ApiFunction` | All REST routes |
| Lambda function | `EveningCheckFunction` | Daily check |
| EventBridge schedule | created by the `ScheduleV2` event | `cron(0 15 * * ? *)`, Asia/Kolkata |
| IAM roles | 2 function roles + 1 scheduler role | Created by SAM |
| CloudWatch log groups | one per function | Created on first invocation |
| S3 bucket | SAM managed (`aws-sam-cli-managed-default`) | Holds the deployment package |

## Manual steps, in order

### 1. One-time tools

1. Install **Node.js 22+**, **AWS CLI v2** and **AWS SAM CLI**.
2. Check: `node -v`, `aws --version`, `sam --version`.

### 2. Credentials (never use the root user's keys)

Console steps:

1. Sign in to the AWS Console → **IAM** → **Users** → **Create user** (for example `palaguard-deployer`).
2. Attach **AdministratorAccess** for the hackathon. SAM has to create IAM roles, so a narrowly scoped deploy policy is long; delete this user after the event.
3. Open the user → **Security credentials** → **Create access key** → "Command Line Interface".
4. On your machine:

```bash
aws configure
# AWS Access Key ID:     <paste>
# AWS Secret Access Key: <paste>
# Default region name:   ap-south-1
# Default output format: json
aws sts get-caller-identity     # must print your account id
```

If your account uses IAM Identity Center, run `aws configure sso` instead.

### 3. Billing guard (2 minutes, do it before deploying)

Console → **Billing and Cost Management** → **Budgets** → **Create budget** → "Zero spend budget" (or a 5 USD monthly cost budget) → add your email.

### 4. Deploy the backend

```bash
cd backend
npm test
sam build
sam deploy
```

`samconfig.toml` already sets stack name `palaguard`, region `ap-south-1`, `CAPABILITY_IAM` and a managed S3 bucket. At the end SAM prints outputs. Copy **ApiUrl**.

Check it:

```bash
curl https://<api-id>.execute-api.ap-south-1.amazonaws.com/health
# {"ok":true,"mode":"aws","store":"dynamodb","modelVersion":"1.0.0"}

cd ..
API_URL=https://<api-id>.execute-api.ap-south-1.amazonaws.com npm run smoke
```

The smoke test creates one field, raises one simulated alert and deletes the field again.

### 5. Build and host the frontend

```bash
echo "VITE_API_BASE_URL=https://<api-id>.execute-api.ap-south-1.amazonaws.com" > frontend/.env
npm run build
```

Simplest hosting, **Amplify Hosting manual deploy**:

1. Zip the **contents** of `frontend/dist` (so `index.html` is at the top level of the zip).
2. Console → **AWS Amplify** → **Create new app** → **Deploy without Git**.
3. App name `palaguard`, branch name `main`, drag in the zip → **Save and deploy**.
4. Open the `https://main.<id>.amplifyapp.com` URL. The bar under the header should be green: "Connected to AWS (Lambda + DynamoDB)".

The app uses hash routing, so no rewrite rules are needed.

A hosted URL is optional for this hackathon (the rules score local and deployed projects equally and there is no live demo), but the green bar and the AWS console make strong video evidence.

### 6. Lock CORS to your site (recommended)

```bash
cd backend
sam deploy --parameter-overrides AllowedOrigin=https://main.<id>.amplifyapp.com
```

If you keep running the frontend from `localhost:5173` against the deployed API, leave the default `*`.

### 7. Prove the schedule works without waiting for 3 PM

1. Save a field in the app.
2. Invoke the scheduled function by hand:

```bash
aws lambda invoke --function-name <EveningCheckFunctionName output> --region ap-south-1 out.json && cat out.json
# {"checked":1,"alerts":0,"failed":0}
```

3. Console → **EventBridge** → **Scheduler** → **Schedules** to show the daily schedule, and **DynamoDB** → **Explore items** to show `FIELD#` and `ALERT#` items. Both are good shots for the video.

The hand invocation uses the live forecast, so `alerts` is 0 unless frost is really forecast. Use "Run evening check now" with a simulated scenario to show an alert being written to DynamoDB (it is stored with `simulated: true`).

## IAM permissions (least privilege at run time)

| Role | Allowed actions | Resource |
|---|---|---|
| `ApiFunction` | `dynamodb:GetItem`, `PutItem`, `DeleteItem`, `Query` | this table only |
| `EveningCheckFunction` | `dynamodb:Scan`, `PutItem` | this table only |
| both | CloudWatch Logs write (AWS managed basic execution policy, added by SAM) | own log group |
| Scheduler role | `lambda:InvokeFunction` | `EveningCheckFunction` only |

No function can read another table, call another AWS service, or manage IAM.

## Cost estimate

Expected hackathon usage: a few hundred API calls, one scheduled run per day, a few kilobytes of data.

- **Lambda**: far inside the always-free allowance (1 million requests and 400,000 GB-seconds per month).
- **DynamoDB on-demand**: billed per request; at this volume a fraction of a cent. Storage is negligible.
- **API Gateway HTTP API**: billed per million requests; at this volume a fraction of a cent.
- **EventBridge Scheduler**: about 30 invocations a month, inside its free allowance.
- **CloudWatch Logs**, **S3 deployment bucket**, **Amplify Hosting**: kilobytes to a few megabytes.

Realistic total: **well under 1 USD for the event**, and covered by new-account credits. Prices and free-tier terms change and differ by account age, so confirm on the AWS pricing pages; the budget alert from step 3 is your safety net.

Precautions already in the template: API throttling, 15 s API timeout, 120 s scheduled timeout, no provisioned capacity, no NAT gateway, no always-on compute, 4 KB request body limit, 10 fields per device.

## Cleanup

```bash
bash scripts/cleanup.sh          # or: cd backend && sam delete --stack-name palaguard --region ap-south-1
```

Then, in the console:

1. **Amplify** → your app → **App settings** → **General settings** → **Delete app**.
2. **CloudWatch** → **Log groups** → delete `/aws/lambda/palaguard-*`.
3. **S3** → empty and delete the `aws-sam-cli-managed-default-*` bucket if you do not use SAM elsewhere (also delete the `aws-sam-cli-managed-default` CloudFormation stack).
4. **IAM** → delete the `palaguard-deployer` user and its access key.
5. A day later, check **Billing** → **Bills** shows nothing unexpected.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `sam deploy` fails with "Unable to locate credentials" | Run `aws configure` |
| Deploy fails on `nodejs22.x` | Region or SAM CLI too old. Update SAM CLI, or change `Runtime` to the newest Node.js runtime Lambda offers |
| Browser shows "Cannot reach the PalaGuard API" | `frontend/.env` not set before `npm run build`, or CORS origin mismatch after step 6 |
| `/assess` returns 502 `weather_unavailable` | Open-Meteo was slow or down. Retry. Simulated scenarios do not depend on it |
| `{"message":"Not Found"}` from API Gateway | Path typo. There is no stage prefix, routes start at `/` |
