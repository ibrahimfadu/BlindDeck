import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { getCachedCatalog } from "@/lib/catalog";
import { skipActiveProblem } from "@/lib/deck";
import {
  attachDemoStateCookie,
  buildDemoDeckState,
  pickDemoProblem,
  readDemoState,
} from "@/lib/demo";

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

    if (auth.user.isDemo) {
      const catalog = await getCachedCatalog();
      const demo = await readDemoState(catalog);
      const current = demo.activeId
        ? catalog.problems.find((p) => p.leetcodeId === demo.activeId)
        : undefined;
      const { problem, notice } = pickDemoProblem(catalog, demo, {
        difficulty,
        patternSlug: demo.activeFocused ? current?.patternSlug : undefined,
        excludeId: demo.activeId ?? undefined,
      });
      if (problem) {
        demo.activeId = problem.leetcodeId;
      }
      const res = NextResponse.json({
        ...buildDemoDeckState(catalog, demo),
        notice,
      });
      attachDemoStateCookie(res, demo);
      return res;
    }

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
