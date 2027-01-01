import type { SupabaseClient } from "@supabase/supabase-js";
import { importTrail, type ImportStepRow } from "@cielo/core";
import { adminIds } from "@/lib/server/admin";
import { latestSubs, stageOf, type PilotRow, type Stage, type SubRow } from "@/lib/server/pilotStage";

const DAY = 86_400_000;

/** What a pilot may need from us, for the "to look at" list: worked out here so the counts and the filters agree. */
export type PilotFlag = "import_failed" | "trial_ending" | "empty" | "unconfirmed";

export interface AdminPilot {
  id: string;
  email: string | null;
  full_name: string | null;
  locale: string | null;
  created_at: string;
  subscription_tier: string;
  subscription_expires_at: string | null;
  subscription: { source: string; tier: string; status: string; yearly: boolean } | null;
  stage: Stage;
  since: string;
  trialEndsAt?: string;
  renewsAt?: string | null;
  test: boolean;
  /** the e-mail address was confirmed (or the account comes from Apple / Google) */
  confirmed: boolean;
  flights: number;
  /** the last time the pilot signed in, opened the app or the site, or changed a flight */
  lastActivity: string | null;
  channel: { signup: "app" | "web" | null; app: string | null; web: string | null };
  imports: { tries: number; last: ImportStepRow } | null;
  roster: boolean;
  documents: number;
  push: boolean;
  /** questions asked to Roger this month */
  roger: number;
  /** automatic e-mails received, newest first */
  mails: { kind: string; at: string }[];
  /** the e-mails the pilot turned off (tips and trial reminders, document alerts) and when they last changed it */
  unsubscribed: { tips: boolean; documents: boolean; at: string } | null;
  flags: PilotFlag[];
}

/** Every row of a query, page by page (the database returns at most 1,000 at a time). */
export async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>, max = 50_000): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await page(from, from + 999);
    // an unread table shows as an error, never as a zero
    if (error) throw error;
    const part = (data ?? []) as T[];
    rows.push(...part);
    if (part.length < 1000) break;
  }
  return rows;
}

async function accounts(db: SupabaseClient) {
  const m = new Map<string, { signIn: string | null; confirmed: boolean }>();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data) break;
    for (const u of data.users) m.set(u.id, { signIn: u.last_sign_in_at ?? null, confirmed: !!u.email_confirmed_at });
    if (data.users.length < 1000) break;
  }
  return m;
}

const latest = (...d: (string | null | undefined)[]) => d.filter((x): x is string => !!x).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1) ?? null;
const push = <V,>(m: Map<string, V[]>, k: string, v: V) => void (m.get(k) ?? m.set(k, []).get(k)!).push(v);
type Sub = SubRow & { interval: string | null; bought: string | null; until: string | null };
/** Paid by the year: Stripe says so, the stores give the dates of the period bought. */
const yearly = (s: Sub) => s.interval === "year" || (Number(s.until) - Number(s.bought)) / DAY > 100;

export function flagsOf(u: Pick<AdminPilot, "stage" | "trialEndsAt" | "flights" | "confirmed" | "imports">, now = Date.now()): PilotFlag[] {
  const f: PilotFlag[] = [];
  if (!u.confirmed) return ["unconfirmed"];
  if (!u.flights && u.imports?.last.step === "error") f.push("import_failed");
  if (u.stage === "trial" && u.trialEndsAt && Date.parse(u.trialEndsAt) - now < 7 * DAY) f.push("trial_ending");
  if (!u.flights) f.push("empty");
  return f;
}

