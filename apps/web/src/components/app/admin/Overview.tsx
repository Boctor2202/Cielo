"use client";

import { AlertTriangle, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Card } from "@/components/app/ui";
import type { pilotFigures } from "@/lib/server/adminOverview";
import { BarList, DayBars, useDates, type PilotFilter } from "./shared";

interface Thresholds {
  year: number;
  webTotal: number;
  storeProceeds: number;
  unknownCountry: number;
  items: { key: "micro" | "vat" | "oss"; value: number; limit: number; limitMax: number | null; projected: number; ratio: number; level: "ok" | "warning" | "over" }[];
}
type Tally = { key: string; n: number }[];
export interface Overview extends ReturnType<typeof pilotFigures> {
  flights: number;
  revenue30: number;
  revenuePrev30: number;
  openReports: number;
  apiErrors7: { service: string; n: number }[];
  clicks: { appstore: number; signup: number; demo: number };
  thresholds: Thresholds;
  visitors: { perDay: { date: string; n: number }[]; today: number; yesterday: number; todaySources: Tally; d7: number; prev7: number; d30: number; sources: Tally; pages: Tally; countries: Tally };
}

/** A figure, small enough for two side by side on a phone. */
function Tile({ label, value, sub, onClick }: { label: string; value: ReactNode; sub?: ReactNode; onClick?: () => void }) {
  const Box = onClick ? "button" : "div";
  return (
    <Box type={onClick ? "button" : undefined} onClick={onClick} className={`card min-w-0 p-4 text-left ${onClick ? "transition hover:border-accent/50" : ""}`}>
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-1.5 truncate text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </Box>
  );
}

