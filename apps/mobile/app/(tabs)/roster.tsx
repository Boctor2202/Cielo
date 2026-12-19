import React, { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, SectionList, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { formatClock, formatDuration, minutesBetween, intlTag, rosterByDay, rosterCoverage, rosterDayKey, impliedOffDay } from "@cielo/core";
import { RosterMonth } from "../../src/components/RosterMonth";
import { useWide, Button, EmptyState, Fab, Glass, Row, Segmented, Txt } from "../../src/components/ui";
import { type I18nKey } from "../../src/i18n";
import { useApp } from "../../src/state";
import { RosterPdfError, pickAndImportRoster } from "../../src/rosterImport";
import { Requires } from "../../src/components/Access";
import { CalendarFeedsCard } from "../../src/components/CalendarFeedsCard";
import { feedRosters, syncFeed } from "../../src/calendarFeeds";
import { space, useTheme } from "../../src/theme";

/** The icon of each kind of duty, in the list and its cards. */
const KIND_ICON: Record<string, React.ComponentProps<typeof Ionicons>["name"]> = {
  FLIGHT: "airplane",
  DEADHEAD: "airplane-outline",
  SIM: "desktop-outline",
  STANDBY: "hourglass-outline",
  GROUND: "business-outline",
  OFF: "moon-outline",
  REST: "bed-outline",
  LEAVE: "sunny-outline",
  OTHER: "ellipse-outline",
};

export default function Roster() {
  return (
    <Requires feature="roster">
      <RosterScreen />
    </Requires>
  );
}

function RosterScreen() {
  const { t, locale, rosterEvents, flights, access, store, pilot, reload, session } = useApp();
  // a duty linked to a flight since deleted is a flight to log again
  const liveFlights = useMemo(() => new Set(flights.map((f) => f.id)), [flights]);
  const wide = useWide();
  const c = useTheme();
  const [importing, setImporting] = useState(false);
  // upcoming duties by default; "past" shows the last 90 days, newest first, so earlier events can be corrected
  const [when, setWhen] = useState<"next" | "month" | "past">("next");
  // Month: the calendar of one month, and the duties of the day touched in it
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [selDay, setSelDay] = useState(() => new Date().toISOString().slice(0, 10));
  // the calendar links subscribed to: read again from the top of the screen (greyed out without one)
  const [feedCount, setFeedCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  useEffect(() => {
    void feedRosters(store).then((r) => setFeedCount(r.length));
  }, [store, rosterEvents]);
  const syncAll = async () => {
    setSyncing(true);
    const sum = { added: 0, updated: 0, removed: 0 };
    let failed = false;
    try {
      for (const f of await feedRosters(store)) {
        const r = await syncFeed(store, pilot, f, session?.access_token).catch(() => ({ error: "upstream" as const }));
        if ("error" in r) failed = true;
        else (sum.added += r.added, sum.updated += r.updated, sum.removed += r.removed);
      }
      await reload();
    } finally {
      setSyncing(false);
    }
    Alert.alert(t("roster.feed.title"), failed ? t("roster.syncFailed") : t("roster.feed.done", sum));
  };

  // read-only without a live subscription: the roster stays visible, adding / importing opens the plans
  const addEvent = () => (access.canWrite ? router.push({ pathname: "/roster/[id]", params: { id: "new" } }) : router.push("/subscription"));
  const importRoster = async () => {
    if (!access.canWrite) return router.push("/subscription");
    setImporting(true);
    try {
      // all events, past ones included, so a re-import recognises what is already there
      const all = await store.all("roster_events");
      const r = await pickAndImportRoster(store, pilot, all, session?.access_token);
      if (!r) return;
      await reload();
      Alert.alert(
        t("roster.import"),
        r.removed !== undefined
          ? r.imported + r.updated + r.removed + (r.linked ?? 0)
            ? t("roster.pdfMerged", { n: r.imported, u: r.updated, r: r.removed, l: r.linked ?? 0 })
            : t("roster.pdfSame")
          : r.imported || r.updated || r.duplicates
            ? t("roster.importDone", { n: r.imported, u: r.updated, d: r.duplicates, s: r.skipped })
            : t("roster.importEmpty"),
      );
    } catch (e) {
      const code = e instanceof RosterPdfError ? e.message : null;
      const known = ["signin", "plan", "too_big", "not_configured", "rate_limited", "unreadable", "too_long", "unsupported"];
      Alert.alert(t("roster.importFailed"), code ? t(`roster.pdfErr.${known.includes(code) ? code : "other"}` as I18nKey) : e instanceof Error ? e.message : String(e));
    } finally {
      setImporting(false);
    }
  };
  const days = useMemo(() => {
    const now = new Date().toISOString();
    const from = new Date(Date.now() - 90 * 86_400_000).toISOString();
    const by = new Map<string, typeof rosterEvents>();
    if (when === "month") {
      const data = rosterByDay(rosterEvents).get(selDay) ?? [];
      return data.length ? [{ day: selDay, data }] : [];
    }
    const list =
      when === "next"
        ? rosterEvents.filter((x) => !x.deletedAt && x.endUtc >= now).sort((x, y) => x.startUtc.localeCompare(y.startUtc))
        : rosterEvents.filter((x) => !x.deletedAt && x.endUtc < now && x.startUtc >= from).sort((x, y) => y.startUtc.localeCompare(x.startUtc));
    for (const e of list) {
      // the same day as the month view (a whole-day standby from 23:00 UTC belongs to the next day)
      const k = rosterDayKey(e);
      by.set(k, [...(by.get(k) ?? []), e]);
    }
    return [...by.entries()].map(([day, data]) => ({ day, data }));
  }, [rosterEvents, when, selDay]);
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const dayTitle = (d: string) =>
    d === today ? t("common.today") : d === tomorrow ? t("roster.tomorrow") : new Date(`${d}T12:00:00Z`).toLocaleDateString(intlTag(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const kindColor = (k: string) => (k === "FLIGHT" ? c.accent : k === "DEADHEAD" ? "#64D2FF" : k === "SIM" ? "#BF5AF2" : k === "STANDBY" ? c.caution : k === "OFF" || k === "REST" || k === "LEAVE" ? c.muted : "#0A84FF");

  return (
    <View style={{ flex: 1, backgroundColor: "transparent" }}>
      <SectionList
        style={{ flex: 1, backgroundColor: "transparent" }}
        sections={days}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[{ padding: space.lg, paddingBottom: 140, flexGrow: 1 }, wide ? { width: "100%", maxWidth: 760, alignSelf: "center" } : null]}
        ListHeaderComponent={
          <View style={{ gap: 4 }}>
            <Segmented<"next" | "month" | "past">
              value={when}
              onChange={setWhen}
              options={[
                { value: "next", label: t("roster.upcoming") },
                { value: "month", label: t("roster.month") },
                { value: "past", label: t("roster.past") },
              ]}
            />
            {when === "month" ? (
              <RosterMonth events={rosterEvents} month={month} onMonth={setMonth} selected={selDay} onSelect={setSelDay} kindColor={kindColor} />
            ) : null}
            {when !== "month" ? (
              <>
            <Row style={{ gap: space.sm }}>
              <Button style={{ flex: 1 }} kind="secondary" small title={feedCount ? t("roster.sync") : t("roster.syncNone")} loading={syncing} disabled={!feedCount || syncing} onPress={() => void syncAll()} />
              <Button style={{ flex: 1 }} kind="secondary" small title={t("roster.import")} loading={importing} onPress={() => void importRoster()} />
            </Row>
            <Txt variant="small" style={{ textAlign: "center" }}>{t("roster.importHint")}</Txt>
            <CalendarFeedsCard />
              </>
            ) : null}
          </View>
        }
        ListEmptyComponent={when === "month" ? <Txt variant="small" style={{ textAlign: "center", marginTop: space.md }}>{impliedOffDay(selDay, rosterByDay(rosterEvents), rosterCoverage(rosterEvents)) ? t("roster.impliedOff") : t("roster.noDuty")}</Txt> : when === "next" ? <EmptyState title={t("roster.empty")} hint={t("roster.emptyHintMobile")} /> : <EmptyState title={t("roster.pastEmpty")} />}
        renderSectionHeader={({ section }) => (
          <Txt style={{ fontSize: 20, fontWeight: "700", marginTop: space.lg, marginBottom: space.sm, textTransform: "capitalize" }}>{dayTitle(section.day)}</Txt>
        )}
        ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
        renderItem={({ item: e }) => {
          const color = kindColor(e.kind);
          const rest = e.kind === "OFF" || e.kind === "REST" || e.kind === "LEAVE";
          const option = !!e.tentative;
          const moving = (e.kind === "FLIGHT" || e.kind === "DEADHEAD") && !!e.depIcao && !!e.arrIcao;
          const minutes = minutesBetween(e.startUtc, e.endUtc);
          const allDay = minutes >= 20 * 60;
          const kindLabel = t(`roster.kind.${e.kind}` as I18nKey);
          // the report time when it comes before the departure, then the flight number, the type and the registration
          const report = e.reportUtc && e.reportUtc < e.startUtc ? `${t("roster.report")} ${formatClock(e.reportUtc)}` : null;
          const details = [report, e.flightNumber, e.aircraftTypeIcao, e.aircraftReg].filter(Boolean).join(" · ");
          const toLog = !option && (e.kind === "FLIGHT" || e.kind === "SIM") && !(e.flightId && liveFlights.has(e.flightId)) && e.startUtc < new Date().toISOString();
          return (
            <Pressable
              disabled={!access.canWrite}
              onPress={() => router.push({ pathname: "/roster/[id]", params: { id: e.id } })}
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : option ? 0.6 : rest ? 0.75 : 1 })}
            >
              <Glass>
                <View style={{ padding: 14, gap: 10 }}>
                  <Row style={{ gap: 12, alignItems: "center" }}>
                    {/* what kind of duty, at a glance: a plane, an hourglass, a moon... */}
                    <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", borderWidth: option ? 1.5 : 0, borderStyle: "dashed", borderColor: color }}>
                      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 20, backgroundColor: color, opacity: 0.16 }} />
                      <Ionicons name={KIND_ICON[e.kind] ?? "ellipse-outline"} size={20} color={color} style={e.kind === "FLIGHT" || e.kind === "DEADHEAD" ? { transform: [{ rotate: "-45deg" }] } : undefined} />
                    </View>
                    {moving ? (
                      // a flight: departure and arrival face to face, each with its time, the block time between
                      <Row style={{ flex: 1, alignItems: "center", gap: 8 }}>
                        <View>
                          <Txt style={{ fontSize: 18, fontWeight: "700", letterSpacing: 0.5 }}>{e.depIcao}</Txt>
                          <Txt mono variant="small">{formatClock(e.startUtc)}</Txt>
                        </View>
                        <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
                          <Txt mono variant="small" style={{ fontSize: 11 }}>{formatDuration(minutes)}</Txt>
                          <View style={{ alignSelf: "stretch", height: 1.5, borderRadius: 1, backgroundColor: color, opacity: 0.5 }} />
                          <Txt variant="small" style={{ fontSize: 10 }}>UTC</Txt>
                        </View>
                        <View style={{ alignItems: "flex-end" }}>
                          <Txt style={{ fontSize: 18, fontWeight: "700", letterSpacing: 0.5 }}>{e.arrIcao}</Txt>
                          <Txt mono variant="small">{formatClock(e.endUtc)}</Txt>
                        </View>
                      </Row>
                    ) : (
                      <View style={{ flex: 1, gap: 2 }}>
                        <Row style={{ gap: 8, alignItems: "baseline" }}>
                          <Txt style={{ fontSize: 17, fontWeight: rest ? "500" : "700" }} color={rest ? c.muted : undefined} numberOfLines={1}>{kindLabel}</Txt>
                          {e.title && e.title !== kindLabel ? <Txt variant="small" mono numberOfLines={1} style={{ flexShrink: 1 }}>{e.title}</Txt> : null}
                        </Row>
                        {!rest ? (
                          <Txt variant="small" mono>{allDay ? t("roster.allDay") : `${formatClock(e.reportUtc ?? e.startUtc)} – ${formatClock(e.endUtc)} UTC · ${formatDuration(minutes)}`}</Txt>
                        ) : null}
                      </View>
                    )}
                    {option || e.kind === "DEADHEAD" ? (
                      <Txt variant="small" color={color} style={{ fontWeight: "700" }}>{option ? t("roster.option") : kindLabel}</Txt>
                    ) : null}
                  </Row>
                  {moving && details ? (
                    <Txt variant="small" mono numberOfLines={1} style={{ marginLeft: 52 }}>{details}</Txt>
                  ) : null}
                  {toLog ? <Button kind="secondary" small title={t("roster.log")} onPress={() => router.push({ pathname: "/flight/[id]", params: { id: "new", rosterEventId: e.id } })} /> : null}
                </View>
              </Glass>
            </Pressable>
          );
        }}
      />
    <Fab label={t("roster.addEvent")} onPress={addEvent} />
    </View>
  );
}
