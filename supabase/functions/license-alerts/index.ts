// Daily licence / medical expiry alerts (e-mail via Resend + Expo push).
// Triggered once a day by pg_cron (see docs/backend.md) with header
//   Authorization: Bearer <CRON_SECRET>
// Secrets: CRON_SECRET, RESEND_API_KEY, ALERTS_FROM_EMAIL (e.g. "Geardown <alerts@geardown.app>"),
// optional APP_URL (link in the e-mail).
// A pilot who turned these e-mails off (email_preferences.documents = false) still gets the push.
// Idempotent: license_alert_log records (license, day) so a re-run never sends twice.
import { errorResponse, json, requireEnv, safeEqual } from "../_shared/http.ts";
import { adminClient } from "../_shared/supabase.ts";
import { alertsDueToday, DEFAULT_ALERT_DAYS } from "../_shared/licenses.ts";
import { firstName } from "../_shared/email.ts";
import { licenseAlertText, type Locale } from "../_shared/i18n.ts";
import { unsubscribeHeaders, unsubscribeUrl } from "../_shared/unsubscribe.ts";
import { alertEmail, type Alert } from "./email.ts";

interface LicenseRow {
  id: string;
  pilot_id: string;
  kind: string;
  code: string;
  authority: string | null;
  pilots: { regulatory_framework: string | null; authority: string | null } | null;
  valid_until: string | null;
  alert_days: number[] | null;
  deleted_at: string | null;
}

Deno.serve(async (req) => {
  const auth = req.headers.get("Authorization") ?? "";
  if (!safeEqual(auth, `Bearer ${requireEnv("CRON_SECRET")}`)) return errorResponse(401, "unauthorized");

  // Optional ?date=YYYY-MM-DD to replay a day (still idempotent).
  const qDate = new URL(req.url).searchParams.get("date");
  const today = qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate) ? qDate : new Date().toISOString().slice(0, 10);
  const admin = adminClient();

  // 1. Candidate licences: valid_until within [today, today + largest threshold].
  const maxDays = 730;
  const horizon = new Date(Date.parse(`${today}T00:00:00Z`) + maxDays * 86_400_000).toISOString().slice(0, 10);
  const rows: LicenseRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from("licenses")
      .select("id, pilot_id, kind, code, authority, valid_until, alert_days, deleted_at, pilots!licenses_pilot_id_fkey(regulatory_framework, authority)")
      .is("deleted_at", null)
      .gte("valid_until", today)
      .lte("valid_until", horizon)
      .order("id")
      .range(from, from + 999);
    if (error) return errorResponse(500, `licenses: ${error.message}`);
    rows.push(...(data as unknown as LicenseRow[]));
    if (!data || data.length < 1000) break;
  }

  const due = alertsDueToday(
    rows.map((r) => ({ ...r, validUntil: r.valid_until, alertDays: r.alert_days ?? DEFAULT_ALERT_DAYS, deletedAt: r.deleted_at })),
    today,
    (l) => l.pilots && { regulatoryFramework: l.pilots.regulatory_framework, authority: l.pilots.authority },
  );
  if (due.length === 0) return json({ date: today, alerts: 0 });

  // 2. Claim each alert in the log; only alerts inserted now are sent (no duplicates on re-runs).
  const { data: claimed, error: claimErr } = await admin
    .from("license_alert_log")
    .upsert(
      due.map(({ license, daysLeft }) => ({ license_id: license.id, pilot_id: license.pilot_id, alert_date: today, days_left: daysLeft })),
      { onConflict: "license_id,alert_date", ignoreDuplicates: true },
    )
    .select("license_id");
  if (claimErr) return errorResponse(500, `license_alert_log: ${claimErr.message}`);
  const claimedIds = new Set((claimed ?? []).map((c) => c.license_id as string));

  const byPilot = new Map<string, Alert[]>();
  for (const { license, daysLeft, opens, opensOn } of due) {
    if (!claimedIds.has(license.id)) continue;
    const list = byPilot.get(license.pilot_id) ?? [];
    list.push({ licenseId: license.id, code: license.code, validUntil: license.valid_until!, daysLeft, opens, opensOn });
    byPilot.set(license.pilot_id, list);
  }

  // 3. Send, pilot by pilot.
  let emails = 0;
  let pushes = 0;
  const failures: string[] = [];
  for (const [pilotId, alerts] of byPilot) {
    const { data: pilot } = await admin
      .from("pilots")
      .select("email, full_name, locale, deleted_at")
      .eq("id", pilotId)
      .maybeSingle();
    if (!pilot || pilot.deleted_at) continue;
    const locale: Locale = pilot.locale === "fr" ? "fr" : "en";

    // unreadable preference: the alert goes out, a missed expiry is worse than one e-mail too many
    const { data: prefs } = await admin.from("email_preferences").select("documents").eq("pilot_id", pilotId).maybeSingle();
    const off = prefs?.documents === false;
    const unsub = await unsubscribeUrl(`${requireEnv("SUPABASE_URL")}/functions/v1`, requireEnv("SUPABASE_SERVICE_ROLE_KEY"), pilotId, (pilot.locale as string | null) ?? "en", "documents");
    const mailOk = pilot.email && !off ? await sendEmail(pilot.email as string, locale, firstName(pilot.full_name as string | null), alerts, unsub) : false;
    if (mailOk) emails++;
    const pushCount = await sendPush(admin, pilotId, locale, alerts);
    pushes += pushCount;

    if (!mailOk && !off && pushCount === 0) {
      // Nothing reached the pilot: release the claim so a manual replay (?date=YYYY-MM-DD) can retry.
      failures.push(pilotId);
      await admin.from("license_alert_log").delete().eq("alert_date", today).in("license_id", alerts.map((a) => a.licenseId));
    }
  }

  return json({ date: today, alerts: claimedIds.size, pilots: byPilot.size, emails, pushes, failures: failures.length });
});

