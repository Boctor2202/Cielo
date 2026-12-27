import { IMPORT_FILE_TYPES, IMPORT_STEPS, importErrorCode } from "@cielo/core";
import { adminDb, userFrom } from "@/lib/server/admin";
import { overLimit } from "@/lib/server/usage";

export const dynamic = "force-dynamic";

const PLATFORMS = ["ios", "android", "web"];

/**
 * POST /api/import-step { step, type?, error?, platform } — how far a signed-in pilot's import went (migration 0049).
 * Only these four values are read: never the document, its name or its flights. Always answers 204.
 */
export async function POST(req: Request) {
  const none = () => new Response(null, { status: 204 });
  const db = adminDb();
  const user = await userFrom(req).catch(() => null);
  if (!db || !user) return none();
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const step = IMPORT_STEPS.find((s) => s === b?.step);
  const platform = PLATFORMS.find((p) => p === b?.platform);
  if (!step || !platform) return none();
  if (await overLimit(`importstep:${user.id}`, 120, 3600)) return none();
  await db
    .from("import_steps")
    .insert({ pilot_id: user.id, step, file_type: IMPORT_FILE_TYPES.find((f) => f === b?.type) ?? null, error: step === "error" ? importErrorCode(b?.error) : null, platform })
    .then(() => undefined, () => undefined);
  return none();
}
