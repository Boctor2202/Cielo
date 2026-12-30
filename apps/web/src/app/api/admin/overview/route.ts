import { adminIds, handle, requireAdmin, testIds } from "@/lib/server/admin";
import { pilotFigures } from "@/lib/server/adminOverview";
import { AD_PARAM } from "@/lib/ad-source";
import { adminPilots, readAll } from "@/lib/server/adminPilots";
import { thresholdStatus, type Revenue } from "@/lib/server/thresholds";

export const dynamic = "force-dynamic";

const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000).toISOString();

/** GET /api/admin/overview — what needs attention, money, the way from visit to subscription, use (admin and test accounts left out). */
export function GET(req: Request) {
  return handle(async () => {
    const { db } = await requireAdmin(req);
    const yearStart = `${new Date().getUTCFullYear()}-01-01T00:00:00Z`;
    const admins = [...adminIds(), ...(await testIds(db))];
    const notAdmin = <T extends { not: (c: string, o: string, v: string) => T }>(q: T, col: string) => (admins.length ? q.not(col, "in", `(${admins.join(",")})`) : q);
    const day30 = daysAgo(29).slice(0, 10);
    const [all, { count: openReports }, revenue, { data: api }, visits, clickRows] = await Promise.all([
      adminPilots(db),
      db.from("feedback").select("id", { count: "exact", head: true }).in("status", ["new", "in_progress"]),
      readAll<Revenue>((a, b) =>
        notAdmin(db.from("revenue_events").select("occurred_at, source, amount_eur_cents, proceeds_eur_cents, country").eq("environment", "production").gte("occurred_at", yearStart < daysAgo(60) ? yearStart : daysAgo(60)), "pilot_id")
          .order("occurred_at")
          .range(a, b),
      ),
      db.from("api_usage").select("service, errors").gte("day", daysAgo(6).slice(0, 10)).gt("errors", 0).limit(1000),
      // visitors of the website (one per browser and day, the admin's browsers left out)
      readAll<{ day: string; ref_host: string | null; first_path: string | null; country: string | null }>((a, b) => db.from("site_visits").select("day, ref_host, first_path, country").gte("day", day30).order("day").order("visitor").range(a, b)),
      readAll<{ target: string }>((a, b) => db.from("site_clicks").select("target").gte("day", day30).order("day").order("visitor").order("target").range(a, b)),
    ]);
    const pilots = all.filter((p) => !p.test);
    const received = (from: number, to: number) =>
      Math.round(revenue.filter((r) => Date.parse(r.occurred_at) >= Date.now() - from * 86400_000 && Date.parse(r.occurred_at) < Date.now() - to * 86400_000).reduce((s, r) => s + (r.source === "stripe" ? r.amount_eur_cents : (r.proceeds_eur_cents ?? 0)), 0)) / 100;
    const perDay: Record<string, number> = {};
    for (let i = 29; i >= 0; i--) perDay[daysAgo(i).slice(0, 10)] = 0;
    const tally = (keys: (string | null)[]) => {
      const o: Record<string, number> = {};
      for (const k of keys) if (k) o[k] = (o[k] ?? 0) + 1;
      return Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([key, n]) => ({ key, n }));
    };
    for (const v of visits) if (v.day in perDay) perDay[v.day]!++;
    const days = Object.values(perDay);
    const clicks = { appstore: 0, signup: 0, demo: 0 };
    for (const c of clickRows) if (c.target in clicks) clicks[c.target as keyof typeof clicks]++;
    const errors: Record<string, number> = {};
    for (const r of api ?? []) errors[r.service] = (errors[r.service] ?? 0) + r.errors;
    return Response.json({
      ...pilotFigures(pilots),
      flights: pilots.reduce((s, p) => s + p.flights, 0),
      revenue30: received(30, 0),
      revenuePrev30: received(60, 30),
      openReports: openReports ?? 0,
      apiErrors7: Object.entries(errors).map(([service, n]) => ({ service, n })).sort((a, b) => b.n - a.n),
      clicks,
      thresholds: thresholdStatus(revenue),
      visitors: {
        perDay: Object.entries(perDay).map(([date, n]) => ({ date, n })),
        today: days.at(-1) ?? 0,
        yesterday: days.at(-2) ?? 0,
        // where today's visitors come from, the site's own ads told apart from the search
        todaySources: tally(visits.filter((v) => v.day === daysAgo(0).slice(0, 10)).map((v) => (v.first_path?.includes(AD_PARAM) ? "ads" : v.ref_host ?? "direct"))),
        d7: days.slice(-7).reduce((a, b) => a + b, 0),
        prev7: days.slice(-14, -7).reduce((a, b) => a + b, 0),
        d30: visits.length,
        sources: tally(visits.map((v) => v.ref_host ?? "direct")),
        pages: tally(visits.map((v) => v.first_path)),
        countries: tally(visits.map((v) => v.country)),
      },
    });
  });
}
