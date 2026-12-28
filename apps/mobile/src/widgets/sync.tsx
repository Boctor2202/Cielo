import { useEffect, useMemo, useState } from "react";
import { AppState, Platform } from "react-native";
import Storage from "expo-sqlite/kv-store";
import { analyseFtl, dashboardPeriods, dutiesAhead, dutyPeriodsFromRoster, formatDuration, widgetDues, widgetMoments, type RosterEvent, type WidgetDue } from "@cielo/core";
import { useCurrency } from "../currency";
import { useFtlSettings } from "../ftlSettings";
import { todayUtc, useApp } from "../state";
import type { SummaryProps } from "./Summary";
import type { DutyWidgetProps } from "./Duty";
import type { DeadlinesWidgetProps } from "./Deadlines";
import type { DutyProps } from "./DutyActivity";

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
};
let native: Native | null | undefined;
/** The widget extension is part of the native build since version 1.2 (expo-widgets plugin in app.json). */
export const WIDGETS_IN_BUILD = true;
function load(): Native | null {
  if (!WIDGETS_IN_BUILD) return null;
  if (native !== undefined) return native;
  try {
    native = Platform.OS === "ios" ? { Summary: require("./Summary").default, Next: require("./Duty").default, Deadlines: require("./Deadlines").default, Duty: require("./DutyActivity").default } : null;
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
const legLabel = (e: RosterEvent) =>
  e.kind === "FLIGHT" || e.kind === "DEADHEAD"
    ? [e.flightNumber, e.depIcao && e.arrIcao ? `${e.depIcao} → ${e.arrIcao}` : ""].filter(Boolean).join(" ")
    : e.title || e.kind;

export function WidgetSync() {
  const { t, locale, access, flights, balances, licenses, rosterEvents, pilot } = useApp();
  const hasRoster = access.has("roster");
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
    const duties = !hasRoster
      ? []
      : rosterEvents
          .filter((e) => !e.deletedAt && DUTY_KINDS.has(e.kind))
          .map((e) => ({ label: legLabel(e), at: Date.parse(e.reportUtc ?? e.startUtc) }))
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

    const summary: { date: Date; props: SummaryProps }[] = [];
    const next: { date: Date; props: DutyWidgetProps }[] = [];
    const deadlines: { date: Date; props: DeadlinesWidgetProps }[] = [];
    for (const at of widgetMoments(now, duties.map((d) => d.at))) {
      const date = new Date(at);
      const ahead = dutiesAhead(duties, at);
      const due = widgetDues(dues, at).map((d) => ({ label: d.label, when: dueText(d), level: d.level }));
      // no key left undefined: the entries are stored in iOS preferences, which refuse empty values
      summary.push({ date, props: { ...hoursOn(date.toISOString().slice(0, 10)), l, ...(ahead[0] ? { next: ahead[0] } : {}), ...(due[0] ? { due: due[0] } : {}) } });
      next.push({ date, props: { title: l.next, none: hasRoster ? l.none : t("widget.max"), duties: ahead.map((d) => ({ ...d, when: clock(d.at) })) } });
      deadlines.push({ date, props: { title: t("widget.dues"), none: t("widget.noDue"), dues: due } });
    }
    return { summary, next, deadlines };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flights, balances, licenses, rosterEvents, items, hasRoster, pilot.timeDisplay, today, t, locale, tick]);

  useEffect(() => {
    const n = timelines && load();
    if (!n) return;
    for (const write of [() => n.Summary.updateTimeline(timelines.summary), () => n.Next.updateTimeline(timelines.next), () => n.Deadlines.updateTimeline(timelines.deadlines)]) {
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
          leg: leg ? legLabel(leg) : t("widget.duty"),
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
