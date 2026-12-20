import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { getCachedCatalog } from "@/lib/catalog";
import { completeProblem } from "@/lib/deck";
import { parseJsonBody } from "@/lib/apiJson";
import {
  attachDemoStateCookie,
  buildDemoDeckState,
  pickDemoProblem,
  readDemoState,
} from "@/lib/demo";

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

    if (auth.user.isDemo) {
      const catalog = await getCachedCatalog();
      const prob = catalog.problemById.get(parsed.data.problemId);
      if (!prob) {
        return NextResponse.json({ error: "Problem not found." }, { status: 404 });
      }
      const demo = await readDemoState(catalog);
      const asPrior = Boolean(parsed.data.asPrior);

      if (asPrior) {
        if (!demo.priorIds.includes(prob.leetcodeId)) demo.priorIds.push(prob.leetcodeId);
        const replacement = pickDemoProblem(catalog, demo, {
          excludeId: prob.leetcodeId,
        });
        demo.activeId = replacement.problem?.leetcodeId ?? null;
      } else {
        if (!demo.solvedIds.includes(prob.leetcodeId)) demo.solvedIds.push(prob.leetcodeId);
        if (!demo.doneSlots.includes(prob.patternId)) demo.doneSlots.push(prob.patternId);
        if (parsed.data.notes?.trim()) {
          demo.notes[String(prob.leetcodeId)] = parsed.data.notes.trim().slice(0, 120);
        }
        if (demo.activeId === prob.leetcodeId) {
          demo.activeId = null;
          demo.activeFocused = false;
        }
      }

      const res = NextResponse.json({
        deck: buildDemoDeckState(catalog, demo),
        revealed: {
          leetcodeId: prob.leetcodeId,
          title: prob.title,
          difficulty: prob.difficulty,
          patternName: prob.patternName,
          patternSlug: prob.patternSlug,
          asPrior,
        },
      });
      attachDemoStateCookie(res, demo);
      return res;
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
