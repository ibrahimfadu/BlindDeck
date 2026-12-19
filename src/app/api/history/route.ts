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
    const search = (searchParams.get("q") ?? "").trim().toLowerCase();
    const patternSlug = searchParams.get("pattern") ?? "";
    const difficulty = searchParams.get("difficulty") ?? "";
    const statusFilter = searchParams.get("status") ?? "all_solved";

    const statusList =
      statusFilter === "solved"
        ? ["solved"]
        : statusFilter === "prior_solved"
        ? ["prior_solved"]
        : ["solved", "prior_solved"];

    const [catalog, progressRows] = await Promise.all([
      getCachedCatalog(),
      prisma.userProblemProgress.findMany({
        where: {
          userId: auth.user.id,
          status: { in: statusList },
        },
        orderBy: [{ solvedAt: "desc" }, { updatedAt: "desc" }],
      }),
    ]);

    const items = progressRows
      .map((r) => {
        const prob = catalog.problemById.get(r.problemId);
        if (!prob) return null;
        if (difficulty && prob.difficulty !== difficulty) return null;
        if (patternSlug && prob.patternSlug !== patternSlug) return null;
        if (search) {
          const hit =
            prob.title.toLowerCase().includes(search) ||
            String(prob.leetcodeId).includes(search) ||
            prob.patternName.toLowerCase().includes(search);
          if (!hit) return null;
        }
        return {
          id: prob.id,
          leetcodeId: prob.leetcodeId,
          title: prob.title,
          titleSlug: prob.titleSlug,
          url: prob.url,
          difficulty: prob.difficulty,
          patternName: prob.patternName,
          patternSlug: prob.patternSlug,
          status: r.status,
          solvedAt: r.solvedAt?.toISOString() ?? null,
          solvedVia: r.solvedVia,
          notes: r.notes ?? "",
          timeSpentSec: r.timeSpentSec,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    return NextResponse.json({
      items,
      patterns: catalog.patterns.map((p) => ({ slug: p.slug, name: p.name })),
    });
  } catch (err) {
    console.error("GET /api/history failed:", err);
    return NextResponse.json(
      { error: "Failed to load history." },
      { status: 500 }
    );
  }
}
