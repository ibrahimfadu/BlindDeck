import { NextResponse } from "next/server";
import { attachDemoSessionCookie } from "@/lib/auth";
import { getCachedCatalog } from "@/lib/catalog";
import { attachDemoStateCookie, createInitialDemoState } from "@/lib/demo";

export async function POST() {
  try {
    const catalog = await getCachedCatalog();
    const initialState = createInitialDemoState(catalog);
    const res = NextResponse.json({
      user: { id: "demo", username: "demo", isAdmin: false, isDemo: true },
    });
    attachDemoSessionCookie(res);
    attachDemoStateCookie(res, initialState);
    return res;
  } catch (err) {
    console.error("POST /api/auth/demo failed:", err);
    return NextResponse.json(
      { error: "Could not start demo mode. Please try again." },
      { status: 500 }
    );
  }
}
