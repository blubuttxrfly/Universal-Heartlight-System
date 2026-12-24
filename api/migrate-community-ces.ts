import type { VercelRequest, VercelResponse } from "@vercel/node";
import { kv } from "@vercel/kv";

/**
 * One-time healing migration: update ALL community posts to use
 * Zariah's C.E.S. profile number 886233612.
 *
 * Preserves all timestamps, messages, photos, and image data.
 * Only the `code` field on each post is updated.
 *
 * Protected by ADMIN_TOKEN to prevent unauthorized runs.
 * Can be called multiple times safely (idempotent).
 */

const TARGET_CES = "886233612";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const adminToken = process.env.ADMIN_TOKEN;
  const headerToken = req.headers["x-admin-token"];
  const provided =
    Array.isArray(headerToken) && headerToken.length > 0
      ? headerToken[0]
      : typeof headerToken === "string"
      ? headerToken
      : null;

  if (!adminToken || provided !== adminToken) {
    res.status(403).json({ error: "Admin authorization required" });
    return;
  }

  try {
    // Fetch all community post IDs
    const ids = (await kv.zrange<string[]>("community:posts", 0, -1, { rev: true })) ?? [];

    if (ids.length === 0) {
      res.status(200).json({ success: true, migrated: 0, message: "No community posts found to migrate." });
      return;
    }

    let migrated = 0;
    let skipped = 0;

    for (const id of ids) {
      const data = await kv.hgetall<Record<string, string | number>>(`community:post:${id}`);
      if (!data) {
        skipped++;
        continue;
      }

      // Only update if the code differs from the target
      const currentCode = String(data.code ?? "");
      if (currentCode === TARGET_CES) {
        skipped++;
        continue;
      }

      // Preserve all fields, update only the code
      await kv.hset(`community:post:${id}`, {
        ...data,
        code: TARGET_CES,
      });
      migrated++;
    }

    res.status(200).json({
      success: true,
      migrated,
      skipped,
      total: ids.length,
      targetCes: TARGET_CES,
      message: `Migrated ${migrated} community posts to C.E.S. ${TARGET_CES}. ${skipped} posts already had this C.E.S. or were missing.`,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message ?? "Migration failed" });
  }
}
