"use client";

import { BedDouble, Globe2, Info, Moon, Plane, Sun, Sunrise } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  bodyClock,
  clockMinute,
  fatigueWeek,
  formatDuration,
  homeOf,
  layoverSleepPlans,
  minuteLabel,
  recovery,
  WOCL_FROM_MIN,
  WOCL_TO_MIN,
  type FatigueOptions,
  type LayoverSleepPlan,
} from "@cielo/core";
import { Card, Empty, PageTitle } from "@/components/app/ui";
import { useAirports } from "@/lib/airports";
import { useTable } from "@/lib/hooks";
import { useFtlSettings } from "@/lib/ftlSettings";
import { Link } from "@/i18n/navigation";

const H = 3_600_000;
const MIN = 60_000;

function useFatigueOptions(): FatigueOptions {
  const airports = useAirports();
  const settings = useFtlSettings();
  return useMemo(() => ({ settings, timezoneOf: (icao: string) => airports?.get(icao)?.timezone }), [airports, settings]);
}

/** "18:00" on a clock with this UTC offset. */
const at = (iso: string, offsetMin: number) => minuteLabel(clockMinute(iso, offsetMin));
/** "+6 h", "−5 h 30" */
const shiftLabel = (min: number) => {
  const a = Math.abs(min);
  return `${min >= 0 ? "+" : "−"}${Math.floor(a / 60)} h${a % 60 ? ` ${String(a % 60).padStart(2, "0")}` : ""}`;
};

