"use client";

import { NO_COUNT_KEY } from "@/components/marketing/VisitBeacon";
import { Check, Loader2, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { OverviewTab, type Overview } from "@/components/app/admin/Overview";
import { Chips, DayBars, useApi, type PilotFilter } from "@/components/app/admin/shared";
import { UsersTab } from "@/components/app/admin/Users";
import { Card, PageTitle, Readout, Segmented } from "@/components/app/ui";
import { useCloud } from "@/lib/cloud";
import { apiFetch } from "@/lib/report";
import type { AdminPilot } from "@/lib/server/adminPilots";

type Tab = "overview" | "users" | "apis" | "reports" | "platform";

interface Report {
  id: string;
  created_at: string;
  updated_at: string;
  kind: "bug" | "idea" | "error";
  message: string;
  page?: string;
  platform?: string;
  app_version?: string;
  user_agent?: string;
  context?: Record<string, unknown>;
  status: "new" | "in_progress" | "resolved" | "ignored";
  occurrences: number;
  reporter?: { email?: string; full_name?: string } | null;
}

/** Back office, for the accounts listed in ADMIN_USER_IDS (checked by every /api/admin route). */
export default function AdminPage() {
  const t = useTranslations("app.admin");
  const cloud = useCloud();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  // this browser is the admin's: its visits of the website are not counted
  useEffect(() => {
    if (!allowed) return;
    try {
      localStorage.setItem(NO_COUNT_KEY, "1");
    } catch {}
  }, [allowed]);

  useEffect(() => {
    if (!cloud.session) return setAllowed(false);
    apiFetch("/api/admin/me")
      .then((r) => setAllowed(r.ok))
      .catch(() => setAllowed(false));
  }, [cloud.session]);

  if (allowed === null) return <p className="text-muted">…</p>;
  if (!allowed)
    return (
      <Card className="mx-auto mt-10 max-w-md text-center">
        <ShieldCheck className="mx-auto text-muted" size={32} />
        <p className="mt-3 text-sm text-muted">{t("denied")}</p>
      </Card>
    );
  return <Office />;
}

function Office() {
  const t = useTranslations("app.admin");
  const [tab, setTab] = useState<Tab>("overview");
  const [filter, setFilter] = useState<PilotFilter>("all");
  // both are read once for the whole page: the tabs' counts and the lists behind them agree
  const overview = useApi<Overview>("/api/admin/overview");
  const users = useApi<{ users: AdminPilot[]; adminsHidden: number }>("/api/admin/users");
  const go = (to: Tab) => {
    setTab(to);
    window.scrollTo({ top: 0 });
  };
  const d = overview.data;
  return (
    <>
      <PageTitle title={t("title")} subtitle={t("subtitle")} />
      <div className="mb-4 flex items-start gap-2 sm:mb-5">
        <div className="min-w-0 flex-1">
          <Chips
            value={tab}
            onChange={go}
            label={t("title")}
            options={[
              { value: "overview", label: t("tabs.overview") },
              { value: "users", label: t("tabs.users"), n: d?.pilots },
              { value: "reports", label: t("tabs.reports"), n: d?.openReports || undefined, alert: true },
              { value: "apis", label: t("tabs.apis") },
              { value: "platform", label: t("tabs.platform") },
            ]}
          />
        </div>
        {(tab === "overview" || tab === "users") && (
          <button
            type="button"
            className="btn btn-ghost min-h-11 shrink-0 sm:min-h-9"
            aria-label={t("refresh")}
            title={t("refresh")}
            onClick={() => {
              overview.reload();
              users.reload();
            }}
          >
            <RefreshCw size={16} />
          </button>
        )}
      </div>
      {tab === "overview" &&
        (overview.error ? (
          <p className="text-warning">{t("overview.error")}</p>
        ) : d ? (
          <OverviewTab
            data={d}
            openPilots={(f) => {
              setFilter(f);
              go("users");
            }}
            openTab={go}
          />
        ) : (
          <Loader2 className="animate-spin text-muted" />
        ))}
      {tab === "users" && (
        <UsersTab
          {...users}
          reload={() => {
            users.reload();
            overview.reload();
          }}
          filter={filter}
          setFilter={setFilter}
        />
      )}
      {tab === "apis" && <ApisTab />}
      {tab === "reports" && <ReportsTab />}
      {tab === "platform" && <PlatformTab />}
    </>
  );
}

interface Usage {
  ready: boolean;
  reason?: string;
  since: string | null;
  services: { service: string; calls: number; callsToday: number; errors: number; input: number; output: number; costUsd: number; actual: boolean; projectedUsd: number; lastMonthUsd: number; lastMonthCalls: number; ops: { op: string; calls: number; errors: number; input: number; output: number; costUsd: number }[]; quota: { perDay?: number; perMonth?: number } | null }[];
  perDay: { date: string; calls: number; costUsd: number }[];
  fixed: { key: string; usd: number }[];
  totals: { variableUsd: number; projectedUsd: number; lastMonthUsd: number; fixedUsd: number };
}

function ApisTab() {
  const t = useTranslations("app.admin.apis");
  const locale = useLocale();
  const { data, error, reload } = useApi<Usage>("/api/admin/usage");
  const [open, setOpen] = useState<string | null>(null);
  const usd = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: n > 0 && n < 1 ? 3 : 2 }).format(n);
  const num = (n: number) => Math.round(n).toLocaleString(locale);
  const tok = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString(locale, { maximumFractionDigits: 1 })} M` : n >= 1e3 ? `${(n / 1e3).toLocaleString(locale, { maximumFractionDigits: 0 })} k` : String(n));
  const Ops = ({ s }: { s: Usage["services"][number] }) => (
    <ul className="space-y-1 text-xs">
      {s.ops.map((o) => (
        <li key={o.op} className="flex justify-between gap-3">
          <span>{t.has(`op.${o.op}`) ? t(`op.${o.op}`) : o.op}</span>
          <span className="num text-muted">
            {num(o.calls)} {t("callsShort")}
            {o.errors ? ` · ${num(o.errors)} ${t("errorsShort")}` : ""}
            {o.input ? ` · ${tok(o.input)} / ${tok(o.output)} tokens · ${usd(o.costUsd)}` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
  if (error) return <p className="text-warning">{t("error")}</p>;
  if (!data) return <Loader2 className="animate-spin text-muted" />;
  if (!data.ready) return <Card><p className="text-sm text-muted">{t("notReady")}</p></Card>;
  const calls = data.services.reduce((s, x) => s + x.calls, 0);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Readout label={t("month")} value={usd(data.totals.variableUsd)} sub={t("monthSub")} />
        <Readout label={t("projected")} value={usd(data.totals.projectedUsd)} sub={t("projectedSub", { fixed: usd(data.totals.fixedUsd) })} level="caution" />
        <Readout label={t("lastMonth")} value={usd(data.totals.lastMonthUsd)} sub={t("lastMonthSub")} level="neutral" />
        <Readout label={t("calls")} value={num(calls)} sub={data.since ? t("countedSince", { date: new Date(data.since).toLocaleDateString(locale) }) : t("noData")} level="neutral" />
      </div>
      <Card title={t("chart")}>
        <DayBars data={data.perDay.map((d) => ({ date: d.date, n: d.calls, extra: usd(d.costUsd) }))} label={t("chart")} total={`${num(data.perDay.reduce((s, d) => s + d.calls, 0))} ${t("callsShort")}`} />
      </Card>
      <Card pad={false}>
        <div className="flex items-center justify-between p-4">
          <h2 className="font-semibold">{t("services")}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={reload}><RefreshCw size={14} /></button>
        </div>
        {/* on a phone: one service a line, its detail once touched */}
        <ul className="md:hidden">
          {data.services.map((s) => (
            <li key={s.service} className="border-t border-border/50">
              <button type="button" aria-expanded={open === s.service} onClick={() => setOpen(open === s.service ? null : s.service)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 px-4 py-3 text-left">
                <span className="text-sm font-medium">{t(`name.${s.service}`)}</span>
                <span className="num text-sm font-semibold">{usd(s.costUsd)}</span>
                <span className="text-xs text-muted">
                  {num(s.calls)} {t("callsShort")} · {t("today").toLowerCase()} {num(s.callsToday)}
                </span>
                <span className={`text-right text-xs ${s.errors ? "text-warning" : "text-muted"}`}>
                  {num(s.errors)} {t("errorsShort")}
                </span>
              </button>
              {open === s.service && (
                <div className="space-y-2 bg-surface-2/30 px-4 py-3 text-xs">
                  <p className="text-muted">{t(`what.${s.service}`)}</p>
                  <p>
                    {t("projection")} : <span className="num">{usd(s.projectedUsd)}</span> · {t("prev")} : <span className="num">{usd(s.lastMonthUsd)}</span>
                  </p>
                  {s.quota && <p className="text-muted">{s.quota.perDay ? t("quotaDay", { n: num(s.callsToday), max: num(s.quota.perDay) }) : t("quotaMonth", { n: num(s.calls), max: num(s.quota.perMonth ?? 0) })}</p>}
                  {s.ops.length > 0 && <Ops s={s} />}
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-left text-muted">
                <th className="px-4 py-2 font-medium">{t("service")}</th>
                <th className="px-4 py-2 text-right font-medium">{t("callsMonth")}</th>
                <th className="px-4 py-2 text-right font-medium">{t("today")}</th>
                <th className="px-4 py-2 text-right font-medium">{t("errors")}</th>
                <th className="px-4 py-2 text-right font-medium">{t("cost")}</th>
                <th className="px-4 py-2 text-right font-medium">{t("projection")}</th>
                <th className="px-4 py-2 text-right font-medium">{t("prev")}</th>
              </tr>
            </thead>
            <tbody>
              {data.services.map((s) => {
                const quota = s.quota?.perDay ? s.callsToday / s.quota.perDay : s.quota?.perMonth ? s.calls / s.quota.perMonth : 0;
                return (
                  <Fragment key={s.service}>
                    <tr className="cursor-pointer border-t border-border/50 hover:bg-surface-2/40" onClick={() => setOpen(open === s.service ? null : s.service)}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium">{t(`name.${s.service}`)}</p>
                        <p className="text-[11px] text-muted">
                          {t(`what.${s.service}`)}
                          {s.service === "anthropic" && s.input ? ` · ${t("tokens", { in: tok(s.input), out: tok(s.output) })}` : ""}
                        </p>
                        {s.quota && (
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-surface-2">
                              <div className={`h-full rounded-full ${quota > 0.9 ? "bg-warning" : quota > 0.6 ? "bg-caution" : "bg-accent"}`} style={{ width: `${Math.min(100, quota * 100)}%` }} />
                            </div>
                            <span className="text-[11px] text-muted">{s.quota.perDay ? t("quotaDay", { n: num(s.callsToday), max: num(s.quota.perDay) }) : t("quotaMonth", { n: num(s.calls), max: num(s.quota.perMonth ?? 0) })}</span>
                          </div>
                        )}
                      </td>
                      <td className="num px-4 py-2.5 text-right">{num(s.calls)}</td>
                      <td className="num px-4 py-2.5 text-right">{num(s.callsToday)}</td>
                      <td className={`num px-4 py-2.5 text-right ${s.errors ? "text-warning" : "text-muted"}`}>{num(s.errors)}</td>
                      <td className="num px-4 py-2.5 text-right font-semibold">
                        {usd(s.costUsd)}
                        <p className="text-[10px] font-normal text-muted">{s.actual ? t("actual") : t(`basis.${s.service}`)}</p>
                      </td>
                      <td className="num px-4 py-2.5 text-right">{usd(s.projectedUsd)}</td>
                      <td className="num px-4 py-2.5 text-right text-muted">{usd(s.lastMonthUsd)}</td>
                    </tr>
                    {open === s.service && s.ops.length > 0 && (
                      <tr className="bg-surface-2/30">
                        <td colSpan={7} className="px-4 py-2">
                          <Ops s={s} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title={t("fixedTitle")}>
        <ul className="space-y-2 text-sm">
          {data.fixed.map((f) => (
            <li key={f.key} className="flex justify-between gap-3">
              <span>{t(`fixed.${f.key}`)}</span>
              <span className="num">{t("perMonth", { amount: usd(f.usd) })}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted">{t("disclaimer")}</p>
      </Card>
    </div>
  );
}

function ReportsTab() {
  const t = useTranslations("app.admin.reports");
  const locale = useLocale();
  const [scope, setScope] = useState<"open" | "all">("open");
  const [kind, setKind] = useState<"" | "bug" | "idea" | "error">("");
  const { data, error, reload } = useApi<{ items: Report[] }>(`/api/admin/feedback?status=${scope}${kind ? `&kind=${kind}` : ""}`);
  const [open, setOpen] = useState<string | null>(null);
  const setStatus = async (r: Report, status: Report["status"]) => {
    await apiFetch("/api/admin/feedback", { method: "PATCH", body: JSON.stringify({ id: r.id, status }) });
    reload();
  };
  const kinds = useMemo(() => ({ bug: "🐞", idea: "💡", error: "⚠️" }), []);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented value={scope} onChange={setScope} options={[{ value: "open", label: t("open") }, { value: "all", label: t("all") }]} />
        <select className="input !w-auto" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="">{t("allKinds")}</option>
          <option value="bug">{t("kind.bug")}</option>
          <option value="idea">{t("kind.idea")}</option>
          <option value="error">{t("kind.error")}</option>
        </select>
        <button type="button" className="btn btn-ghost btn-sm" onClick={reload}><RefreshCw size={14} /></button>
      </div>
      {error && <p className="text-warning">{t("error")}</p>}
      {!data && !error && <Loader2 className="animate-spin text-muted" />}
      {data?.items.length === 0 && <Card><p className="text-sm text-muted">{t("none")}</p></Card>}
      {data?.items.map((r) => (
        <Card key={r.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(open === r.id ? null : r.id)}>
              <p className="text-xs text-muted">
                {kinds[r.kind]} {t(`kind.${r.kind}`)} · {new Date(r.updated_at).toLocaleString(locale)} · {r.platform}
                {r.occurrences > 1 ? ` · ×${r.occurrences}` : ""} · {r.reporter?.email ?? t("anonymous")}
              </p>
              <p className={`mt-1 whitespace-pre-wrap [overflow-wrap:anywhere] ${open === r.id ? "" : "line-clamp-3"}`}>{r.message}</p>
              {r.page && <p className="num mt-1 break-all text-xs text-muted">{r.page}</p>}
            </button>
            <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${r.status === "new" ? "bg-warning/15 text-warning" : r.status === "in_progress" ? "bg-caution/15 text-caution" : "bg-surface-2 text-muted"}`}>{t(`status.${r.status}`)}</span>
              {r.status !== "in_progress" && r.status !== "resolved" && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStatus(r, "in_progress")}>{t("take")}</button>}
              {r.status !== "resolved" && <button type="button" className="btn btn-primary btn-sm" onClick={() => setStatus(r, "resolved")}><Check size={14} /> {t("resolve")}</button>}
              {r.status === "new" && <button type="button" className="btn btn-ghost btn-sm" title={t("ignore")} onClick={() => setStatus(r, "ignored")}><X size={14} /></button>}
            </div>
          </div>
          {open === r.id && (
            <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-surface-2/60 p-3 text-[11px] leading-relaxed">{JSON.stringify({ version: r.app_version, userAgent: r.user_agent, ...r.context }, null, 2)}</pre>
          )}
        </Card>
      ))}
    </div>
  );
}

