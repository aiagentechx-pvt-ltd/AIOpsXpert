#!/bin/bash
set -e

echo "Pulling latest code..."
git pull origin main

echo "Building images..."
docker compose build

echo "Starting containers..."
docker compose up -d --remove-orphans

echo "Running migrations..."
docker compose exec api npx ts-node -r tsconfig-paths/register ./node_modules/typeorm/cli.js migration:run -d libs/database/src/data-source.ts

echo "Deployment complete!"
