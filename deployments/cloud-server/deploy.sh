#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
echo "[Cloud Deploy] Building frontend in $APP_DIR/frontend..."
cd "$APP_DIR/frontend"
npm ci
npm run build

echo "[Cloud Deploy] Starting Notepad Cloud Server via node (or PM2 if available)..."
cd "$APP_DIR"
export NODE_ENV=production
export DEPLOYMENT_MODE=cloud-server
export PORT="${PORT:-3000}"

if command -v pm2 >/dev/null 2>&1; then
  pm2 start deployments/cloud-server/ecosystem.config.cjs
  pm2 save
else
  exec node backend/server.js
fi
