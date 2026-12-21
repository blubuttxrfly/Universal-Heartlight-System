import type { VercelRequest, VercelResponse } from "@vercel/node";
import { kv } from "@vercel/kv";

const SHARED_AUTH_ORIGIN = process.env.SHARED_AUTH_ORIGIN || "https://auth.heartlightia.com";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  try {
    // Clear local session
    const cookies = req.headers.cookie || "";
    const sessionMatch = cookies.match(/(?:^|;\s*)aut_session=([^;]+)/);
    const sessionToken = sessionMatch ? decodeURIComponent(sessionMatch[1]) : null;
    if (sessionToken) {
      await kv.del(`ces:session:${sessionToken}`);
    }

    const clearLocalCookie = [
      `aut_session=`,
      `Path=/`,
      `HttpOnly`,
      `Secure`,
      `SameSite=Lax`,
      `Max-Age=0`,
      `Expires=Thu, 01 Jan 1970 00:00:00 GMT`,
    ].join("; ");

    // Clear shared Heartlightia cookie — must match SameSite=None used when setting it
    const clearSharedCookie = `atl_session_v2=; Domain=.heartlightia.com; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;

    // Also invalidate the session on the auth service so it cannot be restored
    // This is a best-effort call — if it fails, the cookie is still cleared
    const sharedSessionMatch = cookies.match(/(?:^|;\s*)atl_session_v2=([^;]+)/);
    const sharedToken = sharedSessionMatch ? decodeURIComponent(sharedSessionMatch[1]) : null;
    if (sharedToken) {
      try {
        await fetch(`${SHARED_AUTH_ORIGIN}/api/session`, {
          method: "DELETE",
          headers: { Cookie: `atl_session_v2=${sharedToken}` },
        });
      } catch {
        // Best-effort — cookie is cleared client-side regardless
      }
    }

    res.setHeader("Set-Cookie", [clearLocalCookie, clearSharedCookie]);
    res.status(200).json({ signedOut: true });
  } catch (err: any) {
    console.error("sign-out error:", err);
    res.status(500).json({ error: err?.message ?? "Sign-out failed" });
  }
}
