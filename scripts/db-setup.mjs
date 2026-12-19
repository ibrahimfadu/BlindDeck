import { execSync } from "node:child_process";

const rawUrl = process.env.DATABASE_URL?.trim();

if (!rawUrl || !/^postgres(ql)?:\/\//i.test(rawUrl)) {
  console.log("[db-setup] No PostgreSQL DATABASE_URL detected — skipping auto db push/seed.");
  process.exit(0);
}

// Neon's pooled URL (`-pooler.`) can stall on schema DDL in Prisma; use the direct endpoint for db push.
let setupUrl = rawUrl;
try {
  const parsed = new URL(rawUrl);
  if (parsed.hostname.includes("-pooler.") && parsed.hostname.endsWith(".neon.tech")) {
    parsed.hostname = parsed.hostname.replace("-pooler.", ".");
  }
  // Keep sslmode=require; drop channel_binding if Prisma's Rust engine rejects it during CLI push.
  if (parsed.searchParams.has("channel_binding")) {
    parsed.searchParams.delete("channel_binding");
  }
  setupUrl = parsed.toString();
} catch {
  // Keep rawUrl as fallback if URL parsing fails
}

const env = { ...process.env, DATABASE_URL: setupUrl };

console.log("[db-setup] Syncing PostgreSQL tables (prisma db push)...");
execSync("npx prisma db push --skip-generate", { stdio: "inherit", env });

console.log("[db-setup] Seeding shared NeetCode 150 catalog (idempotent)...");
execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });

console.log("[db-setup] Database setup complete.");
