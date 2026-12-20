import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getMaskedDeckState } from "@/lib/deck";
import { getDemoDeckState } from "@/lib/demo";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;

    const state = auth.user.isDemo
      ? await getDemoDeckState()
      : await getMaskedDeckState(auth.user.id);
    return NextResponse.json(state);
  } catch (err) {
    console.error("GET /api/deck failed:", err);
    return NextResponse.json(
      { error: "Failed to load deck state." },
      { status: 500 }
    );
  }
}
