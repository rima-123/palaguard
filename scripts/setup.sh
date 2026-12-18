#!/usr/bin/env bash
# One-time local setup. Usage: bash scripts/setup.sh
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'if (+process.versions.node.split(".")[0] < 22) { console.error("Node.js 22 or newer is required"); process.exit(1) }'
npm --prefix backend install
npm --prefix frontend install
[ -f frontend/.env ] || cp frontend/.env.example frontend/.env
echo "Done. Start local demo mode with: npm run dev"
