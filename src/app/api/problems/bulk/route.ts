import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { ensureCatalogSeeded } from "@/lib/catalog";
import { parseJsonBody } from "@/lib/apiJson";

const bulkSchema = z.object({
  input: z.string().min(1).max(20000),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    if (auth.user.isDemo) {
      return NextResponse.json(
        { error: "Bulk import requires a free account." },
        { status: 403 }
      );
    }
    await ensureCatalogSeeded();
    const userId = auth.user.id;

    const body = await parseJsonBody(req);
    if (!body.ok) return body.response;
    const parsed = bulkSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please paste LeetCode numbers, slugs, or URLs." },
        { status: 400 }
      );
    }

    const tokens = parsed.data.input
      .split(/[\s,;\n\r]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 500);

    const ids: number[] = [];
    const slugs: string[] = [];

    for (const token of tokens) {
      const urlMatch = token.match(/leetcode\.com\/problems\/([^/?#]+)/i);
      if (urlMatch && urlMatch[1]) {
        slugs.push(urlMatch[1].toLowerCase());
        continue;
      }
      const cleanNum = token.replace(/^#/, "");
      if (/^\d+$/.test(cleanNum)) ids.push(Number(cleanNum));
      else slugs.push(token.toLowerCase());
    }

    const matching = await prisma.problem.findMany({
      where: {
        OR: [
          ...(ids.length > 0 ? [{ leetcodeId: { in: ids } }] : []),
          ...(slugs.length > 0 ? [{ titleSlug: { in: slugs } }] : []),
        ],
      },
    });

    const existing =
      matching.length > 0
        ? await prisma.userProblemProgress.findMany({
            where: {
              userId,
              problemId: { in: matching.map((m) => m.id) },
            },
          })
        : [];
    const existingStatus = new Map(existing.map((e) => [e.problemId, e.status]));

    const toMark = matching.filter((p) => {
      const st = existingStatus.get(p.id) ?? "unsolved";
      return st === "unsolved";
    });

    if (toMark.length > 0) {
      const markIds = toMark.map((p) => p.id);
      await prisma.$transaction([
        ...toMark.map((p) =>
          prisma.userProblemProgress.upsert({
            where: { userId_problemId: { userId, problemId: p.id } },
            update: { status: "prior_solved", solvedVia: "prior_import" },
            create: {
              userId,
              problemId: p.id,
              status: "prior_solved",
              solvedVia: "prior_import",
            },
          })
        ),
        prisma.weeklyDeckSlot.updateMany({
          where: {
            problemId: { in: markIds },
            status: "active",
            cycle: { userId },
          },
          data: {
            status: "pending",
            problemId: null,
            assignedAt: null,
          },
        }),
      ]);
    }

    return NextResponse.json({
      matchedCount: matching.length,
      newlyMarkedCount: toMark.length,
      alreadySolvedCount: matching.length - toMark.length,
    });
  } catch (err) {
    console.error("POST /api/problems/bulk failed:", err);
    return NextResponse.json(
      { error: "Failed to bulk import problems." },
      { status: 500 }
    );
  }
}
