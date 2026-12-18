import { PRICES_EUR } from "@cielo/core";
import { adminIds, handle, requireAdmin, testIds } from "@/lib/server/admin";
import { latestSubs, stageOf, type PilotRow, type SubRow } from "@/lib/server/pilotStage";
import { thresholdStatus, type Revenue } from "@/lib/server/thresholds";

export const dynamic = "force-dynamic";

const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000).toISOString();

/** GET /api/admin/overview — sign-ups, subscribers, trials, estimated MRR, activity, open reports (admin accounts left out). */
export function GET(req: Request) {
  return handle(async () => {
    const { db } = await requireAdmin(req);
    const yearStart = `${new Date().getUTCFullYear()}-01-01T00:00:00Z`;
    // the admin and test accounts are left out of every figure
    const admins = [...adminIds(), ...(await testIds(db))];
    const notAdmin = <T extends { not: (c: string, o: string, v: string) => T }>(q: T, col: string) => (admins.length ? q.not(col, "in", `(${admins.join(",")})`) : q);
    const [{ data: pilots }, { data: subs }, { data: stats }, { count: openReports }, { count: flights }, { data: revenue }] = await Promise.all([
      notAdmin(db.from("pilots").select("id, created_at, trial_started_at, subscription_tier, subscription_source, subscription_expires_at").is("deleted_at", null), "id"),
      notAdmin(db.from("subscriptions").select("pilot_id, source, tier, status, created_at, current_period_end"), "pilot_id"),
      notAdmin(db.from("admin_pilot_stats").select("pilot_id, flights, last_flight_change"), "pilot_id"),
      db.from("feedback").select("id", { count: "exact", head: true }).in("status", ["new", "in_progress"]),
      notAdmin(db.from("flights").select("id", { count: "exact", head: true }).is("deleted_at", null), "pilot_id"),
      notAdmin(db.from("revenue_events").select("occurred_at, source, amount_eur_cents, proceeds_eur_cents, country").eq("environment", "production").gte("occurred_at", yearStart), "pilot_id"),
    ]);
    const now = Date.now();
    const P = (pilots ?? []) as PilotRow[];
    const S = (subs ?? []) as SubRow[];
    const latest = latestSubs(S);
    const stages = P.map((p) => ({ p, s: latest.get(p.id), ...stageOf(p, latest.get(p.id), now) }));
    const paying = stages.filter((x) => x.stage === "paying").map((x) => x.s!);
    const trials = stages.filter((x) => x.stage === "trial");
    const comped = stages.filter((x) => x.stage === "comped");
    const mrr = paying.reduce((s, x) => s + (x.tier === "premium" ? PRICES_EUR.premium : x.tier === "basic" ? PRICES_EUR.basic : 0), 0);
    // sign-ups per day, last 30 days
    const perDay: Record<string, number> = {};
    for (let i = 29; i >= 0; i--) perDay[daysAgo(i).slice(0, 10)] = 0;
    for (const p of P) {
      const d = p.created_at.slice(0, 10);
      if (d in perDay) perDay[d]!++;
    }
    // visitors of the website (one per browser and day, the admin's browsers left out), last 30 days
    // read in pages: the database returns at most 1,000 rows per request
    const visits: { day: string; ref_host: string | null; first_path: string | null }[] = [];
    for (let from = 0; from < 50_000; from += 1000) {
      const { data: page } = await db
        .from("site_visits")
        .select("day, ref_host, first_path")
        .gte("day", daysAgo(29).slice(0, 10))
        .order("day")
        .order("visitor")
        .range(from, from + 999);
      visits.push(...(page ?? []));
      if (!page || page.length < 1000) break;
    }
    const visitsPerDay: Record<string, number> = {};
    for (let i = 29; i >= 0; i--) visitsPerDay[daysAgo(i).slice(0, 10)] = 0;
    const sources: Record<string, number> = {};
    const pages: Record<string, number> = {};
    for (const v of visits ?? []) {
      if (v.day in visitsPerDay) visitsPerDay[v.day]!++;
      const src = v.ref_host ?? "direct";
      sources[src] = (sources[src] ?? 0) + 1;
      if (v.first_path) pages[v.first_path] = (pages[v.first_path] ?? 0) + 1;
    }
    // clicks on the website's main buttons, 30 days (migration 0046; nothing until it is applied)
    const { data: clickRows, error: clickErr } = await db.from("site_clicks").select("target").gte("day", daysAgo(29).slice(0, 10)).limit(1000);
    const clicks = clickErr ? null : { appstore: 0, signup: 0, demo: 0 };
    if (clicks) for (const c of clickRows ?? []) if (c.target in clicks) clicks[c.target as keyof typeof clicks]++;
    // where pilots signed up (iPhone app or website) and which they used lately (migration 0045)
    const { data: chRows } = await notAdmin(db.from("admin_pilot_channels").select("pilot_id, signup_channel, app_seen_at, web_seen_at"), "pilot_id");
    const chOf = new Map((chRows ?? []).map((c) => [c.pilot_id as string, c]));
    const signupBy = (since: string) => {
      const r = { app: 0, web: 0, unknown: 0 };
      for (const p of P) if (p.created_at >= since) r[(chOf.get(p.id)?.signup_channel as "app" | "web" | undefined) ?? "unknown"]++;
      return r;
    };
    const activeBy = (since: string) => {
      const r = { app: 0, web: 0, both: 0 };
      for (const p of P) {
        const c = chOf.get(p.id);
        const a = !!c?.app_seen_at && c.app_seen_at >= since;
        const w = !!c?.web_seen_at && c.web_seen_at >= since;
        if (a) r.app++;
        if (w) r.web++;
        if (a && w) r.both++;
      }
      return r;
    };
    const channels = { signups7: signupBy(daysAgo(7)), signups30: signupBy(daysAgo(30)), signupsAll: signupBy(""), active7: activeBy(daysAgo(7)), active30: activeBy(daysAgo(30)) };
    const top = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([key, n]) => ({ key, n }));
    const days = Object.values(visitsPerDay);
    const active7 = (stats ?? []).filter((s) => s.last_flight_change && Date.parse(s.last_flight_change) > now - 7 * 86400_000).length;
    return Response.json({
      pilots: P.length,
      signups7: P.filter((p) => p.created_at >= daysAgo(7)).length,
      signups30: P.filter((p) => p.created_at >= daysAgo(30)).length,
      signupsPerDay: Object.entries(perDay).map(([date, n]) => ({ date, n })),
      paying: { total: paying.length, basic: paying.filter((s) => s.tier === "basic").length, max: paying.filter((s) => s.tier === "premium").length, stripe: paying.filter((s) => s.source === "stripe").length, apple: paying.filter((s) => s.source === "apple").length, google: paying.filter((s) => s.source === "google").length },
      trials: trials.length,
      trialsEnded: stages.filter((x) => x.stage === "ended").length,
      comped: comped.length,
      canceled30: S.filter((s) => ["canceled", "expired"].includes(s.status) && s.current_period_end && s.current_period_end >= daysAgo(30)).length,
      mrr: Math.round(mrr * 100) / 100,
      active7,
      channels,
      clicks,
      flights: flights ?? 0,
      openReports: openReports ?? 0,
      thresholds: thresholdStatus((revenue ?? []) as Revenue[]),
      visitors: {
        perDay: Object.entries(visitsPerDay).map(([date, n]) => ({ date, n })),
        today: days.at(-1) ?? 0,
        d7: days.slice(-7).reduce((a, b) => a + b, 0),
        d30: days.reduce((a, b) => a + b, 0),
        sources: top(sources),
        pages: top(pages),
      },
    });
  });
}
