// Getting-started e-mails for new pilots (e-mail via Resend): welcome on day 0, then, while the logbook is empty,
// an import nudge on days 2, 10 and 18 (the trial runs 30 days), and on day 5 the roster for a pilot without one.
// Triggered by pg_cron (hourly is fine, daily works too) with header Authorization: Bearer <CRON_SECRET>.
// Secrets: CRON_SECRET, RESEND_API_KEY, ALERTS_FROM_EMAIL, optional APP_URL.
// Skips pilots who turned these e-mails off (email_preferences.tips = false). Idempotent through
// lifecycle_email_log (migration 0043). `?dry=1` sends nothing and says how many of each would go.
import { errorResponse, json, requireEnv, safeEqual } from "../_shared/http.ts";
import { adminClient } from "../_shared/supabase.ts";
import { firstName } from "../_shared/email.ts";
import { unsubscribeUrl } from "../_shared/unsubscribe.ts";
import { lifecycleEmail } from "./email.ts";
import { dueEmail, OLDEST_WINDOW_DAYS, trialDaysLeft, type LifecycleKind } from "./plan.ts";

const DAY = 86_400_000;

Deno.serve(async (req) => {
  const auth = req.headers.get("Authorization") ?? "";
  if (!safeEqual(auth, `Bearer ${requireEnv("CRON_SECRET")}`)) return errorResponse(401, "unauthorized");
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const admin = adminClient();
  const now = Date.now();
  const oldest = new Date(now - (OLDEST_WINDOW_DAYS + 1) * DAY).toISOString();
  const { data: pilots, error } = await admin
    .from("pilots")
    .select("id, email, full_name, locale, created_at, trial_started_at, subscription_tier, subscription_expires_at")
    .is("deleted_at", null)
    .or(`created_at.gte.${oldest},trial_started_at.gte.${oldest}`);
  if (error) return errorResponse(500, `pilots: ${error.message}`);
  const list = (pilots ?? []).filter((p) => p.email);
  if (!list.length) return json({ sent: 0, due: {} });
  const ids = list.map((p) => p.id as string);
  const [{ data: prefs }, { data: logs }] = await Promise.all([
    admin.from("email_preferences").select("pilot_id, tips").in("pilot_id", ids),
    admin.from("lifecycle_email_log").select("pilot_id, kind").in("pilot_id", ids),
  ]);
  const off = new Set((prefs ?? []).filter((x) => x.tips === false).map((x) => x.pilot_id as string));
  const sentBy = new Map<string, Set<LifecycleKind>>();
  for (const l of logs ?? []) (sentBy.get(l.pilot_id) ?? sentBy.set(l.pilot_id, new Set()).get(l.pilot_id)!).add(l.kind as LifecycleKind);

  const due: Partial<Record<LifecycleKind, number>> = {};
  let sent = 0;
  const functionsUrl = `${requireEnv("SUPABASE_URL")}/functions/v1`;
  const secret = requireEnv("SUPABASE_SERVICE_ROLE_KEY");
  const appUrl = Deno.env.get("APP_URL") ?? "https://geardown.app";
  for (const p of list) {
    if (off.has(p.id)) continue;
    const subscribed = (p.subscription_tier === "basic" || p.subscription_tier === "premium") && (!p.subscription_expires_at || Date.parse(p.subscription_expires_at) > now);
    const [{ count: flights }, { count: rosters }, { count: events }] = await Promise.all([
      admin.from("flights").select("id", { count: "exact", head: true }).eq("pilot_id", p.id).is("deleted_at", null),
      admin.from("rosters").select("id", { count: "exact", head: true }).eq("pilot_id", p.id).is("deleted_at", null),
      admin.from("roster_events").select("id", { count: "exact", head: true }).eq("pilot_id", p.id).is("deleted_at", null),
    ]);
    // a count that failed is not "empty": no nudge on a guess
    if (flights === null || rosters === null || events === null) continue;
    const facts = { startedAt: (p.trial_started_at ?? p.created_at) as string, flights, hasRoster: rosters + events > 0, subscribed, sent: sentBy.get(p.id) ?? new Set<LifecycleKind>() };
    const kind = dueEmail(facts, now);
    if (!kind) continue;
    due[kind] = (due[kind] ?? 0) + 1;
    if (dry) continue;
    const { data: claimed } = await admin
      .from("lifecycle_email_log")
      .upsert({ pilot_id: p.id, kind }, { onConflict: "pilot_id,kind", ignoreDuplicates: true })
      .select("pilot_id");
    if (!claimed?.length) continue;
    const locale = p.locale === "fr" ? "fr" : "en";
    const unsub = await unsubscribeUrl(functionsUrl, secret, p.id, p.locale ?? locale);
    const mail = lifecycleEmail({ kind, locale, name: firstName(p.full_name as string | null), trialDaysLeft: trialDaysLeft(facts, now), unsubscribeUrl: unsub }, appUrl);
    if (await sendEmail(p.email as string, mail, unsub)) sent++;
    else await admin.from("lifecycle_email_log").delete().eq("pilot_id", p.id).eq("kind", kind);
  }
  return json({ sent, due, dry });
});

async function sendEmail(to: string, m: { subject: string; html: string; text: string }, unsub: string): Promise<boolean> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("ALERTS_FROM_EMAIL");
  if (!apiKey || !from) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: from.includes("<") ? from : `Geardown <${from}>`,
        reply_to: "contact@geardown.app",
        to: [to],
        subject: m.subject,
        html: m.html,
        text: m.text,
        // one-click unsubscribe in the mail app (RFC 8058), asked by Gmail and Yahoo
        headers: { "List-Unsubscribe": `<${unsub}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
