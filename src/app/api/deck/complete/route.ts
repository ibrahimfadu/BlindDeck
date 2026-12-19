import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { completeProblem } from "@/lib/deck";
import { parseJsonBody } from "@/lib/apiJson";

const completeSchema = z.object({
  problemId: z.number().int().positive(),
  asPrior: z.boolean().optional(),
  notes: z.string().max(4000).optional(),
  timeSpentSec: z.number().int().min(0).max(86400).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await parseJsonBody(req);
    if (!body.ok) return body.response;
    const parsed = completeSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await completeProblem(auth.user.id, parsed.data.problemId, {
      asPrior: parsed.data.asPrior,
      notes: parsed.data.notes,
      timeSpentSec: parsed.data.timeSpentSec,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("POST /api/deck/complete failed:", err);
    const msg = err instanceof Error ? err.message : "Failed to complete problem.";
    const status = msg === "Problem not found." ? 404 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
