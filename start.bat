@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ==========================================
echo   BlindDeck -- Local Setup ^& Launcher
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Error: Node.js 18+ is required. Install from https://nodejs.org/
  pause
  exit /b 1
)

if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo Created .env from .env.example.
  echo Please paste your free PostgreSQL DATABASE_URL ^(from https://neon.tech or https://supabase.com^)
  echo and a random SESSION_SECRET into .env, then run start.bat again.
  pause
  exit /b 1
)

findstr /C:"USER:PASSWORD@HOST" ".env" >nul
if not errorlevel 1 (
  echo Please update DATABASE_URL in .env to a real PostgreSQL connection string first.
  pause
  exit /b 1
)

findstr /C:"file:./dev.db" ".env" >nul
if not errorlevel 1 (
  echo Please update DATABASE_URL in .env from SQLite to a PostgreSQL connection string.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies ^(first run only^)...
  call npm install
  if errorlevel 1 (
    echo Error: npm install failed.
    pause
    exit /b 1
  )
)

echo Syncing PostgreSQL schema...
call npx prisma db push --skip-generate
if errorlevel 1 (
  echo Error: prisma db push failed.
  pause
  exit /b 1
)

call npx prisma generate >nul

echo Seeding shared NeetCode 150 catalog ^(idempotent^)...
call npx tsx prisma/seed.ts

echo.
echo BlindDeck is starting at http://localhost:3000
if /i "%1"=="--prod" (
  call npm run build
  call npm run start
) else (
  call npm run dev
)
