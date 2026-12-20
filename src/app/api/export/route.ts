import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    if (auth.user.isDemo) {
      return NextResponse.json(
        { error: "Create a free account to export your progress." },
        { status: 403 }
      );
    }
    const userId = auth.user.id;

    const [settings, progressRows, cycles] = await Promise.all([
      prisma.userSettings.findUnique({ where: { userId } }),
      prisma.userProblemProgress.findMany({
        where: { userId },
        include: {
          problem: {
            include: { pattern: { select: { slug: true, name: true } } },
          },
        },
        orderBy: { problem: { leetcodeId: "asc" } },
      }),
      prisma.weeklyCycle.findMany({
        where: { userId },
        include: { slots: { orderBy: { slotIndex: "asc" } } },
        orderBy: { weekStart: "desc" },
      }),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      username: auth.user.username,
      settings,
      progress: progressRows.map((r) => ({
        leetcodeId: r.problem.leetcodeId,
        title: r.problem.title,
        titleSlug: r.problem.titleSlug,
        difficulty: r.problem.difficulty,
        pattern: r.problem.pattern.name,
        status: r.status,
        solvedAt: r.solvedAt,
        solvedVia: r.solvedVia,
        notes: r.notes,
        timeSpentSec: r.timeSpentSec,
      })),
      weeklyCycles: cycles,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="blind-deck-${auth.user.username}.json"`,
      },
    });
  } catch (err) {
    console.error("GET /api/export failed:", err);
    return NextResponse.json({ error: "Failed to export data." }, { status: 500 });
  }
}
