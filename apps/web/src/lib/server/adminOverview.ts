import { PRICES_EUR, YEARLY_PRICES_EUR } from "@cielo/core";
import type { AdminPilot, PilotFlag } from "@/lib/server/adminPilots";

const DAY = 86_400_000;
const iso = (now: number, days: number) => new Date(now - days * DAY).toISOString();
export const FLAG_ORDER: PilotFlag[] = ["import_failed", "trial_ending", "empty", "unconfirmed"];
const MAIL_ORDER = ["welcome", "import_d2", "roster_d5", "import_d10", "import_d18", "trial_7", "trial_1"];

/** The figures of the admin's first page that come from the pilots themselves (test accounts already left out). */
export function pilotFigures(pilots: AdminPilot[], now = Date.now()) {
  const since = (n: number) => iso(now, n);
  const by = (stage: AdminPilot["stage"]) => pilots.filter((p) => p.stage === stage);
  const paying = by("paying");
  const signed = (from: number, to = 0) => pilots.filter((p) => Date.parse(p.created_at) >= now - from * DAY && Date.parse(p.created_at) < now - to * DAY);
  const active = (n: number) => pilots.filter((p) => p.lastActivity && Date.parse(p.lastActivity) >= now - n * DAY);
  const seen = (d: string | null, n: number) => !!d && Date.parse(d) >= now - n * DAY;
  // what a plan brings in a month: a yearly one counts for a twelfth
  const monthly = (p: AdminPilot) => {
    const s = p.subscription;
    if (s?.tier !== "basic" && s?.tier !== "premium") return 0;
    return s.yearly ? YEARLY_PRICES_EUR[s.tier] / 12 : PRICES_EUR[s.tier];
  };
  const perDay: Record<string, number> = {};
  for (let i = 29; i >= 0; i--) perDay[since(i).slice(0, 10)] = 0;
  for (const p of pilots) {
    const d = new Date(p.created_at).toISOString().slice(0, 10);
    if (d in perDay) perDay[d]!++;
  }
  const signupBy = (list: AdminPilot[]) => ({ app: list.filter((p) => p.channel.signup === "app").length, web: list.filter((p) => p.channel.signup === "web").length, unknown: list.filter((p) => !p.channel.signup).length });
  const activeBy = (n: number) => {
    const app = pilots.filter((p) => seen(p.channel.app, n));
    return { app: app.length, web: pilots.filter((p) => seen(p.channel.web, n)).length, both: app.filter((p) => seen(p.channel.web, n)).length };
  };
  const confirmed = pilots.filter((p) => p.confirmed);
  const mails = new Map<string, { sent: number; withFlights: number }>();
  for (const p of pilots)
    for (const m of p.mails) {
      const x = mails.get(m.kind) ?? { sent: 0, withFlights: 0 };
      x.sent++;
      if (p.flights) x.withFlights++;
      mails.set(m.kind, x);
    }
  const month = signed(30);
  // a trial that is over ended in a subscription or not (a plan given by hand is neither)
  const paidOnce = pilots.filter((p) => p.stage === "paying" || p.stage === "canceled").length;
  const over = paidOnce + by("ended").length;
  return {
    pilots: pilots.length,
    signups7: signed(7).length,
    signupsPrev7: signed(14, 7).length,
    signups30: month.length,
    signupsPerDay: Object.entries(perDay).map(([date, n]) => ({ date, n })),
    paying: {
      total: paying.length,
      basic: paying.filter((p) => p.subscription?.tier === "basic").length,
      max: paying.filter((p) => p.subscription?.tier === "premium").length,
      stripe: paying.filter((p) => p.subscription?.source === "stripe").length,
      apple: paying.filter((p) => p.subscription?.source === "apple").length,
      google: paying.filter((p) => p.subscription?.source === "google").length,
    },
    mrr: Math.round(paying.reduce((s, p) => s + monthly(p), 0) * 100) / 100,
    trials: by("trial").length,
    trialsEnding7: pilots.filter((p) => p.flags.includes("trial_ending")).length,
    comped: by("comped").length,
    conversion: { over, paid: paidOnce },
    active7: active(7).length,
    active30: active(30).length,
    attention: FLAG_ORDER.map((flag) => {
      const list = pilots.filter((p) => p.flags.includes(flag));
      return { flag, n: list.length, who: list.slice(0, 3).map((p) => p.full_name || p.email || p.id.slice(0, 8)) };
    }).filter((a) => a.n > 0),
    /** the last 30 days' sign-ups, step by step */
    funnel: {
      signups: month.length,
      confirmed: month.filter((p) => p.confirmed).length,
      flights: month.filter((p) => p.confirmed && p.flights > 0).length,
      paying: month.filter((p) => p.confirmed && p.stage === "paying").length,
    },
    /** how many confirmed pilots use each part of Geardown */
    adoption: {
      of: confirmed.length,
      items: [
        { key: "flights", n: confirmed.filter((p) => p.flights > 0).length },
        { key: "documents", n: confirmed.filter((p) => p.documents > 0).length },
        { key: "roster", n: confirmed.filter((p) => p.roster).length },
        { key: "push", n: confirmed.filter((p) => p.push).length },
        { key: "roger", n: confirmed.filter((p) => p.roger > 0).length },
      ].sort((a, b) => b.n - a.n),
    },
    /** who turned e-mails off, the latest first */
    unsubscribed: pilots
      .flatMap((p) => (p.unsubscribed ? [{ id: p.id, who: p.full_name || p.email || p.id.slice(0, 8), ...p.unsubscribed }] : []))
      .sort((a, b) => b.at.localeCompare(a.at)),
    mails: MAIL_ORDER.filter((k) => mails.has(k)).map((kind) => ({ kind, ...mails.get(kind)! })),
    channels: { signups7: signupBy(signed(7)), signups30: signupBy(month), signupsAll: signupBy(pilots), active7: activeBy(7), active30: activeBy(30) },
  };
}
