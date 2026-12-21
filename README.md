# 🚀 BlindDeck — Practice DSA Without Knowing the Pattern

**Don't just practice recognizing patterns. Practice discovering them.**

BlindDeck is a mobile-friendly, multi-user LeetCode practice platform designed to make DSA preparation feel more like a real coding interview.

When practicing with structured DSA sheets like Striver A2Z or NeetCode 150, you usually know which pattern a problem belongs to before attempting it.

But in an actual coding interview or Online Assessment, nobody tells you which pattern to use.

**BlindDeck solves this by giving you a hidden, pattern-balanced weekly deck of problems without revealing the underlying pattern or difficulty.**

Instead of completely random problem selection, BlindDeck distributes practice across all 18 core NeetCode patterns, helping you develop the ability to recognize and apply the right approach independently.

🌐 **Live Demo:** https://blinddeck.vercel.app/

---

## ✨ Features

### 🕶️ 1. Blind Practice Mode
Practice identifying patterns without spoilers.

- Problem patterns remain hidden until you solve them.
- Difficulty can also remain hidden.
- The weekly pattern distribution stays masked until the week ends.
- Manually peek at or re-mask the weekly pattern matrix.

### 🎯 2. Pattern-Balanced Weekly Deck
Not completely random. Not topic-wise practice.

- Covers all 18 core NeetCode patterns.
- Configurable weekly deck size from 6 to 36 problems.
- Default: 18 problems per week.
- Shuffles problem selection while maintaining pattern balance.
- Draw additional balanced bonus cards when you finish early.

### 🔄 3. No Repeated Problems
Your practice history matters.

- Solved problems are automatically excluded from future selections.
- Previously completed problems can be bulk-imported.
- Track your progress without repeatedly receiving questions you've already solved.

### ⚙️ 4. Flexible Difficulty Selection
Control the difficulty of your practice without revealing the problem's pattern.

**Quick selection:**
- Any
- Easy
- Medium
- Hard

**Weighted difficulty profiles:**
- Balanced
- Easy Focus
- Medium Focus
- Skip Hards

**Strict difficulty modes:**
- Easy Only
- Medium Only
- Hard Only

Choose your preferred difficulty when drawing or swapping a problem.

### 🔗 5. LeetCode Integration
Connect your public LeetCode profile using just your username.

- No LeetCode cookies or private credentials required.
- Sync accepted submissions.
- Track solved counts and recent accepted submissions.
- Check whether your current problem has been accepted.

### 📊 6. Weekly Progress Tracking
Keep track of your DSA preparation.

- Monitor weekly solved problems.
- Track your practice history.
- Review your pattern coverage.
- Maintain your own progress independently.

### 👥 7. Multi-User Accounts
One deployment, multiple independent users.

- Create an account using a username and password.
- Every user gets a separate private deck.
- Individual progress, notes, history, and LeetCode settings.
- Share one hosted URL with friends without sharing personal data.

Authentication is built in using Node.js cryptography, scrypt password hashing, HMAC-SHA256 signed sessions, and HttpOnly cookies.

### 📱 8. Mobile & PWA Support
Designed to work across desktop and mobile devices.

Install BlindDeck on your phone for an app-like experience:

- **iPhone:** Open in Safari → Share → Add to Home Screen.
- **Android:** Open in Chrome → Menu → Install app / Add to Home Screen.

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| Next.js 15 | Full-stack framework (App Router) |
| TypeScript | Type safety |
| Tailwind CSS | Responsive styling |
| Prisma 6 | Database ORM |
| PostgreSQL | Persistent data storage |
| Neon / Supabase | PostgreSQL hosting |
| Node.js Crypto | Password hashing and session security |
| Zod | Input validation |
| Lucide | Icons |
| Vercel | Application deployment |

---

## 🚀 Deployment

BlindDeck is designed to be deployed using free-tier infrastructure.

**Deployment architecture:**

`Next.js Application` → `Vercel` → `Neon PostgreSQL`

### 1. Create a PostgreSQL database

1. Visit https://neon.tech.
2. Create a free PostgreSQL project.
3. Copy your database connection string.

### 2. Push the project to GitHub

```bash
git init
git add .
git commit -m "Initial BlindDeck release"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### 3. Deploy using Vercel

1. Visit https://vercel.com.
2. Select **Add New Project**.
3. Import your GitHub repository.
4. Configure the following environment variables:

```env
DATABASE_URL="postgresql://your-database-connection-string"
SESSION_SECRET="your-random-secret"
```

Generate a secure session secret using:

```bash
openssl rand -hex 32
```

5. Deploy the application.

### 4. Automatic database setup

On a fresh database, the setup script initializes the PostgreSQL schema and seeds the catalog.

- Creates the required database tables using Prisma.
- Seeds all 18 DSA patterns.
- Seeds the 150 NeetCode problems.
- Uses an idempotent setup process to avoid resetting existing user progress during redeployment.

Setup is handled through:

```bash
node scripts/db-setup.mjs
```

**Note:** Ensure the deployment build or setup process runs this script with the configured `DATABASE_URL`.

---

## 💻 Run Locally

### Prerequisites

- Node.js
- npm
- PostgreSQL database (Neon or Supabase works)

### Installation

1. Clone the repository.

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd blinddeck
```

2. Configure environment variables.

Copy `.env.example` to `.env` and configure:

```env
DATABASE_URL="your-postgresql-connection-string"
SESSION_SECRET="your-random-secret"
```

3. Start the application.

**Windows:**

```bash
start.bat
```

**Linux / macOS:**

```bash
chmod +x start.sh
./start.sh
```

For production mode:

```bash
./start.sh --prod
```

---

## 🎮 Getting Started

Once BlindDeck is running:

**Step 1 — Create an account**

Visit `/login` and create your account.

**Step 2 — Connect LeetCode**

Navigate to Settings, enter your public LeetCode username or profile URL, and select **Save & Test Sync**.

**Step 3 — Import your previous progress**

Already solved some NeetCode problems?

Navigate to:

`Pool → Bulk Import Prior`

Paste problem numbers or LeetCode URLs to exclude previously completed problems from your deck.

Example:

```text
1, 20, 217, 242
```

**Step 4 — Start practicing**

Go to Practice, choose your preferred difficulty, and click **Draw Next Problem**.

Solve it on LeetCode, then return to BlindDeck and select:

- Check LeetCode AC
- Mark Solved

Your pattern will be revealed after solving!

---

## 🎯 Why BlindDeck?

Traditional DSA sheets are excellent for learning individual patterns.

But recognizing a pattern when you already know the topic is different from identifying it when you're given an unfamiliar problem.

BlindDeck is built around that difference.

**The goal is not simply to solve more LeetCode problems. It's to become better at figuring out how to solve problems independently.**

---

## 🤝 Feedback & Contributions

BlindDeck started as a personal project to improve my own coding interview preparation.

If you're preparing for coding interviews, give it a try!

🌐 **https://blinddeck.vercel.app/**

Feedback, suggestions, and contributions are welcome.
