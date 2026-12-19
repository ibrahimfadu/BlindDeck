import { NextRequest, NextResponse } from "next/server";

/**
 * Parses a JSON request body and returns a clean HTTP 400 on malformed JSON
 * instead of letting SyntaxError bubble up as HTTP 500.
 */
export async function parseJsonBody(
  req: NextRequest
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse }
> {
  try {
    const data = await req.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      ),
    };
  }
}
