import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/auth";
import { parseJsonBody } from "@/lib/apiJson";

const schema = z.object({
  cycleId: z.number().int().positive(),
  reveal: z.boolean(),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;
    if (auth.user.isDemo) {
      return NextResponse.json(
        { error: "Create a free account to unlock full weekly pattern breakdowns." },
        { status: 403 }
      );
    }

    const body = await parseJsonBody(req);
    if (!body.ok) return body.response;
    const parsed = schema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const cycle = await prisma.weeklyCycle.findFirst({
      where: { id: parsed.data.cycleId, userId: auth.user.id },
    });
    if (!cycle) {
      return NextResponse.json({ error: "Week not found." }, { status: 404 });
    }

    const updated = await prisma.weeklyCycle.update({
      where: { id: cycle.id },
      data: {
        revealedAt: parsed.data.reveal ? new Date() : null,
      },
    });

    return NextResponse.json({
      id: updated.id,
      revealedAt: updated.revealedAt?.toISOString() ?? null,
    });
  } catch (err) {
    console.error("POST /api/weekly/reveal failed:", err);
    return NextResponse.json(
      { error: "Failed to toggle week reveal." },
      { status: 500 }
    );
  }
}
