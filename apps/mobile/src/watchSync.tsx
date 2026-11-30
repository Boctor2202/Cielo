import { useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import {
  analyseFtl,
  askRoger,
  buildDutyPeriods,
  buildRogerContext,
  dashboardPeriods,
  emptyRogerSession,
  FTL_LIMITS,
  LIVE_STEPS,
  nextStep,
  stampStep,
  type LiveFlight,
} from "@cielo/core";
import { WatchBridge, type WatchEvent } from "../modules/watch-bridge";
import { lookupAirport } from "./airports";
import { useCurrency } from "./currency";
import { useFtlSettings } from "./ftlSettings";
import { formatDate, type I18nKey } from "./i18n";
import { loadLive, prepareLive, saveLive } from "./liveFlight";
import { postRoger, useRogerStatus } from "./roger";
import { todayUtc, useApp } from "./state";

const hhmm = (iso?: string) => (iso ? iso.slice(11, 16) : undefined);
const hm = (min: number) => `${Math.floor(min / 60)}:${String(Math.round(min % 60)).padStart(2, "0")}`;

/**
 * Keeps the Apple Watch app in step: sends it a snapshot (flight in progress, recency, FTL, next duty, total hours,
 * texts in the app's language), applies the taps made on the watch (flight stamps) and answers its questions to
 * Roger. Renders nothing; does nothing on builds without the watch link.
 */
export function WatchSync() {
  const app = useApp();
  const { t, store, flights, rosterEvents, balances, access, locale, session } = app;
  const currency = useCurrency().items;
  const { settings: ftlSettings } = useFtlSettings();
  const [rogerStatus] = useRogerStatus(session?.access_token);
  const [live, setLive] = useState<LiveFlight | null>(null);
  const latest = useRef({ app, ftlSettings });
  latest.current = { app, ftlSettings };

  // the flight in progress is kept in the app's storage: read again on focus and every 20 s
  useEffect(() => {
    if (!WatchBridge) return;
    const read = () => void loadLive(store).then(setLive);
    read();
    const id = setInterval(read, 20_000);
    const sub = AppState.addEventListener("change", (s) => s === "active" && read());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [store]);

  const snapshot = useMemo(() => {
    if (!WatchBridge) return null;
    const today = todayUtc();
    const step = live ? nextStep(live) : "out";
    const ftl = access.has("ftl") ? analyseFtl(buildDutyPeriods(flights, ftlSettings), new Date().toISOString(), ftlSettings) : null;
    const nextDuty = rosterEvents.find((e) => !e.deletedAt && e.kind === "FLIGHT" && Date.parse(e.startUtc) > Date.now());
    const items = currency
      .filter((i) => i.kind === "passengers" || i.kind === "night")
      .sort((a, b) => (a.daysLeft ?? -1) - (b.daysLeft ?? -1))
      .slice(0, 3);
    return {
      v: 1,
      updatedAt: new Date().toISOString(),
      labels: {
        flyingNow: t("live.title"),
        startOnPhone: t("watch.startOnPhone"),
        steps: Object.fromEntries(LIVE_STEPS.map((s) => [s, t(`live.step.${s}` as I18nKey)])),
        done: t("watch.done"),
        recency: t("watch.recency"),
        ftl: t("watch.ftl"),
        nextDuty: t("watch.nextDuty"),
        noData: t("watch.noData"),
        ask: t("watch.ask"),
        rogerHint: t("watch.rogerHint"),
        rogerOffline: t("watch.rogerOffline"),
        rogerThinking: t("watch.rogerThinking"),
        days: t("watch.days"),
        undo: t("watch.undo"),
      },
      live: live
        ? {
            route: [live.depIcao, live.arrIcao].filter(Boolean).join(" → "),
            detail: [live.aircraftTypeIcao, live.registration, live.flightNumber].filter(Boolean).join(" · "),
            stamps: Object.fromEntries(LIVE_STEPS.filter((s) => live[s]).map((s) => [s, hhmm(live[s])!])),
            next: step ?? null,
          }
        : null,
      recency: items.map((i) => ({
        key: i.key,
        title: `${t(`cur.kind.${i.kind}` as I18nKey)} · ${i.group}`,
        line: i.valid && i.validUntil ? t("watch.until", { date: formatDate(i.validUntil, locale) }) : i.missingLandings ? t("watch.missing", { n: i.missingLandings }) : t("watch.landings", { n: i.landings, req: i.required }),
        valid: i.valid,
        daysLeft: i.daysLeft ?? null,
        fraction: Math.max(0, Math.min(1, (i.daysLeft ?? 0) / 90)),
      })),
      ftl: ftl
        ? [
            { label: t("watch.duty28"), value: hm(ftl.cumulative.duty28d), limit: hm(FTL_LIMITS.duty28d), fraction: ftl.cumulative.duty28d / FTL_LIMITS.duty28d },
            { label: t("watch.flight28"), value: hm(ftl.cumulative.flight28d), limit: hm(FTL_LIMITS.flight28d), fraction: ftl.cumulative.flight28d / FTL_LIMITS.flight28d },
          ]
        : [],
      nextDuty: nextDuty ? `${formatDate(nextDuty.startUtc.slice(0, 10), locale)} ${hhmm(nextDuty.startUtc)}Z${nextDuty.depIcao ? ` · ${nextDuty.depIcao}` : ""}` : null,
      totalHours: String(Math.floor(dashboardPeriods(flights, balances, today).all.totalMin / 60)),
      roger: !!rogerStatus?.enabled,
    };
  }, [live, flights, balances, rosterEvents, currency, ftlSettings, access, locale, t, rogerStatus?.enabled]);

  // the snapshot goes to the watch whenever it changes (the system keeps only the latest)
  useEffect(() => {
    if (WatchBridge && snapshot) WatchBridge.updateContext(JSON.stringify(snapshot));
  }, [snapshot]);

  // the watch's taps (queued natively, even while the app was closed) and its questions to Roger
  useEffect(() => {
    const bridge = WatchBridge;
    if (!bridge) return;
    const applyPending = async () => {
      const items = bridge.takePending();
      if (!items.length) return;
      const { app: a } = latest.current;
      let f = await loadLive(a.store);
      for (const raw of items) {
        let m: { kind?: string; at?: string };
        try {
          m = JSON.parse(raw) as typeof m;
        } catch {
          continue;
        }
        if (m.kind === "stamp") {
          f ??= prepareLive({ flights: a.flights, aircraft: a.aircraft, rosterEvents: a.rosterEvents, pilot: a.pilot });
          if (nextStep(f)) f = stampStep(f, m.at ? new Date(m.at) : new Date());
        } else if (m.kind === "undo" && f) {
          const last = [...LIVE_STEPS].reverse().find((s) => f![s]);
          if (last) f = { ...f, [last]: undefined };
        }
      }
      if (f) {
        await saveLive(a.store, f);
        setLive(f);
      }
    };
    const onMessage = async (id: string, payload: string) => {
      const { app: a, ftlSettings: fs } = latest.current;
      const token = a.session?.access_token;
      try {
        const m = JSON.parse(payload) as { kind?: string; question?: string };
        if (m.kind !== "roger" || !m.question || !token) return bridge.reply(id, JSON.stringify({ error: token ? "bad_request" : "signin" }));
        const ctx = buildRogerContext({
          pilot: a.pilot,
          flights: a.flights,
          balances: a.balances,
          licences: a.licenses,
          types: a.aircraftTypes,
          today: todayUtc(),
          locale: a.locale,
          airports: lookupAirport,
          max: a.access.has("ftl"),
          ftlSettings: fs,
        });
        const { reply } = await askRoger(m.question.slice(0, 2000), emptyRogerSession(), ctx, (body) => postRoger(token, body));
        bridge.reply(id, JSON.stringify(reply.answer ? { text: reply.answer.text } : { error: reply.error ?? "upstream" }));
      } catch {
        bridge.reply(id, JSON.stringify({ error: "upstream" }));
      }
    };
    void applyPending();
    const sub = bridge.addListener("onWatch", (e: WatchEvent) => {
      if (e.type === "pending") void applyPending();
      else if (e.type === "message") void onMessage(e.id, e.payload);
    });
    const app = AppState.addEventListener("change", (s) => s === "active" && void applyPending());
    return () => {
      sub.remove();
      app.remove();
    };
  }, []);

  return null;
}
