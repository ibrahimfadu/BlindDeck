"use client";

/**
 * Safely parses a JSON response even if an upstream proxy returns HTML or empty text (e.g. 502/504).
 */
export async function readJsonSafe<T = Record<string, unknown>>(
  res: Response
): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/**
 * Redirects expired/revoked sessions cleanly back to /login.
 * Returns true if a redirect was triggered.
 */
export function redirectIfUnauthorized(res: Response): boolean {
  if (res.status === 401 && typeof window !== "undefined") {
    if (window.location.pathname !== "/login") {
      window.location.href = "/login";
    }
    return true;
  }
  return false;
}
