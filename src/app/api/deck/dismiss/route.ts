import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getCachedCatalog } from "@/lib/catalog";
import { dismissFocusedActiveCard } from "@/lib/deck";
import {
  attachDemoStateCookie,
  buildDemoDeckState,
  readDemoState,
} from "@/lib/demo";

export async function POST() {
  try {
    const auth = await requireApiUser();
    if (auth.errorResponse) return auth.errorResponse;

    if (auth.user.isDemo) {
      const catalog = await getCachedCatalog();
      const demo = await readDemoState(catalog);
      if (demo.activeFocused) {
        demo.activeId = null;
        demo.activeFocused = false;
      }
      const res = NextResponse.json(buildDemoDeckState(catalog, demo));
      attachDemoStateCookie(res, demo);
      return res;
    }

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