/** Every pilot, newest first, with what the admin needs to follow them. The admin accounts are left out. */
export async function adminPilots(db: SupabaseClient): Promise<AdminPilot[]> {
  const admins = new Set(adminIds());
  type Row = PilotRow & { email: string | null; full_name: string | null; locale: string | null; updated_at: string; test_account: boolean | null };
  type Id = { pilot_id: string };
  const month = new Date().toISOString().slice(0, 7);
  const [pilots, stats, subs, users, channels, steps, failures, rosters, events, documents, tokens, roger, mails, trialMails, prefs] = await Promise.all([
    readAll<Row>((a, b) =>
      db
        .from("pilots")
        .select("id, email, full_name, created_at, updated_at, trial_started_at, subscription_tier, subscription_source, subscription_expires_at, locale, test_account")
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .order("id")
        .range(a, b),
    ),
    readAll<Id & { flights: number; last_flight_change: string | null }>((a, b) => db.from("admin_pilot_stats").select("pilot_id, flights, last_flight_change").order("pilot_id").range(a, b)),
    readAll<Sub>((a, b) => db.from("subscriptions").select("pilot_id, source, tier, status, created_at, current_period_end, interval:raw->items->data->0->price->recurring->>interval, bought:raw->>purchased_at_ms, until:raw->>expiration_at_ms").order("id").range(a, b)),
    accounts(db),
    readAll<Id & { signup_channel: "app" | "web" | null; app_seen_at: string | null; web_seen_at: string | null }>((a, b) => db.from("admin_pilot_channels").select("pilot_id, signup_channel, app_seen_at, web_seen_at").order("pilot_id").range(a, b)),
    readAll<Id & ImportStepRow>((a, b) => db.from("import_steps").select("pilot_id, step, file_type, error, platform, created_at").order("created_at", { ascending: false }).order("id").range(a, b), 10_000),
    // readings that failed on the server, also kept before the import steps were (migration 0049)
    readAll<Id & { created_at: string; platform: string | null; context: { kind?: string; code?: string } | null }>((a, b) =>
      db.from("feedback").select("pilot_id, created_at, platform, context").eq("page", "/api/import-any").eq("kind", "error").not("pilot_id", "is", null).order("id").range(a, b),
    ),
    readAll<Id>((a, b) => db.from("rosters").select("pilot_id").is("deleted_at", null).order("id").range(a, b)),
    readAll<Id>((a, b) => db.from("roster_events").select("pilot_id").is("deleted_at", null).order("id").range(a, b)),
    readAll<Id>((a, b) => db.from("licenses").select("pilot_id").is("deleted_at", null).order("id").range(a, b)),
    readAll<Id>((a, b) => db.from("push_tokens").select("pilot_id").order("id").range(a, b)),
    readAll<Id & { month: string; questions: number }>((a, b) => db.from("roger_usage").select("pilot_id, month, questions").order("pilot_id").order("month").range(a, b)),
    readAll<Id & { kind: string; sent_at: string }>((a, b) => db.from("lifecycle_email_log").select("pilot_id, kind, sent_at").order("pilot_id").order("kind").range(a, b)),
    readAll<Id & { days_left: number; sent_on: string }>((a, b) => db.from("trial_reminder_log").select("pilot_id, days_left, sent_on").order("pilot_id").order("days_left").range(a, b)),
    readAll<Id & { tips: boolean; documents: boolean; updated_at: string }>((a, b) => db.from("email_preferences").select("pilot_id, tips, documents, updated_at").or("tips.eq.false,documents.eq.false").order("pilot_id").range(a, b)),
  ]);
  const st = new Map(stats.map((s) => [s.pilot_id, s]));
  const ch = new Map(channels.map((c) => [c.pilot_id, c]));
  const sub = latestSubs(subs);
  const trail = new Map<string, ImportStepRow[]>();
  for (const s of steps) push(trail, s.pilot_id, s);
  for (const f of failures) {
    // only to explain an empty logbook: a pilot with flights got past it
    if (st.get(f.pilot_id)?.flights) continue;
    const type = f.context?.kind === "images" ? "photo" : f.context?.kind === "pdf" || f.context?.kind === "text" ? f.context.kind : null;
    push(trail, f.pilot_id, { step: "error", file_type: type, error: f.context?.code ?? "error", platform: f.platform ?? "web", created_at: f.created_at });
  }
  const has = (rows: Id[]) => new Set(rows.map((r) => r.pilot_id));
  const rostered = has([...rosters, ...events]);
  const pushed = has(tokens);
  const off = new Map(prefs.map((x) => [x.pilot_id, { tips: !x.tips, documents: !x.documents, at: x.updated_at }]));
  const docs = new Map<string, number>();
  for (const d of documents) docs.set(d.pilot_id, (docs.get(d.pilot_id) ?? 0) + 1);
  const asked = new Map<string, number>();
  for (const r of roger) if (String(r.month).startsWith(month)) asked.set(r.pilot_id, (asked.get(r.pilot_id) ?? 0) + r.questions);
  const sent = new Map<string, { kind: string; at: string }[]>();
  for (const m of mails) push(sent, m.pilot_id, { kind: m.kind, at: m.sent_at });
  for (const m of trialMails) push(sent, m.pilot_id, { kind: `trial_${m.days_left}`, at: m.sent_on });

  return pilots
    .filter((p) => !admins.has(p.id))
    .map((p) => {
      const s = sub.get(p.id) as Sub | undefined;
      const c = ch.get(p.id);
      const a = users.get(p.id);
      const u = {
        id: p.id,
        email: p.email,
        full_name: p.full_name,
        locale: p.locale,
        created_at: p.created_at,
        subscription_tier: p.subscription_tier,
        subscription_expires_at: p.subscription_expires_at ?? null,
        subscription: s ? { source: s.source, tier: s.tier, status: s.status, yearly: yearly(s) } : null,
        ...stageOf(p, s),
        test: !!p.test_account,
        // an account the sign-in service did not list is not called unconfirmed
        confirmed: a?.confirmed ?? true,
        flights: st.get(p.id)?.flights ?? 0,
        lastActivity: latest(a?.signIn, st.get(p.id)?.last_flight_change, c?.app_seen_at, c?.web_seen_at),
        channel: { signup: c?.signup_channel ?? null, app: c?.app_seen_at ?? null, web: c?.web_seen_at ?? null },
        imports: importTrail(trail.get(p.id) ?? []),
        roster: rostered.has(p.id),
        documents: docs.get(p.id) ?? 0,
        push: pushed.has(p.id),
        roger: asked.get(p.id) ?? 0,
        mails: (sent.get(p.id) ?? []).sort((x, y) => y.at.localeCompare(x.at)),
        unsubscribed: off.get(p.id) ?? null,
      };
      return { ...u, flags: flagsOf(u) };
    });
}
