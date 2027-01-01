"use client";

import { ChevronDown, Copy, Eye, Loader2, Mail, Search } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Card } from "@/components/app/ui";
import { apiFetch } from "@/lib/report";
import type { AdminPilot } from "@/lib/server/adminPilots";
import { Chips, useDates, type PilotFilter, type Stage } from "./shared";

type Grant = "basic" | "premium" | "free" | "test" | "untest";
type Sort = "newest" | "activity" | "trialEnd" | "flights";
const FLAGS = ["import_failed", "trial_ending", "empty", "unconfirmed"] as const;
const STAGES = ["trial", "paying", "ended", "canceled", "comped"] as const;
const isFlag = (f: PilotFilter): f is (typeof FLAGS)[number] => (FLAGS as readonly string[]).includes(f);
const matches = (u: AdminPilot, f: PilotFilter) => f === "all" || (f === "unsubscribed" ? !!u.unsubscribed : isFlag(f) ? u.flags.includes(f) : u.stage === f);

function StageBadge({ stage }: { stage: Stage }) {
  const t = useTranslations("app.admin.users.stage");
  const tone = { paying: "bg-accent/15 text-accent", trial: "bg-chart-2/15 text-chart-2", ended: "bg-surface-2 text-muted", canceled: "bg-warning/15 text-warning", comped: "bg-caution/15 text-caution" }[stage];
  return <span className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}>{t(stage)}</span>;
}

function PlanAction({ u, busy, grant }: { u: AdminPilot; busy: boolean; grant: (u: AdminPilot, tier: Grant) => void }) {
  const t = useTranslations("app.admin.users");
  const tp = useTranslations("app.plans");
  return (
    <select className="input !min-h-11 !w-auto !py-1 text-sm sm:!min-h-9" value="" disabled={busy} onChange={(e) => e.target.value && grant(u, e.target.value as Grant)} aria-label={t("action")}>
      <option value="">{t("action")}</option>
      <option value="premium">{t("grant", { plan: tp("premium") })}</option>
      <option value="basic">{t("grant", { plan: tp("basic") })}</option>
      <option value="free">{t("revoke")}</option>
      {u.test ? <option value="untest">{t("untest")}</option> : <option value="test">{t("markTest")}</option>}
    </select>
  );
}