export default function SleepPage() {
  const t = useTranslations("app.sleep");
  const locale = useLocale();
  const roster = useTable("roster_events");
  const airports = useAirports();
  const opts = useFatigueOptions();
  const [now] = useState(() => new Date().toISOString());
  const plans = useMemo(() => (roster ? layoverSleepPlans(roster, now, opts) : undefined), [roster, now, opts]);
  const rec = useMemo(() => (roster ? recovery(roster, now, opts) : undefined), [roster, now, opts]);
  const week = useMemo(() => (roster ? fatigueWeek(roster, now, opts) : undefined), [roster, now, opts]);
  const [pick, setPick] = useState(0);
  const plan = plans?.[Math.min(pick, (plans?.length ?? 1) - 1)];
  const city = (icao?: string) => (icao ? airports?.get(icao)?.city || airports?.get(icao)?.name || icao : "");
  const home = useMemo(() => (roster ? homeOf(roster, opts).base : opts.settings?.homeBaseIcao), [roster, opts]);
  const homeCity = home ? city(home) : t("base");

  return (
    <div className="space-y-5">
      <PageTitle title={t("title")} subtitle={t("subtitle")} />

      {/* sleep on the next layovers */}
      {!plans ? null : !plans.length ? (
        <Card>
          <Empty icon={<Moon />} text={t("noLayover")} action={<Link href="/app/roster" className="btn-secondary">{t("openRoster")}</Link>} />
        </Card>
      ) : (
        <>
          {plans.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {plans.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPick(i)}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${p === plan ? "border-accent bg-accent/10 text-accent" : "border-border text-muted hover:text-ink"}`}
                >
                  {new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: p.zone }).format(new Date(p.releaseUtc))} · {p.airportIcao}
                </button>
              ))}
            </div>
          )}
          {plan && <SleepCard plan={plan} now={now} city={city(plan.airportIcao)} homeCity={homeCity} />}
        </>
      )}

      {/* after the rotation, and the week */}
      <div className="grid gap-5 lg:grid-cols-2">
        {rec && (
          <Card title={t("recoveryTitle")}>
            <div className="flex items-center gap-5">
              <Ring days={rec.days} label={t("days", { n: rec.days })} />
              <div className="min-w-0 text-sm leading-relaxed">
                {rec.backAtBaseUtc && <p className="font-semibold text-ink">{t("backAtBase", { date: new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(new Date(rec.backAtBaseUtc)) })}</p>}
                <p className="text-muted">
                  {rec.days === 0
                    ? Math.abs(rec.tripShiftMin) >= 120
                      ? t("inStepAfterTrip", { shift: shiftLabel(rec.tripShiftMin) })
                      : t("inStep")
                    : t(rec.direction === "east" ? "behindEast" : "behindWest", { shift: shiftLabel(Math.abs(rec.shiftMin)), n: rec.days })}
                </p>
                <p className="mt-1 text-xs text-muted">{t("recoveryRule")}</p>
              </div>
            </div>
          </Card>
        )}

        {week && (
          <Card title={t("weekTitle")}>
            <div className="grid grid-cols-2 gap-3">
              <Stat icon={<Sunrise size={18} className="text-caution" />} value={String(week.earlyStarts)} label={t("earlyStarts")} tone={week.earlyStarts >= 3 ? "watch" : week.earlyStarts ? "info" : "ok"} t={t} />
              <Stat icon={<Moon size={18} className="text-warning" />} value={String(week.woclDuties)} label={t("woclDuties")} tone={week.woclDuties >= 2 ? "watch" : week.woclDuties ? "info" : "ok"} t={t} />
              <Stat icon={<Globe2 size={18} className="text-accent" />} value={`${week.zonesCrossedH}`} unit="h" label={t("zones")} tone="info" t={t} />
              <Stat
                icon={<BedDouble size={18} className="text-success" />}
                value={week.shortestRestMin != null ? formatDuration(week.shortestRestMin).replace(":", " h ") : "—"}
                label={t("shortestRest")}
                tone={week.shortestRestMin == null ? "info" : week.shortestRestMin < 12 * 60 ? "watch" : "ok"}
                t={t}
              />
            </div>
          </Card>
        )}
      </div>

      {week && (
        <Card title={t("chartTitle")} action={<span className="text-xs text-muted">{t("chartScale")}</span>}>
          <WeekChart week={week} locale={locale} />
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
            <Legend swatch="bg-accent" text={t("legendDuty")} />
            <Legend swatch="bg-caution" text={t("legendEarly")} />
            <Legend swatch="bg-warning" text={t("legendWocl")} />
            <Legend hatch text={t("legendWoclBand")} />
          </div>
        </Card>
      )}

      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
        <Info size={14} className="mt-0.5 shrink-0" />
        <span>{t("disclaimer")}</span>
      </p>
    </div>
  );
}

// ------------------------------------------------------------------ sleep card (night)

function SleepCard({ plan, now, city, homeCity }: { plan: LayoverSleepPlan; now: string; city: string; homeCity: string }) {
  const t = useTranslations("app.sleep");
  const locale = useLocale();
  const roster = useTable("roster_events");
  const opts = useFatigueOptions();
  // the clocks: now when the pilot is there, else at the release
  const there = now >= plan.releaseUtc && now < plan.nextReportUtc;
  const ref = there ? now : plan.releaseUtc;
  const b = useMemo(() => (roster ? bodyClock(roster, ref, opts) : undefined), [roster, ref, opts]);
  const bodyOffset = b?.bodyOffsetMin ?? plan.bodyOffsetMin;
  const localOffset = plan.localOffsetMin;
  const shift = plan.shiftMin;
  const main = plan.sleeps[0];
  const day = (iso: string) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: plan.zone }).format(new Date(iso));
  const lt = (iso: string) => at(iso, localOffset);
  const bodyCity = b?.onHomeTime ? homeCity : Math.abs(bodyOffset - localOffset) < 30 ? city : undefined;

  return (
    <section className="overflow-hidden rounded-2xl text-[#eef2ff] shadow-lg" style={{ background: "linear-gradient(160deg,#0d1b3a 0%,#18295a 50%,#2a2f6b 100%)" }}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5">
        <h2 className="text-xl font-semibold">{t("layoverTitle", { city })}</h2>
        <p className="text-sm text-[#aab6d8]">
          {plan.airportIcao} · {t("onGround", { d: formatDuration(plan.groundMin).replace(":", " h ") })}
        </p>
      </div>

      <div className="grid gap-4 p-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* clocks */}
        <div className="flex items-center justify-around gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
          <Clock minute={clockMinute(ref, localOffset)} label={t(there ? "localNow" : "localAtRelease")} sub={city} />
          <div className="flex flex-col items-center text-[#c4b5fd]">
            <span className="text-lg font-bold">{shiftLabel(shift)}</span>
            <span className="text-xs text-[#aab6d8]">{Math.abs(shift) < 30 ? t("inStepShort") : plan.strategy === "base" ? t("notAdjusted") : t("adjusting")}</span>
          </div>
          <Clock minute={clockMinute(ref, bodyOffset)} label={t("body")} sub={bodyCity ? t("onTimeOf", { city: bodyCity }) : t("between")} body />
        </div>

        {/* tonight */}
        <div className="rounded-2xl border border-[#a78bfa]/40 p-4" style={{ background: "linear-gradient(135deg,rgba(139,92,246,.35),rgba(99,102,241,.18))" }}>
          {main ? (
            <>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#c4b5fd]">{t("sleepWindow", { day: day(main.fromUtc) })}</p>
              <p className="my-0.5 text-3xl font-bold tabular-nums">
                {lt(main.fromUtc)} <span className="font-normal text-[#c4b5fd]">→</span> {lt(main.toUtc)}
              </p>
              <p className="text-sm text-[#d6ddf3]">
                {plan.strategy === "base" ? t("strategyBase", { city: homeCity }) : t("strategyLocal", { city })} {t("wakeBy", { time: lt(plan.wakeByUtc) })}
              </p>
              {plan.sleeps.length > 1 && (
                <p className="mt-1 text-xs text-[#aab6d8]">
                  {t("nextNights")} {plan.sleeps.slice(1).map((s) => `${day(s.fromUtc)} ${lt(s.fromUtc)} → ${lt(s.toUtc)}`).join(" · ")}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm">{t("noSleepWindow")}</p>
          )}
          <Tracks plan={plan} bodyOffset={plan.bodyOffsetMin} />
        </div>
      </div>

      {/* advice */}
      <div className="grid gap-2 px-5 pb-5 md:grid-cols-3">
        {plan.nap && (
          <Advice icon={<Moon size={16} />} tint="bg-[#a5b4fc]/20 text-[#a5b4fc]" title={t("napTitle", { from: lt(plan.nap.fromUtc), to: lt(plan.nap.toUtc) })} text={t("napText", { wake: lt(plan.wakeByUtc) })} />
        )}
        <Advice
          icon={<Plane size={16} />}
          tint={plan.nextDuty.inWocl ? "bg-[#f87171]/20 text-[#fca5a5]" : "bg-white/10 text-[#d6ddf3]"}
          title={plan.nextDuty.earlyStart ? t("nextEarly") : plan.nextDuty.inWocl ? t("nextWocl") : t("nextDay")}
          text={t("nextText", { report: lt(plan.nextReportUtc), body: minuteLabel(plan.nextDuty.reportBodyMin) })}
        />
        {plan.light && (
          <Advice
            icon={<Sun size={16} />}
            tint="bg-[#fbbf24]/20 text-[#fcd34d]"
            title={t("lightTitle")}
            text={t("lightText", { seekFrom: lt(plan.light.seekFromUtc), seekTo: lt(plan.light.seekToUtc), avoidFrom: lt(plan.light.avoidFromUtc), avoidTo: lt(plan.light.avoidToUtc) })}
          />
        )}
      </div>
      <p className="border-t border-white/10 px-5 py-3 text-xs text-[#aab6d8]">{t("remindersOnPhone")}</p>
    </section>
  );
}

function Advice({ icon, tint, title, text }: { icon: ReactNode; tint: string; title: string; text: string }) {
  return (
    <div className="flex gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tint}`}>{icon}</span>
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="text-[13px] leading-snug text-[#b9c3e3]">{text}</p>
      </div>
    </div>
  );
}

function Clock({ minute, label, sub, body }: { minute: number; label: string; sub: string; body?: boolean }) {
  const h = (minute / 60) % 12;
  const m = minute % 60;
  const hand = (deg: number, len: number) => {
    const r = ((deg - 90) * Math.PI) / 180;
    return { x2: 42 + len * Math.cos(r), y2: 42 + len * Math.sin(r) };
  };
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden>
        <defs>
          <linearGradient id="bodyClock" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#8b5cf6" />
            <stop offset="1" stopColor="#6366f1" />
          </linearGradient>
        </defs>
        <circle cx="42" cy="42" r="38" fill={body ? "url(#bodyClock)" : "rgba(255,255,255,.06)"} stroke={body ? "none" : "rgba(255,255,255,.25)"} strokeWidth="2" />
        {[0, 90, 180, 270].map((d) => {
          const a = hand(d, 34);
          const b = hand(d, 29);
          return <line key={d} x1={a.x2} y1={a.y2} x2={b.x2} y2={b.y2} stroke={body ? "#ede9fe" : "#aab6d8"} strokeWidth="2" strokeLinecap="round" />;
        })}
        <line x1="42" y1="42" {...hand(h * 30 + m * 0.5, 20)} stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
        <line x1="42" y1="42" {...hand(m * 6, 29)} stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="42" cy="42" r="3.5" fill="#fff" />
      </svg>
      <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#aab6d8]">{label}</span>
      <span className="text-2xl font-bold tabular-nums">{minuteLabel(minute)}</span>
      <span className="text-xs text-[#aab6d8]">{sub}</span>
    </div>
  );
}

/** One bar per local day of the layover: the body's night, its low, sleep, nap and duty. */
function Tracks({ plan, bodyOffset }: { plan: LayoverSleepPlan; bodyOffset: number }) {
  const t = useTranslations("app.sleep");
  const locale = useLocale();
  const off = plan.localOffsetMin;
  const release = Date.parse(plan.releaseUtc);
  const end = Date.parse(plan.nextReleaseUtc);
  const firstDay = release - clockMinute(plan.releaseUtc, off) * MIN;
  const days: number[] = [];
  for (let d = firstDay; d < end && days.length < 8; d += 24 * H) days.push(d);
  const pct = (ms: number, d: number) => `${Math.max(0, Math.min(100, ((ms - d) / (24 * H)) * 100))}%`;
  const span = (from: number, to: number, d: number) => {
    const a = Math.max(from, d);
    const b = Math.min(to, d + 24 * H);
    return b > a ? { left: pct(a, d), width: `${((b - a) / (24 * H)) * 100}%` } : null;
  };
  // the body's night and low on the local day: from body minutes, repeated each day
  const bodyBand = (fromMin: number, lenMin: number, d: number) => {
    const out: { left: string; width: string }[] = [];
    const startBody = clockMinute(new Date(d).toISOString(), bodyOffset);
    for (let k = -1; k <= 1; k++) {
      const s = d + ((fromMin - startBody + k * 1440) * MIN);
      const sp = span(s, s + lenMin * MIN, d);
      if (sp) out.push(sp);
    }
    return out;
  };
  return (
    <div className="mt-3 space-y-2">
      {days.map((d) => (
        <div key={d}>
          <p className="text-xs font-bold capitalize text-[#aab6d8]">{new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(d + off * MIN + 12 * H))}</p>
          <div className="relative mt-1 h-9 overflow-hidden rounded-xl bg-white/5">
            {bodyBand(23 * 60, 8 * 60, d).map((s, i) => <span key={`n${i}`} className="absolute inset-y-0 bg-[#818cf8]/20" style={s} />)}
            {bodyBand(WOCL_FROM_MIN, WOCL_TO_MIN - WOCL_FROM_MIN, d).map((s, i) => (
              <span key={`w${i}`} className="absolute inset-y-0" style={{ ...s, background: "repeating-linear-gradient(135deg,rgba(248,113,113,.35) 0 3px,transparent 3px 7px)" }} />
            ))}
            {plan.sleeps.map((w, i) => {
              const s = span(Date.parse(w.fromUtc), Date.parse(w.toUtc), d);
              return s && <Block key={`s${i}`} style={s} className="bg-gradient-to-r from-[#8b5cf6] to-[#6366f1] text-white" text={t("blockSleep")} />;
            })}
            {plan.nap && (() => {
              const s = span(Date.parse(plan.nap.fromUtc), Date.parse(plan.nap.toUtc), d);
              return s && <Block style={s} className="bg-[#a5b4fc] text-[#1e1b4b]" text={t("blockNap")} />;
            })()}
            {(() => {
              const s = span(Date.parse(plan.nextReportUtc), end, d);
              return s && <Block style={s} className="bg-[#f8fafc] text-[#0e2a47]" text={t("blockDuty")} />;
            })()}
          </div>
        </div>
      ))}
      <div className="flex justify-between text-[10.5px] tabular-nums text-[#8f9cc4]">
        {["00", "06", "12", "18", "24"].map((h) => <span key={h}>{h}</span>)}
      </div>
      <div className="flex flex-wrap gap-3 text-[11.5px] text-[#aab6d8]">
        <Legend swatch="bg-[#818cf8]/50" text={t("legendBodyNight")} />
        <Legend hatch text={t("legendLow")} />
        <Legend swatch="bg-[#8b5cf6]" text={t("blockSleep")} />
        <Legend swatch="bg-[#a5b4fc]" text={t("blockNap")} />
        <Legend swatch="bg-[#f8fafc]" text={t("blockDuty")} />
      </div>
    </div>
  );
}

