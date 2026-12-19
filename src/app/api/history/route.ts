import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { ensureCatalogSeeded } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    await ensureCatalogSeeded();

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

    const [progressRows, patterns] = await Promise.all([
      prisma.userProblemProgress.findMany({
        where: {
          userId: auth.user.id,
          status: { in: statusList },
          problem: {
            ...(difficulty ? { difficulty } : {}),
            ...(patternSlug ? { pattern: { slug: patternSlug } } : {}),
          },
        },
        include: {
          problem: {
            include: { pattern: true },
          },
        },
        orderBy: [{ solvedAt: "desc" }, { updatedAt: "desc" }],
      }),
      prisma.pattern.findMany({
        orderBy: { sortOrder: "asc" },
        select: { slug: true, name: true },
      }),
    ]);

    const filtered = search
      ? progressRows.filter(
          (r) =>
            r.problem.title.toLowerCase().includes(search) ||
            String(r.problem.leetcodeId).includes(search) ||
            r.problem.pattern.name.toLowerCase().includes(search)
        )
      : progressRows;

    return NextResponse.json({
      items: filtered.map((r) => ({
        id: r.problem.id,
        leetcodeId: r.problem.leetcodeId,
        title: r.problem.title,
        titleSlug: r.problem.titleSlug,
        url: r.problem.url,
        difficulty: r.problem.difficulty,
        patternName: r.problem.pattern.name,
        patternSlug: r.problem.pattern.slug,
        status: r.status,
        solvedAt: r.solvedAt?.toISOString() ?? null,
        solvedVia: r.solvedVia,
        notes: r.notes ?? "",
        timeSpentSec: r.timeSpentSec,
      })),
      patterns,
    });
  } catch (err) {
    console.error("GET /api/history failed:", err);
    return NextResponse.json(
      { error: "Failed to load history." },
      { status: 500 }
    );
  }
}
