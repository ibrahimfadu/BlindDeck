import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { getCachedCatalog } from "@/lib/catalog";
import { checkRateLimit } from "@/lib/rateLimit";
import {
  generateProgressiveHint,
  getConfiguredProvider,
  HINT_LEVEL_META,
} from "@/lib/aiHints";
import { parseJsonBody } from "@/lib/apiJson";

export const dynamic = "force-dynamic";

const hintSchema = z.object({
  leetcodeId: z.number().int().min(1).max(10000),
  title: z.string().trim().max(140).optional(),
  level: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  previousHints: z.array(z.string().max(1200)).max(3).optional(),
});

export async function GET() {
  const auth = await requireApiUser();
  if (auth.errorResponse) return auth.errorResponse;

  const catalog = await getCachedCatalog();
  const provider = getConfiguredProvider();

  return NextResponse.json({
    configured: Boolean(provider),
    provider,
    levels: HINT_LEVEL_META,
    // Strictly omits patternName so searching here never spoils unsolved problems
    problems: catalog.problems.map((p) => ({
      leetcodeId: p.leetcodeId,
      title: p.title,
      url: p.url,
    })),
  });
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;

    if (auth.user.isDemo) {
      return NextResponse.json(
        {
          error:
            "AI Progressive Hints require a free account — create one in 5 seconds to unlock step-by-step hints!",
        },
        { status: 403 }
      );
    }

    const rl = checkRateLimit(`hints:${auth.user.id}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit reached. Please wait ${rl.retryAfterSec}s.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    if (!getConfiguredProvider()) {
      return NextResponse.json(
        {
          notConfigured: true,
          error:
            "AI Hints aren't configured yet. Add a free GROQ_API_KEY (or GEMINI_API_KEY) in Vercel Environment Variables and redeploy.",
        },
        { status: 503 }
      );
    }

    const body = await parseJsonBody(req);
    if (!body.ok) return body.response;
    const parsed = hintSchema.safeParse(body.data);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid LeetCode problem number (1–10000)." },
        { status: 400 }
      );
    }

    const catalog = await getCachedCatalog();
    const match = catalog.problems.find(
      (p) => p.leetcodeId === parsed.data.leetcodeId
    );

    const title = match?.title ?? parsed.data.title?.trim();
    if (!title) {
      return NextResponse.json(
        {
          error:
            "That problem number isn't in the built-in sheets — please include the problem title too.",
        },
        { status: 400 }
      );
    }

    const result = await generateProgressiveHint({
      leetcodeId: parsed.data.leetcodeId,
      title,
      difficulty: match?.difficulty ?? null,
      level: parsed.data.level,
      previousHints: parsed.data.previousHints,
    });

    return NextResponse.json({
      leetcodeId: parsed.data.leetcodeId,
      title,
      level: parsed.data.level,
      ...result,
    });
  } catch (err) {
    console.error("POST /api/hints failed:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not generate hint right now.",
      },
      { status: 500 }
    );
  }
}
