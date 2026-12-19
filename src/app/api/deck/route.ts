import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getMaskedDeckState } from "@/lib/deck";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;

    const state = await getMaskedDeckState(auth.user.id);
    return NextResponse.json(state);
  } catch (err) {
    console.error("GET /api/deck failed:", err);
    return NextResponse.json(
      { error: "Failed to load deck state." },
      { status: 500 }
    );
  }
}
