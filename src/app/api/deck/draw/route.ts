import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { getCachedCatalog } from "@/lib/catalog";
import { drawNextProblem } from "@/lib/deck";
import {
  attachDemoStateCookie,
  buildDemoDeckState,
  pickDemoProblem,
  readDemoState,
} from "@/lib/demo";

const bodySchema = z
  .object({
    bonus: z.boolean().optional(),
    difficulty: z.enum(["Easy", "Medium", "Hard"]).optional(),
    patternSlug: z.string().trim().min(1).max(60).optional(),
  })
  .optional();

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;

    const raw = await req.json().catch(() => undefined);
    const parsed = bodySchema.safeParse(raw);
    const forceBonus = parsed.success ? Boolean(parsed.data?.bonus) : false;
    const difficulty = parsed.success ? parsed.data?.difficulty : undefined;
    const patternSlug = parsed.success ? parsed.data?.patternSlug : undefined;

    if (auth.user.isDemo) {
      const catalog = await getCachedCatalog();
      const demo = await readDemoState(catalog);
      const { problem, notice } = pickDemoProblem(catalog, demo, {
        difficulty,
        patternSlug,
      });
      if (problem) {
        demo.activeId = problem.leetcodeId;
        demo.activeFocused = Boolean(patternSlug);
      }
      const res = NextResponse.json({
        ...buildDemoDeckState(catalog, demo),
        notice,
      });
      attachDemoStateCookie(res, demo);
      return res;
    }

    const state = await drawNextProblem(
      auth.user.id,
      forceBonus,
      difficulty,
      patternSlug
    );
    return NextResponse.json(state);
  } catch (err) {
    console.error("POST /api/deck/draw failed:", err);
    const msg = err instanceof Error ? err.message : "Failed to draw next problem.";
    const status = msg === "Pattern not found." ? 404 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
