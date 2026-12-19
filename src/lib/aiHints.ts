export type HintProvider = "groq" | "gemini" | "openai";

export interface HintRequest {
  leetcodeId: number;
  title: string;
  difficulty?: string | null;
  level: 1 | 2 | 3 | 4;
  previousHints?: string[];
}

export interface HintResponse {
  hint: string;
  label: string;
  provider: HintProvider;
  cached: boolean;
}

export const HINT_LEVEL_META: Record<1 | 2 | 3 | 4, { label: string; description: string }> = {
  1: {
    label: "Nudge",
    description: "Gentle clue without spoiling the pattern or data structure.",
  },
  2: {
    label: "Mental Model",
    description: "Key intuition or invariant to look for.",
  },
  3: {
    label: "Strategy & Pattern",
    description: "Exact pattern, algorithm steps, and time/space complexity.",
  },
  4: {
    label: "Pseudocode & Edge Cases",
    description: "Concise skeleton plus tricky edge cases to watch out for.",
  },
};

export function getConfiguredProvider(): HintProvider | null {
  if (process.env.GROQ_API_KEY?.trim()) return "groq";
  if (process.env.GEMINI_API_KEY?.trim()) return "gemini";
  if (process.env.OPENAI_API_KEY?.trim()) return "openai";
  return null;
}

// In-memory hint cache (survives across warm requests, zero repeated API cost)
const hintCache = new Map<string, { hint: string; provider: HintProvider; at: number }>();
const HINT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function buildPrompts(req: HintRequest): { system: string; user: string } {
  const levelRules: Record<1 | 2 | 3 | 4, string> = {
    1: [
      "Give Hint 1 (Gentle Nudge) only.",
      "Ask 1 guiding question or highlight 1 subtle observation about the problem.",
      "STRICT RULE: Do NOT name the pattern, algorithm, or specific data structure (e.g., do not say DP, dynamic programming, sliding window, two pointers, stack, heap, trie, BFS, DFS, binary search, greedy, union-find, hash map).",
      "Keep it short: 2-3 crisp sentences max. No code.",
    ].join(" "),
    2: [
      "Give Hint 2 (Mental Model / Intuition) only.",
      "Explain the core idea or invariant the solver should maintain as they process the input.",
      "Avoid writing code or naming the full textbook recipe if you can explain it conceptually.",
      "Keep it concise: 3-4 sentences max.",
    ].join(" "),
    3: [
      "Give Hint 3 (Strategy & Pattern) only.",
      "Reveal the exact pattern/data structure, concise step-by-step algorithm plan (bullet points), and target Time & Space complexity.",
      "Do NOT output full solution code yet.",
    ].join(" "),
    4: [
      "Give Hint 4 (Pseudocode & Edge Cases) only.",
      "Provide clean, short language-agnostic pseudocode (max ~20 lines) followed by 2-3 tricky edge cases or common bugs.",
      "Do NOT write a full multi-language tutorial — keep it tight and actionable.",
    ].join(" "),
  };

  const system = [
    "You are an expert LeetCode interview coach giving progressive hints.",
    "Never dump the full solution early. Follow the requested hint level strictly.",
    "Format cleanly in plain Markdown (short bullets or concise paragraphs).",
  ].join(" ");

  const prevBlock =
    req.previousHints && req.previousHints.length > 0
      ? `\nHints already shown to the user (do NOT repeat them; build on them):\n${req.previousHints
          .slice(0, 3)
          .map((h, i) => `- Hint ${i + 1}: ${h.slice(0, 500)}`)
          .join("\n")}\n`
      : "";

  const user = [
    `LeetCode Problem: #${req.leetcodeId} — ${req.title}`,
    req.difficulty ? `Difficulty: ${req.difficulty}` : "",
    prevBlock,
    `Task: ${levelRules[req.level]}`,
  ]
    .filter(Boolean)
    .join("\n");

  return { system, user };
}

async function callGroq(system: string, user: string): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY!.trim();
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.4,
      max_tokens: 550,
    }),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Groq API error (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("Empty hint returned by Groq.");
  return text;
}

async function callGemini(system: string, user: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY!.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 550,
      },
    }),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`Gemini API error (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) throw new Error("Empty hint returned by Gemini.");
  return text;
}

async function callOpenAI(system: string, user: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY!.trim();
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.4,
      max_tokens: 550,
    }),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`OpenAI API error (HTTP ${res.status}).`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("Empty hint returned by OpenAI.");
  return text;
}

export async function generateProgressiveHint(
  req: HintRequest
): Promise<HintResponse> {
  const provider = getConfiguredProvider();
  if (!provider) {
    throw new Error("NOT_CONFIGURED");
  }

  const cacheKey = `${provider}:${req.leetcodeId}:${req.title.toLowerCase().trim()}:L${req.level}`;
  const cached = hintCache.get(cacheKey);
  if (cached && Date.now() - cached.at < HINT_CACHE_TTL_MS) {
    return {
      hint: cached.hint,
      label: HINT_LEVEL_META[req.level].label,
      provider: cached.provider,
      cached: true,
    };
  }

  const { system, user } = buildPrompts(req);
  let hint: string;
  if (provider === "groq") hint = await callGroq(system, user);
  else if (provider === "gemini") hint = await callGemini(system, user);
  else hint = await callOpenAI(system, user);

  hintCache.set(cacheKey, { hint, provider, at: Date.now() });

  return {
    hint,
    label: HINT_LEVEL_META[req.level].label,
    provider,
    cached: false,
  };
}
