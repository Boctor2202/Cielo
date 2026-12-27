import { adminIds, handle, HttpError, requireAdmin } from "@/lib/server/admin";
import { adminPilots } from "@/lib/server/adminPilots";

export const dynamic = "force-dynamic";

/** GET /api/admin/users — every pilot, newest first (test accounts marked, the admin accounts left out). */
export function GET(req: Request) {
  return handle(async () => {
    const { db } = await requireAdmin(req);
    return Response.json({ users: await adminPilots(db), adminsHidden: adminIds().length });
  });
}

/**
 * POST /api/admin/users {pilotId, tier: "basic" | "premium" | "free", until?: ISO} — grant or remove a plan by hand;
 * {pilotId, test: boolean} — mark or unmark a test account.
 */
export function POST(req: Request) {
  return handle(async () => {
    const { db } = await requireAdmin(req);
    const b = (await req.json().catch(() => null)) as { pilotId?: string; tier?: string; until?: string | null; test?: boolean; signIn?: boolean; locale?: string } | null;
    // a one-time sign-in link to a TEST account, to see its screens (never offered for a real pilot's account)
    if (b?.pilotId && b.signIn) {
      const { data: p } = await db.from("pilots").select("email, test_account").eq("id", b.pilotId).maybeSingle();
      if (!p?.test_account || !p.email) throw new HttpError(403, "not_test_account");
      const origin = new URL(req.url).origin;
      const lang = b.locale === "fr" ? "fr" : "en";
      const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: p.email, options: { redirectTo: `${origin}/${lang}/app` } });
      if (error || !data.properties?.action_link) throw new HttpError(502, "link_failed");
      return Response.json({ link: data.properties.action_link });
    }
    if (b?.pilotId && typeof b.test === "boolean") {
      const { error } = await db.from("pilots").update({ test_account: b.test }).eq("id", b.pilotId);
      if (error) throw new HttpError(503, "migration_0032");
      return Response.json({ ok: true });
    }
    if (!b?.pilotId || !["basic", "premium", "free"].includes(b.tier ?? "")) throw new HttpError(400, "bad_request");
    const until = b.until && !Number.isNaN(Date.parse(b.until)) ? new Date(b.until).toISOString() : null;
    const { error } = await db
      .from("pilots")
      .update({ subscription_tier: b.tier, subscription_source: null, subscription_expires_at: b.tier === "free" ? null : until, updated_at: new Date().toISOString() })
      .eq("id", b.pilotId);
    if (error) throw error;
    return Response.json({ ok: true });
  });
}
