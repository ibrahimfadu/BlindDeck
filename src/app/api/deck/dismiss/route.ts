import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { dismissFocusedActiveCard } from "@/lib/deck";

export async function POST() {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;

    const state = await dismissFocusedActiveCard(auth.user.id);
    return NextResponse.json(state);
  } catch (err) {
    console.error("POST /api/deck/dismiss failed:", err);
    return NextResponse.json(
      { error: "Failed to dismiss active card." },
      { status: 500 }
    );
  }
}