function Block({ style, className, text }: { style: { left: string; width: string }; className: string; text: string }) {
  return (
    <span className={`absolute inset-y-1.5 flex items-center justify-center overflow-hidden whitespace-nowrap rounded-lg text-[11px] font-bold ${className}`} style={style} title={text}>
      {parseFloat(style.width) > 12 ? text : ""}
    </span>
  );
}

function Legend({ swatch, hatch, text }: { swatch?: string; hatch?: boolean; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <i className={`inline-block h-2.5 w-2.5 rounded-[3px] ${swatch ?? ""}`} style={hatch ? { background: "repeating-linear-gradient(135deg,#f87171 0 2px,transparent 2px 4px)" } : undefined} />
      {text}
    </span>
  );
}

// ------------------------------------------------------------------ fatigue (day)

function Ring({ days, label }: { days: number; label: string }) {
  const c = 2 * Math.PI * 36;
  const frac = days === 0 ? 1 : Math.max(0.12, 1 - Math.min(days, 7) / 8);
  return (
    <svg width="96" height="96" viewBox="0 0 88 88" className="shrink-0" aria-label={label}>
      <defs>
        <linearGradient id="ringGrad">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#6366f1" />
        </linearGradient>
      </defs>
      <circle cx="44" cy="44" r="36" fill="none" className="stroke-surface-2" strokeWidth="10" />
      <circle cx="44" cy="44" r="36" fill="none" stroke="url(#ringGrad)" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)} transform="rotate(-90 44 44)" />
      <text x="44" y="46" textAnchor="middle" fontSize="22" fontWeight="700" className="fill-ink">{days}</text>
      <text x="44" y="61" textAnchor="middle" fontSize="10" className="fill-muted">{label.replace(/^\d+\s*/, "")}</text>
    </svg>
  );
}

