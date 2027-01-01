// The unsubscribe link of our e-mails, without signing in: ?u=<pilot id>&t=<signature>&l=<locale>, and &k=documents for
// the licence and medical alerts (otherwise the tips and the trial reminders).
// GET (the pilot clicks): turns the e-mails off and shows the confirmation page on the site. For the document alerts
// the page asks first (&ok=1 is its button): some mail filters open every link, and a missed medical is serious.
// POST (one-click unsubscribe from the mail app, RFC 8058): turns them off and answers 200.
// The pilot turns them back on in the app's settings. Signature requests and sign-in e-mails are not affected.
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
  const documents = q.get("k") === "documents";
  const ok = UUID.test(u) && (await validUnsubscribeToken(requireEnv("SUPABASE_SERVICE_ROLE_KEY"), u, t));
  const appUrl = Deno.env.get("APP_URL") ?? "https://geardown.app";
  const page = (status: string, more: Record<string, string> = {}) =>
    new Response(null, { status: 303, headers: { Location: `${appUrl}/${locale}/emails?${new URLSearchParams({ status, ...(documents ? { k: "documents" } : {}), ...more })}` } });
  if (ok && documents && req.method === "GET" && q.get("ok") !== "1") return page("ask", { u, t });
  let saved = ok;
  if (ok) {
    const { error } = await adminClient().from("email_preferences").upsert({ pilot_id: u, ...(documents ? { documents: false } : { tips: false }), updated_at: new Date().toISOString() }, { onConflict: "pilot_id" });
    if (error) {
      console.error("email-unsubscribe", error.message);
      saved = false;
    }
  }
  if (req.method === "POST") return new Response(saved ? "ok" : "invalid", { status: saved ? 200 : ok ? 500 : 400 });
  return page(saved ? "off" : "invalid");
});
