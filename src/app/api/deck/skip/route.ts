import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { skipActiveProblem } from "@/lib/deck";

const bodySchema = z
  .object({
    difficulty: z.enum(["Easy", "Medium", "Hard"]).optional(),
  })
  .optional();

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;

    const raw = await req.json().catch(() => undefined);
    const parsed = bodySchema.safeParse(raw);
    const difficulty = parsed.success ? parsed.data?.difficulty : undefined;

    const state = await skipActiveProblem(auth.user.id, difficulty);
    return NextResponse.json(state);
  } catch (err) {
    console.error("POST /api/deck/skip failed:", err);
    return NextResponse.json(
      { error: "Failed to skip active problem." },
      { status: 500 }
    );
  }
}
