# BlindDeck — Pattern-Balanced LeetCode Practice

A mobile-friendly, multi-user web app that tracks your **NeetCode 150** progress and deals problems in a **hidden, pattern-balanced weekly deck** — so you cover all 18 core patterns every week **without knowing which pattern is coming next**, with **no repeated problems** and **no rigid daily quota**.

Built to deploy **100% free** on **Vercel + Neon (or Supabase) PostgreSQL**, with **built-in accounts** so you and your friends can all share one hosted link with completely separate private decks, LeetCode sync, and history.

---

## Features

- **Multi-user accounts (zero extra services):** Sign up with just a username + password (scrypt-hashed + signed `HttpOnly` session cookies). Every user gets their own isolated deck, progress, notes, and LeetCode username on the same URL.
- **Flexible Weekly Deck (no daily pressure):** Each week generates a shuffled deck covering all 18 NeetCode patterns (configurable `6`–`36` / week, default `18`). Solve 0 on busy days, 5 on free days, and draw balanced **bonus cards** whenever you finish early.
- **Blind Mode (zero spoilers):**
  - Pending and active cards hide pattern completely (never sent in API responses until solved).
  - Difficulty can also be hidden until solved.
  - The **Weekly** 18-pattern matrix stays masked until the week ends (with a manual peek/re-mask toggle).
- **Choose by Difficulty (while keeping patterns hidden):**
  - Pick **Any**, **Easy**, **Medium**, or **Hard** right before drawing or swapping a card on **Practice**.
  - Choose weighted mixes (**Balanced**, **Easy Focus**, **Medium Focus**, **Skip Hards**) or strict modes (**Easy Only**, **Medium Only**, **Hard Only**) in **Settings**.
- **Public LeetCode Sync (no cookies):** Connects using just your public LeetCode username to track solved counts and recent accepted submissions.
- **Mobile PWA Ready:** Install it to your iPhone/Android Home Screen from Safari/Chrome for an app-like experience.
- **Auto-seeded Catalog:** The 18 patterns and 150 NeetCode problems seed automatically on the first request against a fresh Postgres database.

---

## Deploy Free in ~3 Minutes (Vercel + Neon Postgres)

### 1. Create a Free PostgreSQL Database (Neon)
1. Go to **[neon.tech](https://neon.tech)** (free tier, no credit card needed) and create a project.
2. Copy your **Connection string** (`postgresql://...`).

### 2. Push This Project to GitHub
```bash
git init
git add .
git commit -m "Initial BlindDeck release"
git branch -M main
# Create a free repo on github.com, then:
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### 3. Deploy on Vercel (Free)
1. Go to **[vercel.com](https://vercel.com)** → **Add New Project** → import your GitHub repo.
2. Under **Environment Variables**, add:
   - `DATABASE_URL` = your Neon PostgreSQL connection string
   - `SESSION_SECRET` = any random string (at least 16 chars; e.g. run `openssl rand -hex 32`)
3. Click **Deploy**.

### 4. Done — Tables & Problems Auto-Setup!
Vercel automatically creates the PostgreSQL tables (`prisma db push`) and seeds all **18 patterns & 150 NeetCode problems** during deployment via `scripts/db-setup.mjs` (idempotent — safe on every redeploy, never wipes user progress).

*(If you ever want to run it manually from your laptop: `DATABASE_URL="postgresql://..." node scripts/db-setup.mjs`.)*

### 5. Use on Mobile & Share With Friends
- Open your Vercel URL on your phone:
  - **iPhone (Safari):** Share → **Add to Home Screen**
  - **Android (Chrome):** Menu (`⋮`) → **Add to Home Screen** / **Install app**
- Send the **same URL** to your friend — they tap **Create Account** and get their own completely private deck and LeetCode sync!

---

## First-Time Usage Inside the App

1. **Create Account** on `/login`.
2. Go to **Settings**, enter your public **LeetCode username** (or profile URL), and click **Save & Test Sync**.
3. If you've already solved some NeetCode 150 problems before, go to **Pool → Bulk import prior** and paste numbers like `1, 20, 217, 242` or LeetCode URLs so they never repeat.
4. On **Practice**, pick **Any / Easy / Medium / Hard**, hit **Draw Next Problem**, solve it on LeetCode, and click **Check LeetCode AC** (or **Mark Solved**) to reveal the pattern!

---

## Run Locally

1. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (e.g. your free Neon DB — this even keeps your laptop and hosted site in sync!) and `SESSION_SECRET`.
2. Run:
   - **Linux / macOS:** `./start.sh` *(or `./start.sh --prod`)*
   - **Windows:** `start.bat`

## Tech Stack

- **Next.js 15** (App Router, TypeScript)
- **Tailwind CSS**
- **Prisma 6** + **PostgreSQL** (Neon / Supabase / Vercel Postgres)
- **Custom zero-dep auth** (`crypto.scrypt` + HMAC-SHA256 `HttpOnly` cookies)
- **Zod** validation & **Lucide Icons**