/** What needs the owner today; each line opens the pilots or the page concerned. */
function Attention({ d, openPilots, openTab }: { d: Overview; openPilots: (f: PilotFilter) => void; openTab: (t: "apis" | "reports") => void }) {
  const t = useTranslations("app.admin.overview.attention");
  const ta = useTranslations("app.admin.apis.name");
  const rows: { key: string; n: number; title: string; sub: string; go: () => void; urgent: boolean }[] = d.attention.map((a) => ({
    key: a.flag,
    n: a.n,
    title: t(`${a.flag}.title`),
    sub: a.who.join(", ") + (a.n > a.who.length ? "…" : ""),
    go: () => openPilots(a.flag),
    urgent: a.flag === "import_failed" || a.flag === "trial_ending",
  }));
  if (d.openReports) rows.unshift({ key: "reports", n: d.openReports, title: t("reports"), sub: t("reportsSub"), go: () => openTab("reports"), urgent: true });
  const errors = d.apiErrors7.reduce((s, e) => s + e.n, 0);
  if (errors) rows.push({ key: "api", n: errors, title: t("api"), sub: d.apiErrors7.map((e) => `${ta.has(e.service) ? ta(e.service) : e.service} ${e.n}`).join(" · "), go: () => openTab("apis"), urgent: false });
  return (
    <Card title={t("title")} pad={false}>
      {rows.length === 0 && <p className="p-5 text-sm text-muted">{t("none")}</p>}
      <ul>
        {rows.map((r) => (
          <li key={r.key} className="border-t border-border/50 first:border-0">
            <button type="button" onClick={r.go} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-2/40 sm:px-5">
              <span className={`num grid h-8 min-w-8 shrink-0 place-items-center rounded-lg px-1.5 text-sm font-semibold ${r.urgent ? "bg-warning/15 text-warning" : "bg-surface-2 text-text"}`}>{r.n}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{r.title}</span>
                <span className="block truncate text-xs text-muted">{r.sub}</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-muted" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function OverviewTab({ data, openPilots, openTab }: { data: Overview; openPilots: (f: PilotFilter) => void; openTab: (t: "apis" | "reports") => void }) {
  const t = useTranslations("app.admin.overview");
  const tm = useTranslations("app.admin.users.mail");
  const tu = useTranslations("app.admin.users");
  const { ago } = useDates();
  const locale = useLocale();
  const eur = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  const num = (n: number) => n.toLocaleString(locale);
  const pct = (n: number, of: number) => (of ? `${((n / of) * 100).toLocaleString(locale, { maximumFractionDigits: n / of < 0.1 ? 1 : 0 })} %` : "—");
  const country = (c: string) => {
    try {
      return new Intl.DisplayNames([locale], { type: "region" }).of(c) ?? c;
    } catch {
      return c;
    }
  };
  const alerts = data.thresholds.items.filter((i) => i.level !== "ok");
  const f = data.funnel;
  const c = data.channels;
  const channel = (key: string, label: string, a: number, w: number, extra: string) => (
    <tr key={key} className="border-t border-border/50">
      <td className="py-2 pr-2">{label}</td>
      <td className="num py-2 pr-2 text-right">{a}</td>
      <td className="num py-2 text-right">{w}</td>
      <td className="hidden py-2 pl-3 text-right text-xs text-muted sm:table-cell">{extra}</td>
    </tr>
  );
  return (
    <div className="space-y-4 sm:space-y-5">
      {alerts.map((a) => (
        <div key={a.key} className={`flex gap-2 rounded-2xl px-4 py-3 text-sm ${a.level === "over" ? "bg-warning/15 text-warning" : "bg-caution/15"}`}>
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden /> {t(`thresholds.alert.${a.key}`, { value: eur(a.value), limit: eur(a.limit), projected: eur(a.projected) })}
        </div>
      ))}
      <Attention d={data} openPilots={openPilots} openTab={openTab} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Tile label={t("visitorsToday")} value={num(data.visitors.today)} sub={t("visitorsTodaySub", { yesterday: num(data.visitors.yesterday), d7: num(data.visitors.d7) })} />
        <Tile label={t("revenue30")} value={eur(data.revenue30)} sub={t("revenueSub", { amount: eur(data.revenuePrev30) })} />
        <Tile label={t("mrr")} value={eur(data.mrr)} sub={t("mrrSub", { basic: data.paying.basic, max: data.paying.max })} />
        <Tile label={t("paying")} value={num(data.paying.total)} sub={t("sources", { stripe: data.paying.stripe, apple: data.paying.apple, google: data.paying.google })} onClick={() => openPilots("paying")} />
        <Tile label={t("conversion")} value={pct(data.conversion.paid, data.conversion.over)} sub={t("conversionSub", { paid: data.conversion.paid, over: data.conversion.over })} />
        <Tile label={t("signups7")} value={num(data.signups7)} sub={t("previous7", { n: num(data.signupsPrev7) })} />
        <Tile label={t("trials")} value={num(data.trials)} sub={t("trialsSub", { n: data.trialsEnding7 })} onClick={() => openPilots("trial")} />
        <Tile label={t("active7")} value={num(data.active7)} sub={t("activeSub", { d30: data.active30, all: data.pilots })} />
      </div>
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        <Card title={t("funnel.title")}>
          <BarList
            max={f.signups}
            items={[
              { key: "signups", label: t("funnel.signups"), n: f.signups, hint: t("funnel.signupsHint", { rate: pct(f.signups, data.visitors.d30), visitors: num(data.visitors.d30) }) },
              { key: "confirmed", label: t("funnel.confirmed"), n: f.confirmed, hint: t("funnel.of", { rate: pct(f.confirmed, f.signups) }) },
              { key: "flights", label: t("funnel.flights"), n: f.flights, hint: t("funnel.of", { rate: pct(f.flights, f.signups) }) },
              { key: "paying", label: t("funnel.paying"), n: f.paying, hint: t("funnel.of", { rate: pct(f.paying, f.signups) }) },
            ]}
          />
          <p className="mt-4 text-xs text-muted">{t("funnel.note")}</p>
        </Card>
        <Card title={t("adoption.title")}>
          <BarList max={data.adoption.of} items={data.adoption.items.map((i) => ({ key: i.key, label: t(`adoption.${i.key}`), n: i.n, value: `${i.n} · ${pct(i.n, data.adoption.of)}` }))} />
          <p className="mt-4 text-xs text-muted">{t("adoption.note", { n: data.adoption.of, flights: num(data.flights) })}</p>
        </Card>
        <Card title={t("signupsChart")}>
          <DayBars data={data.signupsPerDay} label={t("signupsChart")} total={t("total30", { n: num(data.signups30) })} />
        </Card>
        <Card title={t("visitors.title")}>
          <DayBars data={data.visitors.perDay} label={t("visitors.title")} total={t("visitors.total", { n: num(data.visitors.d30), today: num(data.visitors.today) })} />
          {data.visitors.todaySources.length > 0 && (
            <p className="mt-3 text-xs text-muted">
              {t("visitors.todayFrom")} {data.visitors.todaySources.map((s) => `${s.key === "direct" ? t("visitors.direct") : s.key === "ads" ? "Google Ads" : s.key} ${num(s.n)}`).join(" · ")}
            </p>
          )}
        </Card>
        <Card title={t("visitors.sources")}>
          <BarList items={data.visitors.sources.map((s) => ({ ...s, label: s.key === "direct" ? t("visitors.direct") : s.key }))} />
        </Card>
        <Card title={t("visitors.countries")}>
          <BarList items={data.visitors.countries.map((s) => ({ ...s, label: country(s.key) }))} />
        </Card>
        <Card title={t("visitors.pages")}>
          <BarList items={data.visitors.pages.map((s) => ({ ...s, label: s.key }))} />
        </Card>
        <Card title={t("clicks.title")}>
          <BarList items={(["appstore", "signup", "demo"] as const).map((k) => ({ key: k, label: t(`clicks.${k}`), n: data.clicks[k], hint: t("clicks.rate", { n: pct(data.clicks[k], data.visitors.d30).replace(" %", "") }) }))} />
          <p className="mt-4 text-xs text-muted">{t("clicks.note")}</p>
        </Card>
        <Card title={t("mails.title")}>
          <BarList items={data.mails.map((m) => ({ key: m.kind, label: tm(m.kind), n: m.sent, hint: t("mails.withFlights", { n: m.withFlights }) }))} />
          <p className="mt-4 text-xs text-muted">{t("mails.note")}</p>
        </Card>
        <Card title={t("unsubscribed.title")}>
          {data.unsubscribed.length === 0 ? (
            <p className="text-sm text-muted">{t("unsubscribed.none")}</p>
          ) : (
            <>
              <p className="text-sm">{t("unsubscribed.count", { n: data.unsubscribed.length, rate: pct(data.unsubscribed.length, data.pilots) })}</p>
              <ul className="mt-3">
                {data.unsubscribed.slice(0, 8).map((u) => (
                  <li key={u.id} className="flex items-baseline justify-between gap-3 border-t border-border/50 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate">{u.who}</span>
                      <span className="block text-xs text-muted">{[u.tips && tu("off.tips"), u.documents && tu("off.documents")].filter(Boolean).join(", ")}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">{ago(u.at)}</span>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn-secondary mt-3 min-h-11 sm:min-h-9" onClick={() => openPilots("unsubscribed")}>{t("unsubscribed.open")}</button>
            </>
          )}
          <p className="mt-4 text-xs text-muted">{t("unsubscribed.note")}</p>
        </Card>
        <Card title={t("channels.title")}>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted">
                <th className="pb-2" />
                <th className="pb-2 pr-2 text-right font-medium">{t("channels.app")}</th>
                <th className="pb-2 text-right font-medium">{t("channels.web")}</th>
                <th className="hidden pb-2 sm:table-cell" />
              </tr>
            </thead>
            <tbody>
              {(["signups7", "signups30", "signupsAll"] as const).map((k) => channel(k, t(`channels.${k}`), c[k].app, c[k].web, c[k].unknown ? t("channels.unknown", { n: c[k].unknown }) : ""))}
              {(["active7", "active30"] as const).map((k) => channel(k, t(`channels.${k}`), c[k].app, c[k].web, t("channels.both", { n: c[k].both })))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted">{t("channels.note")}</p>
        </Card>
      </div>
      <p className="px-1 text-xs text-muted">{t("visitors.note")}</p>
      <ThresholdsCard data={data.thresholds} eur={eur} />
    </div>
  );
}

function ThresholdsCard({ data, eur }: { data: Thresholds; eur: (n: number) => string }) {
  const t = useTranslations("app.admin.overview.thresholds");
  return (
    <Card title={t("title", { year: data.year })}>
      <div className="space-y-5">
        {data.items.map((i) => (
          <div key={i.key}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
              <span className="font-medium">{t(`${i.key}.label`)}</span>
              <span className="num">
                {eur(i.value)} <span className="text-muted">/ {eur(i.limit)}{i.limitMax ? ` (${t("tolerance", { max: eur(i.limitMax) })})` : ""}</span>
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2">
              <div className={`h-full rounded-full ${i.level === "over" ? "bg-warning" : i.level === "warning" ? "bg-caution" : "bg-accent"}`} style={{ width: `${Math.min(100, i.ratio * 100)}%` }} />
            </div>
            <p className="mt-1 text-xs text-muted">
              {t(`${i.key}.help`)} · {t("projected", { amount: eur(i.projected) })}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-5 text-xs text-muted">
        {t("detail", { web: eur(data.webTotal), stores: eur(data.storeProceeds) })}
        {data.unknownCountry > 0 ? ` ${t("unknownCountry", { amount: eur(data.unknownCountry) })}` : ""} {t("disclaimer")}
      </p>
    </Card>
  );
}