/** One pilot: the essentials on a line (two on a phone), everything else once opened. */
function PilotRow({ u, actions }: { u: AdminPilot; actions: ReactNode }) {
  const t = useTranslations("app.admin.users");
  const tp = useTranslations("app.plans");
  const locale = useLocale();
  const { date, ago } = useDates();
  const [open, setOpen] = useState(false);
  const l = u.imports?.last;
  const importText = l ? [t(`imports.${l.step}`), l.file_type, l.error].filter(Boolean).join(" · ") : null;
  const due =
    u.stage === "trial" && u.trialEndsAt ? t("trialEndsIn", { when: ago(u.trialEndsAt) })
    : u.stage === "paying" && u.renewsAt ? `${u.subscription?.status === "canceling" ? t("endsOn") : t("renews")} ${date(u.renewsAt)}`
    : u.stage === "ended" && u.trialEndsAt ? t("trialEnded", { date: date(u.trialEndsAt) })
    : u.stage === "comped" ? (u.subscription_expires_at ? t("until", { date: date(u.subscription_expires_at) }) : t("noEnd"))
    : u.stage === "canceled" && u.subscription && t.has(`status.${u.subscription.status}`) ? t(`status.${u.subscription.status}`)
    : null;
  const field = (label: string, value: ReactNode) => (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-sm">{value}</dd>
    </div>
  );
  const plan = u.stage === "paying" || u.stage === "comped" ? tp(u.subscription_tier as "basic" | "premium" | "free") : null;
  return (
    <li className="border-t border-border/50">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 text-left transition-colors hover:bg-surface-2/40 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,.8fr)_20px] md:px-5">
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{u.full_name || u.email || "—"}</span>
          {u.full_name && <span className="block truncate text-xs text-muted">{u.email}</span>}
        </span>
        <span className="flex items-center gap-2 md:hidden">
          <StageBadge stage={u.stage} />
          <ChevronDown size={16} className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </span>
        <span className="col-span-2 min-w-0 text-xs md:col-span-1">
          <span className="hidden md:block">
            <StageBadge stage={u.stage} /> {plan && <span className="ml-1 text-muted">{plan}</span>}
          </span>
          {due && <span className={`md:mt-1 md:block ${u.flags.includes("trial_ending") ? "font-medium text-warning" : "text-muted"}`}>{due}</span>}
        </span>
        <span className="col-span-2 min-w-0 text-xs md:col-span-1">
          <span className="text-sm">{u.confirmed ? t("nFlights", { n: u.flights }) : <span className="text-warning">{t("notConfirmed")}</span>}</span>
          {importText && !(u.flights && l?.step === "done") && <span className={`block ${l?.step === "error" ? "text-warning" : "text-muted"}`}>{importText}</span>}
        </span>
        <span className="col-span-2 text-xs text-muted md:col-span-1">
          <span className="md:hidden">{t("seen")} </span>
          {u.lastActivity ? ago(u.lastActivity) : t("never")}
        </span>
        <ChevronDown size={16} className={`hidden text-muted transition-transform md:block ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="bg-surface-2/30 px-4 py-4 md:px-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 md:grid-cols-4">
            {field(t("signedUp"), `${date(u.created_at)}${u.channel.signup ? ` · ${t(`channel.${u.channel.signup}`)}` : ""}`)}
            {field(t("lastUse"), u.channel.app || u.channel.web ? <>{u.channel.app && <span className="block">{t("channel.usedApp", { ago: ago(u.channel.app) })}</span>}{u.channel.web && <span className="block">{t("channel.usedWeb", { ago: ago(u.channel.web) })}</span>}</> : ago(u.lastActivity))}
            {field(t("import"), l ? <>{importText}<span className="block text-xs text-muted">{ago(l.created_at)} · {t("imports.tries", { n: u.imports!.tries })}</span></> : t("noImport"))}
            {field(t("plan"), u.subscription ? `${tp(u.subscription.tier as "basic" | "premium")} · ${t(`source.${u.subscription.source}`)} · ${u.subscription.yearly ? t("yearly") : t("monthly")}` : plan ? `${plan} · ${t("comped")}` : u.stage === "trial" ? t("noCard") : "—")}
            {field(t("uses"), [u.roster && t("roster"), u.documents > 0 && t("documents", { n: u.documents }), u.push && t("push"), u.roger > 0 && t("roger", { n: u.roger })].filter(Boolean).join(" · ") || t("nothingElse"))}
            {field(t("language"), u.locale ? (new Intl.DisplayNames([locale], { type: "language" }).of(u.locale) ?? u.locale) : "—")}
            <div className="col-span-2 min-w-0">
              <dt className="text-xs text-muted">{t("mails")}</dt>
              <dd className="mt-0.5 text-sm">
                {u.mails.length ? u.mails.map((m) => <span key={m.kind} className="block">{t(`mail.${m.kind}`)} <span className="text-muted">· {ago(m.at)}</span></span>) : t("noMail")}
                {u.unsubscribed && (
                  <span className="block text-xs text-warning">
                    {t("unsubscribed")} {[u.unsubscribed.tips && t("off.tips"), u.unsubscribed.documents && t("off.documents")].filter(Boolean).join(", ")} · {ago(u.unsubscribed.at)}
                  </span>
                )}
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {u.email && !u.test && (
              <a className="btn btn-secondary min-h-11 sm:min-h-9" href={`mailto:${u.email}`}>
                <Mail size={14} /> {t("write")}
              </a>
            )}
            {actions}
          </div>
        </div>
      )}
    </li>
  );
}

export function UsersTab({ data, error, reload, filter, setFilter }: { data: { users: AdminPilot[]; adminsHidden: number } | null; error: boolean; reload: () => void; filter: PilotFilter; setFilter: (f: PilotFilter) => void }) {
  const t = useTranslations("app.admin.users");
  const tp = useTranslations("app.plans");
  const locale = useLocale();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [busy, setBusy] = useState<string | null>(null);
  const [viewLink, setViewLink] = useState<{ who: string; link: string } | null>(null);
  const grant = async (u: AdminPilot, tier: Grant) => {
    if ((tier === "basic" || tier === "premium") && !confirm(t("confirmGrant", { plan: tp(tier), who: u.email ?? u.id }))) return;
    if (tier === "free" && !confirm(t("confirmRevoke", { who: u.email ?? u.id }))) return;
    setBusy(u.id);
    const mark = tier === "test" || tier === "untest";
    const r = await apiFetch("/api/admin/users", { method: "POST", body: JSON.stringify(mark ? { pilotId: u.id, test: tier === "test" } : { pilotId: u.id, tier }) }).catch(() => null);
    if (!r?.ok) alert(t("saveError"));
    setBusy(null);
    reload();
  };
  const openAs = async (u: AdminPilot) => {
    setBusy(u.id);
    const r = await apiFetch("/api/admin/users", { method: "POST", body: JSON.stringify({ pilotId: u.id, signIn: true, locale }) }).catch(() => null);
    setBusy(null);
    const j = r?.ok ? ((await r.json()) as { link: string }) : null;
    if (!j?.link) return alert(t("viewError"));
    await navigator.clipboard?.writeText(j.link).catch(() => null);
    setViewLink({ who: u.full_name || u.email || u.id, link: j.link });
  };
  const real = useMemo(() => (data?.users ?? []).filter((u) => !u.test), [data]);
  const tests = useMemo(() => (data?.users ?? []).filter((u) => u.test), [data]);
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase();
    const time = (s?: string | null) => (s ? Date.parse(s) : 0);
    const by: Record<Sort, (a: AdminPilot, b: AdminPilot) => number> = {
      newest: (a, b) => time(b.created_at) - time(a.created_at),
      activity: (a, b) => time(b.lastActivity) - time(a.lastActivity),
      // the trials still running first, the nearest end on top
      trialEnd: (a, b) => (a.stage === "trial" && a.trialEndsAt ? time(a.trialEndsAt) : Infinity) - (b.stage === "trial" && b.trialEndsAt ? time(b.trialEndsAt) : Infinity) || time(b.created_at) - time(a.created_at),
      flights: (a, b) => b.flights - a.flights,
    };
    return real.filter((u) => matches(u, filter) && (!words || `${u.full_name ?? ""} ${u.email ?? ""}`.toLowerCase().includes(words))).sort(by[sort]);
  }, [real, filter, q, sort]);
  const count = (f: PilotFilter) => real.filter((u) => matches(u, f)).length;
  if (error) return <p className="text-warning">{t("error")}</p>;
  if (!data) return <Loader2 className="animate-spin text-muted" />;
  const options = [
    { value: "all" as PilotFilter, label: t("all"), n: real.length },
    ...FLAGS.map((f) => ({ value: f as PilotFilter, label: t(`flag.${f}`), n: count(f), alert: f === "import_failed" || f === "trial_ending" })),
    ...STAGES.map((s) => ({ value: s as PilotFilter, label: t(`stage.${s}`), n: count(s) })),
    { value: "unsubscribed" as PilotFilter, label: t("flag.unsubscribed"), n: count("unsubscribed") },
  ].filter((o) => o.n > 0 || o.value === "all" || o.value === filter);
  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input type="search" className="input !min-h-11 !pl-9 !text-base sm:!text-sm" placeholder={t("search")} aria-label={t("search")} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input !min-h-11 !text-base sm:!w-auto sm:!text-sm" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={t("sort.label")}>
          {(["newest", "activity", "trialEnd", "flights"] as const).map((s) => <option key={s} value={s}>{t(`sort.${s}`)}</option>)}
        </select>
      </div>
      <Chips value={filter} onChange={setFilter} options={options} label={t("filter")} />
      <Card pad={false}>
        <div className="flex items-baseline justify-between gap-3 px-4 py-3.5 md:px-5">
          <h2 className="font-semibold">{t("subscribers", { n: shown.length })}</h2>
        </div>
        <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,.8fr)_20px] gap-x-3 px-5 pb-2 text-xs font-medium text-muted md:grid">
          <span>{t("pilot")}</span>
          <span>{t("phase")}</span>
          <span>{t("flights")}</span>
          <span>{t("lastActivity")}</span>
        </div>
        <ul>
          {shown.map((u) => <PilotRow key={u.id} u={u} actions={<PlanAction u={u} busy={busy === u.id} grant={(x, tier) => void grant(x, tier)} />} />)}
        </ul>
        {shown.length === 0 && <p className="px-4 pb-4 text-sm text-muted md:px-5">{t("none")}</p>}
      </Card>
      <p className="px-1 text-xs text-muted">
        {t("compNote")} {data.adminsHidden > 0 && t("adminsHidden", { n: data.adminsHidden })}
      </p>
      {tests.length > 0 && (
        <details className="card">
          <summary className="flex min-h-12 cursor-pointer list-none flex-wrap items-baseline gap-x-2 px-4 py-3.5 font-semibold md:px-5">
            {t("testTitle", { n: tests.length })} <span className="text-xs font-normal text-muted">{t("testNote")}</span>
          </summary>
          <ul>
            {tests.map((u) => (
              <PilotRow
                key={u.id}
                u={u}
                actions={
                  <>
                    <button type="button" className="btn btn-secondary min-h-11 sm:min-h-9" disabled={busy === u.id} onClick={() => void openAs(u)}>
                      <Eye size={14} /> {t("viewAs")}
                    </button>
                    <PlanAction u={u} busy={busy === u.id} grant={(x, tier) => void grant(x, tier)} />
                  </>
                }
              />
            ))}
          </ul>
        </details>
      )}
      {viewLink && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setViewLink(null)}>
          <div role="dialog" aria-modal="true" className="card w-full max-w-lg p-5 sm:p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="break-words text-lg font-semibold">{t("viewTitle", { who: viewLink.who })}</h3>
            <p className="mt-2 text-sm text-muted">{t("viewHelp")}</p>
            <input readOnly className="input mt-4 font-mono text-xs" value={viewLink.link} onFocus={(e) => e.currentTarget.select()} />
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn btn-secondary" onClick={() => void navigator.clipboard?.writeText(viewLink.link)}>
                <Copy size={14} /> {t("viewCopy")}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setViewLink(null)}>{t("viewDone")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
