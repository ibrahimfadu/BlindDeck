#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
MODE="${1:-dev}"

echo "=========================================="
echo "  BlindDeck — Local Setup & Launcher"
echo "=========================================="
echo ""

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Error: Node.js 18+ (with npm) is required."
  echo "Install from https://nodejs.org/ and run this script again."
  exit 1
fi

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 18 ]; then
  echo "Error: Node.js 18+ is required (found $(node -v))."
  exit 1
fi

echo "✓ Node.js $(node -v) detected"

if [ ! -f ".env" ]; then
  cp .env.example .env
  echo ""
  echo "Created .env from .env.example."
  echo "Please paste your free PostgreSQL DATABASE_URL (from https://neon.tech or https://supabase.com)"
  echo "and a random SESSION_SECRET into .env, then run ./start.sh again."
  exit 1
fi

# Check that DATABASE_URL isn't still the placeholder or old sqlite file URL
if grep -q "USER:PASSWORD@HOST" .env || grep -q 'file:./dev.db' .env; then
  echo ""
  echo "Please update DATABASE_URL in .env to a real PostgreSQL connection string"
  echo "(free tier from https://neon.tech or https://supabase.com), then re-run ./start.sh."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo ""
  echo "Installing dependencies (first run only)..."
  npm install
else
  echo "✓ Dependencies already installed"
fi

echo ""
echo "Syncing PostgreSQL schema..."
npx prisma db push --skip-generate
npx prisma generate >/dev/null

echo "Seeding shared NeetCode 150 catalog (idempotent)..."
npx tsx prisma/seed.ts

echo ""
if [ "$MODE" = "--prod" ]; then
  echo "Building production bundle..."
  npm run build
  echo ""
  echo "🚀 BlindDeck is running at http://localhost:3000"
  exec npm run start
else
  echo "🚀 Starting BlindDeck at http://localhost:3000"
  echo "   (Tip: run './start.sh --prod' for a production build.)"
  exec npm run dev
fi