function Stat({ icon, value, unit, label, tone, t }: { icon: ReactNode; value: string; unit?: string; label: string; tone: "watch" | "info" | "ok"; t: (k: string) => string }) {
  const pill = { watch: "bg-caution/15 text-caution", info: "bg-accent/10 text-accent", ok: "bg-success/15 text-success" }[tone];
  return (
    <div className="rounded-2xl border border-border bg-surface-2/60 p-3">
      <div className="flex items-center justify-between">
        {icon}
        <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${pill}`}>{t(`tone.${tone}`)}</span>
      </div>
      <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
        {value}
        {unit && <small className="ml-0.5 text-sm font-semibold text-muted">{unit}</small>}
      </p>
      <p className="text-[12.5px] leading-snug text-muted">{label}</p>
    </div>
  );
}

function WeekChart({ week, locale }: { week: ReturnType<typeof fatigueWeek>; locale: string }) {
  const pct = (m: number) => `${(m / 1440) * 100}%`;
  return (
    <div className="flex items-end gap-2">
      {week.days.map((d) => (
        <div key={d.date} className="flex flex-1 flex-col items-center gap-1.5">
          <div className="relative h-40 w-full overflow-hidden rounded-lg bg-surface-2">
            <span className="absolute inset-x-0" style={{ top: pct(WOCL_FROM_MIN), height: pct(WOCL_TO_MIN - WOCL_FROM_MIN), background: "repeating-linear-gradient(135deg,rgba(220,38,38,.18) 0 3px,transparent 3px 7px)" }} />
            {d.duties.map((x, i) => (
              <span key={i} className={`absolute inset-x-1 rounded-md ${x.earlyStart ? "bg-caution" : x.inWocl ? "bg-warning" : "bg-accent"}`} style={{ top: pct(x.fromMin), height: pct(Math.max(x.toMin - x.fromMin, 20)) }} />
            ))}
          </div>
          <span className="text-[11px] font-semibold capitalize text-muted">{new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(`${d.date}T12:00:00Z`))}</span>
        </div>
      ))}
    </div>
  );
}
