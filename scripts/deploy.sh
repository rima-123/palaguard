#!/usr/bin/env bash
# Deploys the backend to YOUR AWS account with AWS SAM, then builds the frontend against it.
# Requires: AWS CLI configured (aws configure), AWS SAM CLI, Node.js 22+.
# Usage: bash scripts/deploy.sh [allowed-origin]
#   allowed-origin defaults to "*". Pass your frontend URL once you have one.
set -euo pipefail
cd "$(dirname "$0")/.."
ORIGIN="${1:-*}"
STACK="${STACK_NAME:-palaguard}"
REGION="${AWS_REGION:-ap-south-1}"

aws sts get-caller-identity >/dev/null || { echo "AWS CLI is not configured. Run: aws configure"; exit 1; }

( cd backend && npm test && sam build && sam deploy --stack-name "$STACK" --region "$REGION" --parameter-overrides "AllowedOrigin=$ORIGIN" --no-fail-on-empty-changeset )

API_URL="$(aws cloudformation describe-stacks --stack-name "$STACK" --region "$REGION" \
  --query "Stacks[0].Outputs[?OutputKey=='ApiUrl'].OutputValue" --output text)"
echo "API URL: $API_URL"

echo "VITE_API_BASE_URL=$API_URL" > frontend/.env
npm --prefix frontend install
npm --prefix frontend run build

echo
echo "Backend deployed. Frontend built into frontend/dist against $API_URL"
echo "Verify the live API:   API_URL=$API_URL npm run smoke"
echo "Host the frontend:     see docs/AWS_DEPLOYMENT.md, step 5 (Amplify Hosting manual deploy)"
