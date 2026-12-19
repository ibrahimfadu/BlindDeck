import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { getCachedCatalog } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const revealPatterns = searchParams.get("revealPatterns") === "true";
    const search = (searchParams.get("q") ?? "").trim().toLowerCase();
    const statusFilter = searchParams.get("status") ?? "all";
    const difficultyFilter = searchParams.get("difficulty") ?? "all";
    const sheetFilter = searchParams.get("sheet") ?? "all";
    const patternFilter = searchParams.get("pattern") ?? "all";

    // Only 1 Postgres query for user progress — catalog is cached in memory!
    const [catalog, progressRows] = await Promise.all([
      getCachedCatalog(),
      prisma.userProblemProgress.findMany({
        where: { userId: auth.user.id },
      }),
    ]);

    const progMap = new Map(progressRows.map((p) => [p.problemId, p]));

    const enriched = catalog.problems.map((p) => {
      const prog = progMap.get(p.id);
      return {
        ...p,
        status: prog?.status ?? "unsolved",
        solvedAt: prog?.solvedAt ?? null,
        solvedVia: prog?.solvedVia ?? null,
      };
    });

    const sheetCounts = catalog.sheets.map((s) => {
      const inSheet = enriched.filter((p) => p.sheetSlugs.includes(s.slug));
      const done = inSheet.filter(
        (p) => p.status === "solved" || p.status === "prior_solved"
      ).length;
      return {
        slug: s.slug,
        name: s.name,
        total: inSheet.length,
        done,
      };
    });

    const filtered = enriched.filter((p) => {
      if (sheetFilter !== "all" && !p.sheetSlugs.includes(sheetFilter)) return false;
      if (patternFilter !== "all" && revealPatterns && p.patternSlug !== patternFilter)
        return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (difficultyFilter !== "all" && p.difficulty !== difficultyFilter) return false;
      if (search) {
        const hitTitle = p.title.toLowerCase().includes(search);
        const hitId = String(p.leetcodeId).includes(search);
        const hitPattern = revealPatterns && p.patternName.toLowerCase().includes(search);
        if (!hitTitle && !hitId && !hitPattern) return false;
      }
      return true;
    });

    const items = filtered.map((p) => {
      const isSolved = p.status === "solved" || p.status === "prior_solved";
      const showPattern = revealPatterns || isSolved;
      return {
        id: p.id,
        leetcodeId: p.leetcodeId,
        title: p.title,
        titleSlug: p.titleSlug,
        url: p.url,
        difficulty: p.difficulty,
        status: p.status,
        sheetSlugs: p.sheetSlugs,
        solvedAt: p.solvedAt?.toISOString() ?? null,
        solvedVia: p.solvedVia,
        patternName: showPattern ? p.patternName : null,
        patternSlug: showPattern ? p.patternSlug : null,
        patternMasked: !showPattern,
      };
    });

    const scopedForCounts =
      sheetFilter === "all"
        ? enriched
        : enriched.filter((p) => p.sheetSlugs.includes(sheetFilter));

    const counts = {
      total: scopedForCounts.length,
      unsolved: scopedForCounts.filter((p) => p.status === "unsolved").length,
      solved: scopedForCounts.filter((p) => p.status === "solved").length,
      priorSolved: scopedForCounts.filter((p) => p.status === "prior_solved").length,
    };

    return NextResponse.json({
      items,
      counts,
      sheets: sheetCounts,
      patterns: revealPatterns
        ? catalog.patterns.map((p) => ({ slug: p.slug, name: p.name }))
        : [],
    });
  } catch (err) {
    console.error("GET /api/problems failed:", err);
    return NextResponse.json(
      { error: "Failed to load problem pool." },
      { status: 500 }
    );
  }
}
