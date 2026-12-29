"use client";

import { Check, Moon, Plane, ShieldCheck, MonitorCog, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cockpit, distanceNm, intlTag, loggedMin, pfOrPm, type Flight, type LogbookMonth } from "@cielo/core";
import { useAirports } from "@/lib/airports";
import { useDuration, useFormatDate } from "@/lib/hooks";

/** Function badges: command green, co-pilot blue, supervised command teal, instruction amber / violet. */
export const FUNCTION_TONE: Record<string, string> = {
  PIC: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  SIC: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  PICUS: "bg-teal-500/15 text-teal-700 dark:text-teal-300",
  DUAL: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  FI: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  FE: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300",
};

/** What a month adds up to, above its flights. */
export function MonthSummary({ month }: { month: LogbookMonth }) {
  const t = useTranslations("app.logbook");
  const ts = useTranslations("app.stats");
  const d = useDuration();
  const fd = useFormatDate();
  const top = Math.max(1, ...month.trend.map((x) => x.minutes));
  const s = month.totals;
  const figures = [
    { k: t("sum.flights"), v: String(s.flights) },
    ...(s.nightMin ? [{ k: t("night"), v: d(s.nightMin) }] : []),
    ...(s.ifrMin ? [{ k: t("ifr"), v: d(s.ifrMin) }] : []),
    ...(month.pf + month.pm ? [{ k: "PF / PM", v: `${month.pf} / ${month.pm}` }] : []),
    { k: t("sum.landings"), v: String(s.landingsDay + s.landingsNight) },
    ...(s.fstdMin ? [{ k: ts("sim"), v: d(s.fstdMin) }] : []),
  ];
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 rounded-2xl border border-accent/35 bg-accent/10 p-4 sm:px-6 sm:py-5">
      <div>
        <h2 className="text-sm font-semibold capitalize text-muted">{fd(`${month.key}-15`, { month: "long", year: "numeric" })}</h2>
        <p className="num text-3xl font-extrabold leading-tight">{d(month.loggedMin)}</p>
      </div>
      <dl className="order-3 flex w-full flex-wrap gap-x-6 gap-y-2 md:order-none md:w-auto">
        {figures.map((x) => (
          <div key={x.k}>
            <dt className="text-xs text-muted">{x.k}</dt>
            <dd className="num font-bold">{x.v}</dd>
          </div>
        ))}
      </dl>
      <div className="w-36">
        <ol className="flex h-10 items-end gap-1" aria-label={t("trend")}>
          {month.trend.map((x, i) => (
            <li
              key={x.key}
              title={`${fd(`${x.key}-15`, { month: "long", year: "numeric" })} · ${d(x.minutes)}`}
              className={`flex-1 rounded-t-[3px] bg-accent ${i === 11 ? "" : "opacity-35"}`}
              style={{ height: x.minutes ? `${Math.max(8, (x.minutes / top) * 100)}%` : 2 }}
            />
          ))}
        </ol>
        <p className="mt-1 text-right text-[11px] text-muted">{t("trend")}</p>
      </div>
    </header>
  );
}

/** The two pilots of a flight, the one in command first, the pilot flying in bold; nothing when the other one is not named. */
export function CockpitLine({ flight, self, className = "" }: { flight: Flight; self?: string; className?: string }) {
  const t = useTranslations("app.logbook");
  const c = cockpit(flight, self);
  if (!c) return null;
  return (
    <span className={`flex w-full min-w-0 items-center gap-1.5 text-xs text-muted ${className}`}>
      <Users size={13} className="shrink-0" aria-hidden />
      <span className="min-w-0 truncate">
        {c.pilots.map((p, i) => (
          <span key={i}>
            {i > 0 && " · "}
            {p.pf ? <b className="font-bold text-text" title={t("pf")}>{p.name ?? t("me")}</b> : (p.name ?? t("me"))}
            {p.student && ` (${t("student")})`}
          </span>
        ))}
        {c.more.length > 0 && <span title={c.more.map((m) => m.name).join(", ")}> {t("crewMore", { n: c.more.length })}</span>}
      </span>
    </span>
  );
}

