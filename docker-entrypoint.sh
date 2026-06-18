#!/bin/sh
set -e

echo "[entrypoint] Applying database migrations..."
npx prisma migrate deploy

if [ "$RUN_SEED" = "true" ]; then
  echo "[entrypoint] RUN_SEED=true -> seeding database..."
  npm run seed || echo "[entrypoint] Seed step failed or data already present; continuing."
fi

echo "[entrypoint] Starting API on port ${PORT:-4000}..."
exec node dist/index.js
