import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { parseJsonBody } from "@/lib/apiJson";

const patchSchema = z.object({
  status: z.enum(["unsolved", "solved", "prior_solved"]).optional(),
  notes: z.string().max(4000).optional(),
  timeSpentSec: z.number().int().min(0).max(86400).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    const userId = auth.user.id;

    const { id: rawId } = await context.params;
    const problemId = Number(rawId);
    if (!Number.isInteger(problemId) || problemId <= 0) {
      return NextResponse.json({ error: "Invalid problem ID." }, { status: 400 });
    }

    const body = await parseJsonBody(req);
    if (!body.ok) return body.response;
    const parsed = patchSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
    }

    const problem = await prisma.problem.findUnique({
      where: { id: problemId },
      include: { pattern: true },
    });
    if (!problem) {
      return NextResponse.json({ error: "Problem not found." }, { status: 404 });
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.notes !== undefined) data.notes = parsed.data.notes;
    if (parsed.data.timeSpentSec !== undefined) data.timeSpentSec = parsed.data.timeSpentSec;

    if (parsed.data.status !== undefined) {
      data.status = parsed.data.status;
      if (parsed.data.status === "unsolved") {
        data.solvedAt = null;
        data.solvedVia = null;
      } else if (parsed.data.status === "prior_solved") {
        data.solvedAt = null;
        data.solvedVia = "prior_import";
      } else if (parsed.data.status === "solved") {
        data.solvedAt = new Date();
        data.solvedVia = "manual";
      }
    }

    const updated = await prisma.userProblemProgress.upsert({
      where: { userId_problemId: { userId, problemId } },
      update: data,
      create: {
        userId,
        problemId,
        status: (parsed.data.status ?? "unsolved") as string,
        notes: parsed.data.notes,
        timeSpentSec: parsed.data.timeSpentSec ?? null,
        solvedAt: parsed.data.status === "solved" ? new Date() : null,
        solvedVia:
          parsed.data.status === "prior_solved"
            ? "prior_import"
            : parsed.data.status === "solved"
            ? "manual"
            : null,
      },
    });

    if (parsed.data.status === "prior_solved" || parsed.data.status === "solved") {
      await prisma.weeklyDeckSlot.updateMany({
        where: {
          problemId,
          status: "active",
          cycle: { userId },
        },
        data: {
          status: parsed.data.status === "prior_solved" ? "pending" : "completed",
          ...(parsed.data.status === "prior_solved"
            ? { problemId: null, assignedAt: null }
            : { completedAt: new Date() }),
        },
      });
    }

    return NextResponse.json({
      id: problem.id,
      leetcodeId: problem.leetcodeId,
      title: problem.title,
      status: updated.status,
      notes: updated.notes ?? "",
      timeSpentSec: updated.timeSpentSec,
      solvedAt: updated.solvedAt?.toISOString() ?? null,
      solvedVia: updated.solvedVia,
      patternName: problem.pattern.name,
    });
  } catch (err) {
    console.error("PATCH /api/problems/[id] failed:", err);
    return NextResponse.json(
      { error: "Failed to update problem." },
      { status: 500 }
    );
  }
}
