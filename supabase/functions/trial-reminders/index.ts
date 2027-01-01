// Daily reminders before the end of the 30-day trial without a card: 7 days and 1 day before (e-mail via Resend).
// Triggered once a day by pg_cron, like license-alerts, with header Authorization: Bearer <CRON_SECRET>.
// Secrets: CRON_SECRET, RESEND_API_KEY, ALERTS_FROM_EMAIL, optional APP_URL.
// Skips pilots who unsubscribed (email_preferences.tips = false). Only pilots without a live subscription; idempotent through trial_reminder_log (migration 0025).
import { errorResponse, json, requireEnv, safeEqual } from "../_shared/http.ts";
import { adminClient } from "../_shared/supabase.ts";
import { firstName } from "../_shared/email.ts";
import { unsubscribeHeaders, unsubscribeUrl } from "../_shared/unsubscribe.ts";
import { trialEmail, type TrialEmail } from "./email.ts";

/** Same as TRIAL_DAYS in packages/core/src/access.ts. */
const TRIAL_DAYS = 30;
const DAY = 86_400_000;

Deno.serve(async (req) => {
  const auth = req.headers.get("Authorization") ?? "";
  if (!safeEqual(auth, `Bearer ${requireEnv("CRON_SECRET")}`)) return errorResponse(401, "unauthorized");
  const admin = adminClient();
  const today = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  let sent = 0;
  // trial fingerprints are kept 3 years at most (privacy policy)
  await admin.from("trial_ledger").delete().lt("created_at", new Date(today - 3 * 365 * DAY).toISOString());
  // logbook PDFs uploaded for an import that was never run: gone after a day (an import reads its file at once)
  const swept = await sweepImports(admin).catch((e) => (console.error("trial-reminders: imports sweep", e), 0));
  for (const daysLeft of [7, 1] as const) {
    // accounts whose trial ends in `daysLeft` days: trial started TRIAL_DAYS - daysLeft days ago
    const from = new Date(today - (TRIAL_DAYS - daysLeft) * DAY).toISOString();
    const to = new Date(today - (TRIAL_DAYS - daysLeft - 1) * DAY).toISOString();
    const { data, error } = await admin
      .from("pilots")
      .select("id, email, full_name, locale, trial_started_at, subscription_tier, subscription_expires_at, deleted_at")
      .gte("trial_started_at", from)
      .lt("trial_started_at", to)
      .is("deleted_at", null);
    if (error) return errorResponse(500, `pilots: ${error.message}`);
    for (const p of data ?? []) {
      const live = (p.subscription_tier === "basic" || p.subscription_tier === "premium") && (!p.subscription_expires_at || Date.parse(p.subscription_expires_at) > Date.now());
      if (live || !p.email) continue;
      const { data: prefs } = await admin.from("email_preferences").select("tips").eq("pilot_id", p.id).maybeSingle();
      if (prefs?.tips === false) continue;
      const { data: claimed } = await admin
        .from("trial_reminder_log")
        .upsert({ pilot_id: p.id, days_left: daysLeft }, { onConflict: "pilot_id,days_left", ignoreDuplicates: true })
        .select("pilot_id");
      if (!claimed?.length) continue;
      // what the pilot logged during the trial, for the e-mail (unknown: left out)
      const { count } = await admin.from("flights").select("id", { count: "exact", head: true }).eq("pilot_id", p.id).is("deleted_at", null);
      const ok = await sendEmail({
        to: p.email as string,
        locale: p.locale === "fr" ? "fr" : "en",
        daysLeft,
        name: firstName(p.full_name as string | null),
        endsOn: new Date(Date.parse(p.trial_started_at as string) + TRIAL_DAYS * DAY),
        flights: count ?? null,
        unsubscribeUrl: await unsubscribeUrl(`${requireEnv("SUPABASE_URL")}/functions/v1`, requireEnv("SUPABASE_SERVICE_ROLE_KEY"), p.id as string, (p.locale as string | null) ?? "en"),
      });
      if (ok) sent++;
      else await admin.from("trial_reminder_log").delete().eq("pilot_id", p.id).eq("days_left", daysLeft);
    }
  }
  return json({ sent, swept });
});

/**
 * The "imports" bucket holds, under each pilot's folder, a large logbook PDF between its upload and its reading by
 * the import, which deletes it. A file left there (the pilot closed the screen before importing) is removed once it
 * is a day old: a logbook is personal data, kept no longer than needed.
 */
async function sweepImports(admin: ReturnType<typeof adminClient>): Promise<number> {
  const cutoff = Date.now() - DAY;
  const bucket = admin.storage.from("imports");
  const old: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data: folders, error } = await bucket.list("", { limit: 1000, offset });
    if (error) throw new Error(error.message);
    for (const folder of folders ?? []) {
      if (folder.id) continue; // a file at the top level: none are written there
      for (let o = 0; ; o += 1000) {
        const { data: files, error: e } = await bucket.list(folder.name, { limit: 1000, offset: o });
        if (e) throw new Error(e.message);
        for (const f of files ?? []) {
          const at = Date.parse((f.created_at as string | undefined) ?? (f.updated_at as string | undefined) ?? "");
          if (f.id && Number.isFinite(at) && at < cutoff) old.push(`${folder.name}/${f.name}`);
        }
        if (!files || files.length < 1000) break;
      }
    }
    if (!folders || folders.length < 1000) break;
  }
  for (let i = 0; i < old.length; i += 100) {
    const { error } = await bucket.remove(old.slice(i, i + 100));
    if (error) throw new Error(error.message);
  }
  return old.length;
}

async function sendEmail(e: TrialEmail): Promise<boolean> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("ALERTS_FROM_EMAIL");
  if (!apiKey || !from) return false;
  const { subject, html, text } = trialEmail(e, Deno.env.get("APP_URL") ?? "https://geardown.app");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      // the sender's name in the inbox, and the replies to the team's address
      body: JSON.stringify({ from: from.includes("<") ? from : `Geardown <${from}>`, reply_to: "contact@geardown.app", to: [e.to], subject, html, text, headers: unsubscribeHeaders(e.unsubscribeUrl) }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
