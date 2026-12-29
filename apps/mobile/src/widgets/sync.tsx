import { useEffect, useMemo, useState } from "react";
import { AppState, Platform } from "react-native";
import Storage from "expo-sqlite/kv-store";
import {
  analyseFtl,
  buildDutyPeriods,
  computeRecency,
  dashboardPeriods,
  daysBetween,
  defaultGoals,
  dutiesAhead,
  dutyPeriodsFromRoster,
  formatDuration,
  ftlMargins,
  goalProgress,
  widgetDayPlace,
  widgetDues,
  widgetDutyName,
  widgetFtlDuties,
  widgetMoments,
  widgetMonths,
  widgetWeek,
  type RecencyCheck,
  type RosterEvent,
  type WidgetDay,
  type WidgetDue,
} from "@cielo/core";
import { marginText } from "../components/FtlMargin";
import { formatDate, type I18nKey } from "../i18n";
import { useCurrency } from "../currency";
import { useFtlSettings } from "../ftlSettings";
import { todayUtc, useApp } from "../state";
import type { SummaryProps } from "./Summary";
import type { DutyWidgetProps } from "./Duty";
import type { DeadlinesWidgetProps } from "./Deadlines";
import type { DutyProps } from "./DutyActivity";
import type { TotalWidgetProps } from "./Total";
import type { RecencyWidgetProps } from "./Recency";
import type { FtlWidgetProps } from "./Ftl";
import type { WeekWidgetProps } from "./Week";
import type { LastFlightWidgetProps } from "./LastFlight";
import type { MonthsWidgetProps } from "./Months";
import type { QuickWidgetProps } from "./Quick";

/**
 * Keeps the home screen widgets and the "flight day" Live Activity in step with the logbook and the roster.
 * Runs only on iOS builds that carry the widget extension: the native module is loaded lazily and any failure
 * (older build, Live Activities turned off by the pilot) is ignored.
 */
type Native = {
  Summary: typeof import("./Summary").default;
  Next: typeof import("./Duty").default;
  Deadlines: typeof import("./Deadlines").default;
  Duty: typeof import("./DutyActivity").default;
  Total: typeof import("./Total").default;
  Recency: typeof import("./Recency").default;
  Ftl: typeof import("./Ftl").default;
  Week: typeof import("./Week").default;
  LastFlight: typeof import("./LastFlight").default;
  Months: typeof import("./Months").default;
  Quick: typeof import("./Quick").default;
};
let native: Native | null | undefined;
/** The widget extension is part of the native build since version 1.2 (expo-widgets plugin in app.json). */
export const WIDGETS_IN_BUILD = true;
function load(): Native | null {
  if (!WIDGETS_IN_BUILD) return null;
  if (native !== undefined) return native;
  try {
    native =
      Platform.OS === "ios"
        ? {
            Summary: require("./Summary").default,
            Next: require("./Duty").default,
            Deadlines: require("./Deadlines").default,
            Duty: require("./DutyActivity").default,
            Total: require("./Total").default,
            Recency: require("./Recency").default,
            Ftl: require("./Ftl").default,
            Week: require("./Week").default,
            LastFlight: require("./LastFlight").default,
            Months: require("./Months").default,
            Quick: require("./Quick").default,
          }
        : null;
  } catch {
    native = null;
  }
  return native;
}

const LIVE_KEY = "liveActivity";
export const liveActivityEnabled = () => {
  try {
    return Storage.getItemSync(LIVE_KEY) !== "off";
  } catch {
    return true;
  }
};
export const setLiveActivityEnabled = (on: boolean) => {
  try {
    Storage.setItemSync(LIVE_KEY, on ? "on" : "off");
  } catch {
    /* ignore */
  }
  if (!on) void endAll();
};
async function endAll() {
  const n = load();
  if (!n) return;
  try {
    for (const a of n.Duty.getInstances()) await a.end("immediate");
  } catch {
    /* ignore */
  }
}

const DUTY_KINDS = new Set(["FLIGHT", "DEADHEAD", "SIM", "GROUND", "STANDBY"]);
const legLabel = (e: RosterEvent, kind: (k: string) => string) =>
  e.kind === "FLIGHT" || e.kind === "DEADHEAD"
    ? [e.flightNumber, e.depIcao && e.arrIcao ? `${e.depIcao} → ${e.arrIcao}` : ""].filter(Boolean).join(" ")
    : widgetDutyName(e.title, kind(e.kind));

type Entry<P> = { date: Date; props: P };
/** A dated entry, only when it shows something else than the one before. */
function push<P>(list: Entry<P>[], date: Date, props: P) {
  if (!list.length || JSON.stringify(list[list.length - 1]!.props) !== JSON.stringify(props)) list.push({ date, props });
}

