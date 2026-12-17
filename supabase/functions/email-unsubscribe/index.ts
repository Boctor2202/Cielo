// The unsubscribe link of the getting-started e-mails, without signing in: ?u=<pilot id>&t=<signature>&l=<locale>.
// GET (the pilot clicks): turns the e-mails off and shows the confirmation page on the site.
// POST (one-click unsubscribe from the mail app, RFC 8058): turns them off and answers 200.
// The pilot turns them back on in the app's settings. Account e-mails (trial end, licence alerts) are not affected.
import { requireEnv } from "../_shared/http.ts";
import { adminClient } from "../_shared/supabase.ts";
import { validUnsubscribeToken } from "../_shared/unsubscribe.ts";

const LOCALES = ["fr", "en", "es", "de"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "POST") return new Response("method not allowed", { status: 405 });
  const q = new URL(req.url).searchParams;
  const u = q.get("u") ?? "";
  const t = q.get("t") ?? "";
  const locale = LOCALES.includes(q.get("l") ?? "") ? q.get("l")! : "en";
  const ok = UUID.test(u) && (await validUnsubscribeToken(requireEnv("SUPABASE_SERVICE_ROLE_KEY"), u, t));
  if (ok) {
    const { error } = await adminClient().from("email_preferences").upsert({ pilot_id: u, tips: false, updated_at: new Date().toISOString() }, { onConflict: "pilot_id" });
    if (error) console.error("email-unsubscribe", error.message);
  }
  if (req.method === "POST") return new Response(ok ? "ok" : "invalid", { status: ok ? 200 : 400 });
  const appUrl = Deno.env.get("APP_URL") ?? "https://geardown.app";
  return new Response(null, { status: 303, headers: { Location: `${appUrl}/${locale}/emails?status=${ok ? "off" : "invalid"}` } });
});
