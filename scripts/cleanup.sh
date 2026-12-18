#!/usr/bin/env bash
# Deletes every AWS resource created by the SAM stack. Usage: bash scripts/cleanup.sh
set -euo pipefail
STACK="${STACK_NAME:-palaguard}"
REGION="${AWS_REGION:-ap-south-1}"
cd "$(dirname "$0")/../backend"
sam delete --stack-name "$STACK" --region "$REGION" --no-prompts
echo "Stack deleted. Also delete, if you created them:"
echo "  - the Amplify Hosting app (Amplify console > App settings > General > Delete app)"
echo "  - CloudWatch log groups named /aws/lambda/${STACK}-* (CloudWatch console > Log groups)"