export function WidgetSync() {
  const { t, locale, access, flights, balances, licenses, rosterEvents, pilot } = useApp();
  const hasRoster = access.has("roster");
  const hasFtl = access.has("ftl");
  const { items } = useCurrency();
  const { settings } = useFtlSettings();
  const today = todayUtc();
  // re-evaluated when the app comes back to the foreground (a duty may have started meanwhile)
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const s = AppState.addEventListener("change", (st) => st === "active" && setTick((x) => x + 1));
    const i = setInterval(() => setTick((x) => x + 1), 5 * 60_000);
    return () => (s.remove(), clearInterval(i));
  }, []);

  // every widget gets two weeks of dated entries: they stay right without the app being opened
  const timelines = useMemo(() => {
    if (!WIDGETS_IN_BUILD || Platform.OS !== "ios") return null;
    const now = Date.now();
    const fmt = (m: number) => formatDuration(m, pilot.timeDisplay);
    const kindText = (k: string) => t(`widget.kind.${k}` as I18nKey);
    const duties = !hasRoster
      ? []
      : rosterEvents
          .filter((e) => !e.deletedAt && DUTY_KINDS.has(e.kind))
          .map((e) => ({ label: legLabel(e, kindText), at: Date.parse(e.reportUtc ?? e.startUtc) }))
          .filter((d) => d.at > now);
    const dues = [
      ...licenses.filter((l) => !l.deletedAt && l.validUntil).map((l) => ({ label: l.code, until: l.validUntil! })),
      ...items.filter((i) => i.validUntil).map((i) => ({ label: `${t(`cur.kind.${i.kind}` as never)} ${i.group === "all" ? "" : i.group}`.trim(), until: i.validUntil! })),
    ];
    // the rolling sums look back one year at most
    const from = new Date(now - 370 * 86_400_000).toISOString().slice(0, 10);
    const recent = flights.filter((f) => f.date >= from);
    const hours = new Map<string, { h90: string; h28: string; m12: string }>();
    const hoursOn = (day: string) => {
      let h = hours.get(day);
      if (!h) {
        const p = dashboardPeriods(recent, balances, day);
        hours.set(day, (h = { h90: fmt(p.d90.totalMin), h28: fmt(p.d28.totalMin), m12: fmt(p.m12.totalMin) }));
      }
      return h;
    };
    const day = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", timeZone: "UTC" });
    const clock = (at: number) => `${day.format(at)} · ${new Date(at).toISOString().slice(11, 16)} UTC`;
    const dueText = (d: WidgetDue) => (d.days < 0 ? t("widget.late", { n: -d.days }) : d.days === 0 ? t("widget.today") : t("widget.in", { n: d.days }));
    const l = { d90: t("widget.d90"), d28: t("widget.d28"), m12: t("widget.m12"), next: t("widget.next"), due: t("widget.due"), none: t("widget.none") };

    // the recency of a day: takeoffs and landings of its last 90 days
    const recencyRow = (kind: "passengers" | "night", r: RecencyCheck, on: string): RecencyWidgetProps["rows"][number] => {
      const n = Math.min(r.takeoffs, r.landings, r.required);
      return {
        label: t(`cur.kind.${kind}`),
        count: `${n}/${r.required}`,
        when: r.valid && r.validUntil ? t("dash.validUntil", { date: formatDate(r.validUntil, locale) }) : t("dash.notCurrent", { t: r.takeoffs, l: r.landings }),
        ratio: n / r.required,
        level: !r.valid ? "late" : r.validUntil && daysBetween(on, r.validUntil) <= 14 ? "soon" : "ok",
      };
    };
    // flight-time limits: the duties logged, then those of the roster as they end
    const logged = hasFtl ? buildDutyPeriods(recent, settings) : [];
    const rostered = hasFtl && hasRoster ? dutyPeriodsFromRoster(rosterEvents, settings) : [];
    const limitsAt = (at: number): FtlWidgetProps["rows"] => {
      if (!hasFtl) return [];
      const iso = new Date(at).toISOString();
      return ftlMargins(analyseFtl(widgetFtlDuties(logged, rostered, at), iso, settings).cumulative, settings.regime, iso)
        .rows.sort((a, b) => b.actual / b.limit - a.actual / a.limit)
        .slice(0, 3)
        .map((m) => ({ label: t(`dash.ftl.${m.key}` as I18nKey), left: marginText(m, t), ratio: Math.min(1, m.actual / m.limit), level: m.level }));
    };
    const weekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
    const dayText = (d: WidgetDay) => (d.kind === "NONE" ? "" : d.kind === "OFF" ? t("widget.off") : d.route.length ? d.route.join(" → ") : widgetDutyName(d.title, kindText(d.kind)));
    const weekAt = (at: number): WeekWidgetProps["days"] =>
      !hasRoster
        ? []
        : widgetWeek(rosterEvents, at).map((d) => ({
            name: weekday.format(d.at),
            date: String(new Date(d.at).getUTCDate()),
            // the column of the medium widget is narrow: where the day leads (not the base of a round trip), or its kind
            short: d.kind === "NONE" ? "" : d.kind === "OFF" ? t("widget.off") : widgetDayPlace(d.route) ?? t(`widget.kind.${d.kind}` as I18nKey),
            text: dayText(d),
            time: d.start === undefined ? "" : `${new Date(d.start).toISOString().slice(11, 16)} UTC`,
            kind: d.kind,
          }));
    const monthName = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" });
    const letter = new Intl.DateTimeFormat(locale, { month: "narrow", timeZone: "UTC" });
    const monthsOn = (on: string): MonthsWidgetProps => {
      const m = widgetMonths(recent, on);
      const top = Math.max(1, ...m.map((x) => x.min));
      const first = `${m[0]!.month}-01`;
      const byType = new Map<string, number>();
      for (const f of recent) if (!f.deletedAt && !f.isFstd && f.date >= first && f.date <= on && f.aircraftTypeIcao) byType.set(f.aircraftTypeIcao, (byType.get(f.aircraftTypeIcao) ?? 0) + f.totalMin);
      const types = [...byType].sort((a, b) => b[1] - a[1]).slice(0, 3);
      const last = m[m.length - 1]!;
      return {
        title: t("widget.m12"),
        total: fmt(m.reduce((n, x) => n + x.min, 0)),
        months: m.map((x) => ({ letter: letter.format(Date.parse(`${x.month}-01`)), ratio: x.min / top })),
        now: `${monthName.format(Date.parse(`${last.month}-01`))} · ${fmt(last.min)}`,
        types: types.map(([name, min]) => ({ name, time: fmt(min), ratio: min / Math.max(1, types[0]![1]) })),
      };
    };

    const summary: Entry<SummaryProps>[] = [];
    const next: Entry<DutyWidgetProps>[] = [];
    const deadlines: Entry<DeadlinesWidgetProps>[] = [];
    const recency: Entry<RecencyWidgetProps>[] = [];
    const ftl: Entry<FtlWidgetProps>[] = [];
    const week: Entry<WeekWidgetProps>[] = [];
    const months: Entry<MonthsWidgetProps>[] = [];
    // a new month starts a new bar, a midnight moves the week on: worked out once a day
    let seen = "";
    for (const at of widgetMoments(now, duties.map((d) => d.at))) {
      const date = new Date(at);
      const ahead = dutiesAhead(duties, at);
      const due = widgetDues(dues, at).map((d) => ({ label: d.label, when: dueText(d), level: d.level }));
      // no key left undefined: the entries are stored in iOS preferences, which refuse empty values
      summary.push({ date, props: { ...hoursOn(date.toISOString().slice(0, 10)), l, ...(ahead[0] ? { next: { ...ahead[0], day: day.format(ahead[0].at) } } : {}), ...(due[0] ? { due: due[0] } : {}) } });
      next.push({ date, props: { title: l.next, none: hasRoster ? l.none : t("widget.max"), duties: ahead.map((d) => ({ ...d, when: clock(d.at) })) } });
      deadlines.push({ date, props: { title: t("widget.dues"), none: t("widget.noDue"), dues: due } });
      push(ftl, date, { title: t("dash.ftl"), none: hasFtl ? t("ftl.regimeNone") : t("widget.maxFtl"), note: t("widget.indicative"), rows: limitsAt(at) });
      const on = date.toISOString().slice(0, 10);
      if (on === seen) continue;
      seen = on;
      const r = computeRecency(recent, on);
      push(recency, date, { title: t("widget.recency"), rows: [recencyRow("passengers", r.passengers, on), recencyRow("night", r.night, on)] });
      push(week, date, { title: t("widget.week"), none: hasRoster ? l.none : t("widget.max"), days: weekAt(at) });
      push(months, date, monthsOn(on));
    }

    // these change only with the logbook: a single entry
    const at = new Date(now);
    const g = (pilot.goals ?? []).find((x) => x.kind === "total") ?? defaultGoals(flights, balances)[0];
    const p = g && goalProgress(g, flights, balances, today);
    const live = flights.filter((f) => !f.deletedAt && !f.isFstd);
    const all = dashboardPeriods(flights, balances, today).all;
    const total: Entry<TotalWidgetProps>[] = [
      {
        date: at,
        props: {
          title: t("widget.total"),
          total: fmt(all.totalMin),
          sub: t("dash.flights", { n: all.flights }),
          ...(p ? { goal: { ratio: Math.min(1, p.ratio), label: `${Math.round(p.goal.target / 60).toLocaleString(locale)} h`, left: p.reached ? t("widget.reached") : t("ftl.left", { m: fmt(p.left) }) } } : {}),
        },
      },
    ];
    const lf = live.reduce<(typeof live)[number] | undefined>((a, b) => (!a || (b.outUtc ?? b.date) > (a.outUtc ?? a.date) ? b : a), undefined);
    const last: Entry<LastFlightWidgetProps>[] = [
      {
        date: at,
        props: {
          title: t("dash.lastFlightTitle"),
          none: t("widget.noFlight"),
          ...(lf ? { flight: { dep: lf.depIcao ?? "—", arr: lf.arrIcao ?? "—", time: fmt(lf.totalMin), date: formatDate(lf.date, locale), aircraft: [lf.aircraftTypeIcao, lf.registration].filter(Boolean).join(" · "), url: `geardown://flight/${lf.id}` } } : {}),
        },
      },
    ];
    const quick: Entry<QuickWidgetProps>[] = [{ date: at, props: { add: t("flight.new"), roster: t("roster.title"), stats: t("stats.title"), roger: "Roger" } }];
    return { summary, next, deadlines, recency, ftl, week, months, total, last, quick };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flights, balances, licenses, rosterEvents, items, hasRoster, hasFtl, settings, pilot.timeDisplay, pilot.goals, today, t, locale, tick]);

  useEffect(() => {
    const n = timelines && load();
    if (!n) return;
    for (const write of [
      () => n.Summary.updateTimeline(timelines.summary),
      () => n.Next.updateTimeline(timelines.next),
      () => n.Deadlines.updateTimeline(timelines.deadlines),
      () => n.Recency.updateTimeline(timelines.recency),
      () => n.Ftl.updateTimeline(timelines.ftl),
      () => n.Week.updateTimeline(timelines.week),
      () => n.Months.updateTimeline(timelines.months),
      () => n.Total.updateTimeline(timelines.total),
      () => n.LastFlight.updateTimeline(timelines.last),
      () => n.Quick.updateTimeline(timelines.quick),
    ]) {
      try {
        write();
      } catch {
        /* ignore */
      }
    }
  }, [timelines]);

  // the Live Activity: from 1 h before report to release of today's rostered duty
  useEffect(() => {
    const n = load();
    if (!n) return;
    void (async () => {
      try {
        const now = Date.now();
        const active = n.Duty.getInstances();
        const report = analyseFtl(dutyPeriodsFromRoster(rosterEvents, settings), new Date(now).toISOString(), settings);
        const cur = report.duties.find((a) => Date.parse(a.duty.reportUtc) - 3_600_000 <= now && now <= Date.parse(a.duty.releaseUtc));
        if (!cur || !liveActivityEnabled()) {
          for (const a of active) await a.end("default");
          return;
        }
        const reportAt = Date.parse(cur.duty.reportUtc);
        const legs = rosterEvents.filter(
          (e) => !e.deletedAt && DUTY_KINDS.has(e.kind) && Date.parse(e.startUtc) >= reportAt && Date.parse(e.endUtc) <= Date.parse(cur.duty.releaseUtc),
        );
        const leg = legs.find((e) => Date.parse(e.endUtc) > now) ?? legs[legs.length - 1];
        const props: DutyProps = {
          leg: leg ? legLabel(leg, (k) => t(`widget.kind.${k}` as I18nKey)) : t("widget.duty"),
          std: leg ? Date.parse(leg.startUtc) : undefined,
          reportAt,
          fdpEnd: reportAt + cur.maxFdpMin * 60_000,
          releaseAt: Date.parse(cur.duty.releaseUtc),
          sectors: cur.duty.sectors,
          l: { fdpLeft: t("widget.fdpLeft"), next: t("widget.leg"), report: t("widget.report"), sectors: t("widget.sectors", { n: cur.duty.sectors }), done: t("widget.dutyDone") },
        };
        const stale = new Date(props.releaseAt);
        if (active.length) {
          await active[0]!.update(props, stale);
          for (const a of active.slice(1)) await a.end("immediate");
        } else {
          n.Duty.start(props, "geardown://roster", stale);
        }
      } catch {
        /* Live Activities refused or unavailable */
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rosterEvents, settings, tick, t]);

  return null;
}