/** One flight: the route with its time and distance, block times, function and conditions. */
export function FlightCard({ flight: f, operator, self, onOpen, selecting, picked }: { flight: Flight; operator?: string; self?: string; onOpen: () => void; selecting: boolean; picked: boolean }) {
  const t = useTranslations("app.logbook");
  const ts = useTranslations("app.stats");
  const tfn = useTranslations("app.functions");
  const airports = useAirports();
  const locale = useLocale();
  const d = useDuration();
  const fd = useFormatDate();
  const a = airports?.get(f.depIcao);
  const b = airports?.get(f.arrIcao);
  const nm = !f.isFstd && a && b ? Math.round(distanceNm(a, b)) : 0;
  const role = pfOrPm(f);
  const tag = "num rounded-full px-2 py-0.5 text-[11px] font-bold";
  const end = (icao: string, at: string | null | undefined, name: string | undefined, right = false) => (
    <span className={`min-w-0 ${right ? "text-right" : ""}`}>
      <span className="num block text-xl font-extrabold tracking-wide">{icao}</span>
      <span className="block truncate text-xs text-muted" title={name}>{name ? airports?.shortName(icao) : "\u00a0"}</span>
      <span className="num mt-0.5 block text-sm font-bold">{at?.slice(11, 16) ?? "--"}</span>
    </span>
  );
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-pressed={selecting ? picked : undefined}
      className={`logbook-row flex h-full w-full min-w-0 flex-col gap-3 rounded-2xl border p-4 text-left transition-colors ${picked ? "border-accent bg-accent/[0.1]" : "border-border bg-surface hover:border-accent/50"}`}
    >
      <span className="flex w-full items-center justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-2 font-semibold first-letter:uppercase">
          {selecting && (
            <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${picked ? "border-accent bg-accent text-[var(--accent-contrast)]" : "border-border"}`} aria-hidden>
              {picked && <Check size={13} strokeWidth={3} />}
            </span>
          )}
          <span className="first-letter:uppercase">{fd(f.date, { weekday: "long", day: "numeric", month: "short" })}</span>
        </span>
        <span className="truncate text-xs text-muted">{[f.flightNumber, operator].filter(Boolean).join(" · ")}</span>
      </span>
      {f.isFstd ? (
        <span className="flex w-full flex-1 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-300" aria-hidden><MonitorCog size={18} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{ts("sim")}</span>
            <span className="block truncate text-xs text-muted">{[f.fstdType, f.aircraftTypeIcao].filter(Boolean).join(" · ")}</span>
          </span>
          <span className="num text-lg font-extrabold text-accent">{d(loggedMin(f))}</span>
        </span>
      ) : (
        <span className="grid w-full flex-1 grid-cols-[minmax(0,1fr)_minmax(84px,1fr)_minmax(0,1fr)] items-start gap-3">
          {end(f.depIcao, f.outUtc, a?.name)}
          <span className="text-center">
            <span className="num block text-[15px] font-extrabold text-accent">{d(f.totalMin)}</span>
            <span className="logbook-line relative my-2 block h-px w-full" aria-hidden>
              <Plane size={14} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-45 text-accent" />
            </span>
            <span className="num block text-xs text-muted">{nm ? `${nm.toLocaleString(intlTag(locale))} NM` : "\u00a0"}</span>
            <span className="block text-[11px] text-muted">UTC</span>
          </span>
          {end(f.arrIcao, f.inUtc, b?.name, true)}
        </span>
      )}
      <CockpitLine flight={f} self={self} className="!text-[13px]" />
      <span className="flex w-full flex-wrap items-center gap-1.5 border-t border-border pt-3">
        <span title={tfn(f.function)} className={`${tag} ${FUNCTION_TONE[f.function] ?? "bg-surface-2 text-muted"}`}>{f.function}</span>
        {role && <span className={`${tag} ${role === "PF" ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-surface-2 text-muted"}`}>{role}</span>}
        {f.nightMin > 0 && <span className={`${tag} inline-flex items-center gap-1 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300`}><Moon size={10} aria-label={t("night")} /> {d(f.nightMin)}</span>}
        {f.ifrMin > 0 && !f.isFstd && <span className={`${tag} bg-sky-500/15 text-sky-700 dark:text-sky-300`}>IFR</span>}
        {f.signatureId && <ShieldCheck size={14} className="text-success" aria-label={t("signed")} />}
        {!f.isFstd && <span className="num ml-auto truncate text-xs text-muted">{[f.registration, f.aircraftTypeIcao].filter(Boolean).join(" · ")}</span>}
      </span>
    </button>
  );
}