async function sendEmail(to: string, locale: Locale, name: string, alerts: Alert[], unsub: string): Promise<boolean> {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("ALERTS_FROM_EMAIL");
  if (!apiKey || !from) {
    console.warn("license-alerts: RESEND_API_KEY / ALERTS_FROM_EMAIL not set, e-mail skipped");
    return false;
  }
  const { subject, html, text } = alertEmail(locale, name, alerts, Deno.env.get("APP_URL") ?? "https://geardown.app", unsub);

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: from.includes("<") ? from : `Geardown <${from}>`, reply_to: "contact@geardown.app", to: [to], subject, html, text, headers: unsubscribeHeaders(unsub) }),
    });
    if (!res.ok) console.error("resend", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("resend", e);
    return false;
  }
}

/** Sends one Expo push per alert to every device of the pilot. Returns the number of accepted messages. */
async function sendPush(admin: ReturnType<typeof adminClient>, pilotId: string, locale: Locale, alerts: Alert[]): Promise<number> {
  const { data: tokens } = await admin.from("push_tokens").select("token").eq("pilot_id", pilotId);
  if (!tokens?.length) return 0;

  const messages = tokens.flatMap(({ token }) =>
    alerts.map((a) => {
      const { title, body } = licenseAlertText(locale, a.code, a.daysLeft, a.validUntil, a.opens, a.opensOn);
      return { to: token as string, title, body, sound: "default", data: { type: "license_alert", licenseId: a.licenseId } };
    })
  );

  let accepted = 0;
  const stale: string[] = [];
  for (let i = 0; i < messages.length; i += 100) { // Expo accepts up to 100 messages per request
    const chunk = messages.slice(i, i + 100);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
      const expoToken = Deno.env.get("EXPO_ACCESS_TOKEN"); // only if "enhanced push security" is enabled
      if (expoToken) headers.Authorization = `Bearer ${expoToken}`;
      const res = await fetch("https://exp.host/--/api/v2/push/send", { method: "POST", headers, body: JSON.stringify(chunk) });
      const out = await res.json() as { data?: { status: string; details?: { error?: string } }[] };
      out.data?.forEach((ticket, j) => {
        if (ticket.status === "ok") accepted++;
        else if (ticket.details?.error === "DeviceNotRegistered") stale.push(chunk[j]!.to);
      });
    } catch (e) {
      console.error("expo push", e);
    }
  }
  if (stale.length) await admin.from("push_tokens").delete().in("token", [...new Set(stale)]);
  return accepted;
}
