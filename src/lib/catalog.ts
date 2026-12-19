import { prisma } from "./prisma";
import { NEETCODE_150, PATTERNS } from "../../prisma/neetcode150";

let seededPromise: Promise<void> | null = null;

/**
 * Idempotently seeds the shared 18 NeetCode patterns and 150 problems.
 * Safe to run on startup in serverless deployments (Vercel + Neon/Supabase).
 */
export async function seedCatalog(): Promise<void> {
  const patternIdBySlug = new Map<string, number>();

  for (const p of PATTERNS) {
    const pattern = await prisma.pattern.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        description: p.description,
        sortOrder: p.sortOrder,
      },
      create: p,
    });
    patternIdBySlug.set(p.slug, pattern.id);
  }

  for (const prob of NEETCODE_150) {
    const patternId = patternIdBySlug.get(prob.patternSlug);
    if (!patternId) {
      throw new Error(`Missing pattern slug: ${prob.patternSlug}`);
    }

    await prisma.problem.upsert({
      where: { leetcodeId: prob.leetcodeId },
      update: {
        title: prob.title,
        titleSlug: prob.titleSlug,
        difficulty: prob.difficulty,
        patternId,
        url: `https://leetcode.com/problems/${prob.titleSlug}/`,
      },
      create: {
        leetcodeId: prob.leetcodeId,
        title: prob.title,
        titleSlug: prob.titleSlug,
        difficulty: prob.difficulty,
        patternId,
        url: `https://leetcode.com/problems/${prob.titleSlug}/`,
        isNeetCode150: true,
      },
    });
  }
}

export async function ensureCatalogSeeded(): Promise<void> {
  if (!seededPromise) {
    seededPromise = (async () => {
      const [patternCount, problemCount] = await Promise.all([
        prisma.pattern.count(),
        prisma.problem.count(),
      ]);
      if (patternCount < PATTERNS.length || problemCount < NEETCODE_150.length) {
        await seedCatalog();
      }
    })().catch((err) => {
      seededPromise = null;
      throw err;
    });
  }
  await seededPromise;
}