function PlatformTab() {
  const t = useTranslations("app.admin.platform");
  const { data, error, reload } = useApi<{ flags: Record<string, boolean>; services: { key: string; ok: boolean; note?: string }[] }>("/api/admin/flags");
  const toggle = async (key: string, enabled: boolean) => {
    await apiFetch("/api/admin/flags", { method: "PUT", body: JSON.stringify({ key, enabled }) });
    reload();
  };
  if (error) return <p className="text-warning">{t("error")}</p>;
  if (!data) return <Loader2 className="animate-spin text-muted" />;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title={t("features")}>
        <p className="mb-4 text-xs text-muted">{t("featuresHelp")}</p>
        <ul className="space-y-3">
          {Object.entries(data.flags).map(([k, on]) => (
            <li key={k} className="flex items-center justify-between gap-3">
              <span>
                {t(`flag.${k}`)}
                {t.has(`flagHint.${k}`) && <span className="block text-xs text-muted">{t(`flagHint.${k}`)}</span>}
              </span>
              <button type="button" role="switch" aria-checked={on} onClick={() => toggle(k, !on)} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-accent" : "bg-surface-2"}`}>
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <AdsbCheck />
      <Card title={t("services")}>
        <ul className="space-y-2.5 text-sm">
          {data.services.map((s) => (
            <li key={s.key} className="flex items-center justify-between gap-3">
              <span>{t(`service.${s.key}`)}</span>
              <span className={`text-xs font-semibold ${s.ok ? "text-success" : "text-caution"}`}>{s.ok ? (s.note ?? t("ok")) : (s.note ?? t("missing"))}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted">{t("servicesHelp")}</p>
      </Card>
    </div>
  );
}

/** Which open aircraft database knows a registration (for an aircraft the ADS-B lookup cannot find). */
function AdsbCheck() {
  const t = useTranslations("app.admin.platform.adsb");
  const [reg, setReg] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ source: string; hex: string | null; error?: string; ms: number }[] | null>(null);
  const [extra, setExtra] = useState<{ adsb: unknown; fa: unknown; openaip: unknown } | null>(null);
  const [withFa, setWithFa] = useState(false);
  const run = async () => {
    setBusy(true);
    setRes(null);
    setExtra(null);
    const r = await apiFetch(`/api/admin/adsb-check?reg=${encodeURIComponent(reg.trim())}${withFa ? "&fa=1" : ""}`).catch(() => null);
    const d = r?.ok ? ((await r.json()) as { sources: NonNullable<typeof res>; adsb: unknown; fa: unknown; openaip: unknown }) : null;
    setRes(d?.sources ?? []);
    if (d) setExtra({ adsb: d.adsb, fa: d.fa, openaip: d.openaip });
    setBusy(false);
  };
  return (
    <Card title={t("title")} className="lg:col-span-2">
      <p className="mb-3 text-xs text-muted">{t("help")}</p>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => (e.preventDefault(), void run())}>
        <input className="input num !w-40 uppercase" placeholder="9H-AST" value={reg} onChange={(e) => setReg(e.target.value.toUpperCase())} />
        <button type="submit" className="btn btn-secondary" disabled={busy || reg.trim().length < 3}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />} {t("check")}</button>
        <label className="flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={withFa} onChange={(e) => setWithFa(e.target.checked)} /> {t("withFa")}
        </label>
      </form>
      {res && (
        <ul className="mt-4 space-y-1.5 text-sm">
          {res.length === 0 && <li className="text-warning">{t("error")}</li>}
          {res.map((s) => (
            <li key={s.source} className="flex justify-between gap-3">
              <span>{s.source}</span>
              <span className={`num text-xs ${s.hex ? "font-semibold text-success" : "text-muted"}`}>{s.hex ? s.hex.toUpperCase() : s.error ? `${t("failed")} (${s.error})` : t("unknown")} · {s.ms} ms</span>
            </li>
          ))}
        </ul>
      )}
      {extra && (
        <pre className="mt-4 max-h-80 overflow-auto rounded-lg bg-surface-2/60 p-3 text-[11px] leading-relaxed">{JSON.stringify({ openaip: extra.openaip, adsbTodayYesterday: extra.adsb, flightaware: extra.fa }, null, 2)}</pre>
      )}
    </Card>
  );
}
