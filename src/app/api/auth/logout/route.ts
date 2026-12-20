import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";
import { clearDemoStateCookie } from "@/lib/demo";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  clearDemoStateCookie(res);
  return res;
}
