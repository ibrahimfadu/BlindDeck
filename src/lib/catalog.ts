import { prisma } from "./prisma";
import { NEETCODE_150, PATTERNS, type ProblemSeed } from "../../prisma/neetcode150";
import {
  BLIND_75_IDS,
  EXTRA_PROBLEMS,
  GRIND_75_IDS,
  SHEET_SEEDS,
  STRIVER_SDE_IDS,
} from "../../prisma/sheets";

let seededPromise: Promise<void> | null = null;

function buildAllProblems(): ProblemSeed[] {
  const byId = new Map<number, ProblemSeed>();
  for (const p of NEETCODE_150) byId.set(p.leetcodeId, p);
  for (const p of EXTRA_PROBLEMS) {
    if (!byId.has(p.leetcodeId)) {
      byId.set(p.leetcodeId, p);
    }
  }
  return Array.from(byId.values());
}

/**
 * Idempotently seeds all 18 patterns, 4 curated sheets, problems, and join mappings.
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

  const sheetIdBySlug = new Map<string, number>();
  for (const s of SHEET_SEEDS) {
    const sheet = await prisma.sheet.upsert({
      where: { slug: s.slug },
      update: {
        name: s.name,
        description: s.description,
        sortOrder: s.sortOrder,
      },
      create: s,
    });
    sheetIdBySlug.set(s.slug, sheet.id);
  }

  const neetcodeIds = new Set(NEETCODE_150.map((p) => p.leetcodeId));
  const allProblems = buildAllProblems();
  const problemIdByLeetcodeId = new Map<number, number>();

  for (const prob of allProblems) {
    const patternId = patternIdBySlug.get(prob.patternSlug);
    if (!patternId) {
      throw new Error(`Missing pattern slug: ${prob.patternSlug}`);
    }

    const row = await prisma.problem.upsert({
      where: { leetcodeId: prob.leetcodeId },
      update: {
        title: prob.title,
        titleSlug: prob.titleSlug,
        difficulty: prob.difficulty,
        patternId,
        url: `https://leetcode.com/problems/${prob.titleSlug}/`,
        isNeetCode150: neetcodeIds.has(prob.leetcodeId),
      },
      create: {
        leetcodeId: prob.leetcodeId,
        title: prob.title,
        titleSlug: prob.titleSlug,
        difficulty: prob.difficulty,
        patternId,
        url: `https://leetcode.com/problems/${prob.titleSlug}/`,
        isNeetCode150: neetcodeIds.has(prob.leetcodeId),
      },
    });
    problemIdByLeetcodeId.set(prob.leetcodeId, row.id);
  }

  const mappings: Array<{ slug: string; ids: number[] }> = [
    { slug: "neetcode-150", ids: Array.from(neetcodeIds) },
    { slug: "striver-sde", ids: STRIVER_SDE_IDS },
    { slug: "blind-75", ids: BLIND_75_IDS },
    { slug: "grind-75", ids: GRIND_75_IDS },
  ];

  const joinRows: Array<{ problemId: number; sheetId: number }> = [];
  for (const m of mappings) {
    const sheetId = sheetIdBySlug.get(m.slug);
    if (!sheetId) continue;
    const seen = new Set<number>();
    for (const lcId of m.ids) {
      const problemId = problemIdByLeetcodeId.get(lcId);
      if (problemId && !seen.has(problemId)) {
        seen.add(problemId);
        joinRows.push({ problemId, sheetId });
      }
    }
  }

  if (joinRows.length > 0) {
    await prisma.problemSheet.createMany({
      data: joinRows,
      skipDuplicates: true,
    });
  }
}

export async function ensureCatalogSeeded(): Promise<void> {
  const expectedProblemCount = buildAllProblems().length;
  if (!seededPromise) {
    seededPromise = (async () => {
      const [patternCount, problemCount, sheetCount, linkCount] = await Promise.all([
        prisma.pattern.count(),
        prisma.problem.count(),
        prisma.sheet.count(),
        prisma.problemSheet.count(),
      ]);
      if (
        patternCount < PATTERNS.length ||
        problemCount < expectedProblemCount ||
        sheetCount < SHEET_SEEDS.length ||
        linkCount < NEETCODE_150.length
      ) {
        await seedCatalog();
      }
    })().catch((err) => {
      seededPromise = null;
      throw err;
    });
  }
  await seededPromise;
}
