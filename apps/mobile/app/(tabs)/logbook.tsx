import React, { useEffect, useMemo, useRef, useState } from "react";
import { OpeningPrompt } from "../../src/components/OpeningPrompt";
import { MonthScrubber } from "../../src/components/MonthScrubber";
import { Alert, Animated, Pressable, ScrollView, SectionList, StyleSheet, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { PRIVATE_OPERATOR, TRAINING_OPERATOR, crewNames, formatClock, formatDuration, logbookMonths, monthName, monthsFlown, operatorIndex, sumFlights, type Flight, type LogbookMonth, intlTag } from "@cielo/core";
import { useWide, Button, Chip, EmptyState, Row, Segmented, Txt, tap } from "../../src/components/ui";
import { Coach } from "../../src/coach";
import { CockpitLine, DayLine, FN_TONE, FlightCard, MonthSummary } from "../../src/components/FlightCard";
import { LogbookCalendar } from "../../src/components/LogbookCalendar";
import Storage from "expo-sqlite/kv-store";
import { formatDate, formatMonth } from "../../src/i18n";
import { useApp } from "../../src/state";
import { signWithSaved } from "../../src/signing";
import { TrashSheet, useDeletedFlights } from "../../src/components/TrashSheet";
import { airports } from "../../src/airports";
import { airlines } from "../../src/airlines";
import { OperatorField } from "../../src/components/OperatorField";
import { BulkEditSheet } from "../../src/components/BulkEditSheet";
import { exportLogbookCsv, exportLogbookPdf, exportLogbookXlsx } from "../../src/exporters";
import { signaturesFor } from "../../src/signing";
import { useSyncStatus } from "../../src/syncStatus";
import { font, glass, mono, space, useTheme, withAlpha } from "../../src/theme";

interface Section {
  key: string;
  title: string;
  month: LogbookMonth;
  data: Flight[];
}

/** cards: one card a flight, with the month's summary; rows: the compact list; calendar: the month grid */
type View3 = "cards" | "rows" | "calendar";

/** a row counts as on screen once a tenth of it shows (the same object each render, as the list requires) */
const VIEWABILITY = { itemVisiblePercentThreshold: 10 };

export default function Logbook() {
  const app = useApp();
  const { access, t, locale, flights, pilot, remove, session, aircraft, putMany, balances } = app;
  const wide = useWide();
  const sync = useSyncStatus();
  // flights changed on this phone and not yet on the server (none to show when not signed in)
  const pendingIds = session ? sync.pendingFlightIds : new Set<string>();
  const c = useTheme();
  const fmt = (m: number) => formatDuration(m, pilot.timeDisplay);

  const [q, setQ] = useState("");
  // cards, compact list or month calendar, remembered on this phone
  const [view, setView] = useState<View3>(() => {
    try {
      const v = Storage.getItemSync("logbook.view");
      return v === "calendar" || v === "rows" ? v : "cards";
    } catch {
      return "cards";
    }
  });
  const pickView = (v: View3) => {
    setView(v);
    try {
      Storage.setItemSync("logbook.view", v);
    } catch {
      /* not kept */
    }
  };
  // filters: year, month, aircraft type, function, conditions (each "" = all)
  const [showFilters, setShowFilters] = useState(false);
  const [fYear, setFYear] = useState("");
  // "01" … "12", in the chosen year or in every year
  const [fMonth, setFMonth] = useState("");
  const [fType, setFType] = useState("");
  const [fFn, setFFn] = useState("");
  const [fCond, setFCond] = useState<"" | "night" | "ifr" | "fstd">("");
  const [fOp, setFOp] = useState("");
  // simulator sessions hidden (remembered on this phone)
  const [hideSim, setHideSim] = useState(() => {
    try {
      return Storage.getItemSync("logbook.hideSim") === "1";
    } catch {
      return false;
    }
  });
  const toggleSim = () => {
    const v = !hideSim;
    setHideSim(v);
    void Storage.setItem("logbook.hideSim", v ? "1" : "0").catch(() => undefined);
  };
  const filtersOn = !!(fYear || fMonth || fType || fFn || fCond || fOp);
  const ops = useMemo(() => operatorIndex(flights, aircraft, airlines()), [flights, aircraft]);
  const years = useMemo(() => [...new Set(flights.map((f) => f.date.slice(0, 4)))].sort().reverse(), [flights]);
  const months = useMemo(() => monthsFlown(flights, fYear), [flights, fYear]);
  /** Another year keeps the month when it was flown that year too. */
  const pickYear = (y: string) => {
    setFYear(y);
    if (fMonth && !monthsFlown(flights, y).includes(fMonth)) setFMonth("");
  };
  const typesFlown = useMemo(() => [...new Set(flights.filter((f) => !f.isFstd && f.aircraftTypeIcao).map((f) => f.aircraftTypeIcao!))].sort(), [flights]);
  const fns = useMemo(() => [...new Set(flights.map((f) => f.function))].sort(), [flights]);
  /** Words all found in the flight (airports, registration, type, flight number, crew, remarks, date), then the filters. */
  const matching = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return flights.filter((f) => {
      if (fType && f.aircraftTypeIcao !== fType) return false;
      if (fFn && f.function !== fFn) return false;
      if (fCond === "night" && !(f.nightMin > 0)) return false;
      if (fCond === "ifr" && !(f.ifrMin > 0 && !f.isFstd)) return false;
      if (fCond === "fstd" && !f.isFstd) return false;
      if (hideSim && f.isFstd) return false;
      if (fOp && (fOp === "-" ? !!ops.of(f) || f.isFstd : ops.of(f) !== fOp)) return false;
      if (!words.length) return true;
      const hay = [f.depIcao, f.arrIcao, f.registration, f.aircraftTypeIcao, f.flightNumber, crewNames(f), f.remarks, f.function, f.date, ops.of(f)].filter(Boolean).join(" ").toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [flights, q, fType, fFn, fCond, fOp, ops, hideSim]);
  // then the dates (the twelve-month chart keeps the other months)
  const shown = useMemo(() => (fYear || fMonth ? matching.filter((f) => f.date.startsWith(fYear) && (!fMonth || f.date.slice(5, 7) === fMonth)) : matching), [matching, fYear, fMonth]);

  // selection, to give flights their operator in one go
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [assignTo, setAssignTo] = useState("");
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const okDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  /** Every flight shown between two dates (both included), added to the selection. */
  const pickRange = () => {
    const from = okDate(rangeFrom) ? rangeFrom : "0000-01-01";
    const to = okDate(rangeTo) ? rangeTo : "9999-12-31";
    setPicked((p) => new Set([...p, ...shown.filter((f) => f.date >= from && f.date <= to).map((f) => f.id)]));
  };
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const stopSelecting = () => (setSelecting(false), setPicked(new Set()), setAssignTo(""), setRangeFrom(""), setRangeTo(""));
  const assign = async (to = assignTo) => {
    const op = to.trim() || undefined;
    const n = picked.size;
    // one write for the whole selection (one at a time reloaded the logbook after each flight)
    const changed = flights.filter((f) => picked.has(f.id) && (f.operator ?? undefined) !== op).map((f) => ({ ...f, operator: op }));
    if (changed.length) await putMany("flights", changed);
    Alert.alert(t("log.assign.title"), op ? t("log.assign.done", { n, op: opLabel(op)! }) : t("log.assign.cleared", { n }));
    stopSelecting();
  };
  // editing, exporting or deleting the selection
  const [bulkOpen, setBulkOpen] = useState(false);
  const pickedFlights = flights.filter((f) => picked.has(f.id) && !f.deletedAt);
  const exportPicked = () => {
    const list = [...pickedFlights].sort((a, b) => a.date.localeCompare(b.date));
    if (!list.length) return;
    const run = (go: (sig: Awaited<ReturnType<typeof signaturesFor>>) => Promise<void>) => void signaturesFor(app.store, list).then(go).catch(() => Alert.alert(t("bulk.exportTitle", { n: list.length }), t("common.error")));
    // the PDF carries forward what was flown before the first flight of the selection
    const before = flights.filter((f) => !f.deletedAt && f.date < list[0]!.date && !picked.has(f.id));
    Alert.alert(t("bulk.exportTitle", { n: list.length }), undefined, [
      { text: t("bulk.pdf"), onPress: () => run((s) => exportLogbookPdf(list, app.balances, pilot, { signatures: s, before })) },
      { text: t("bulk.xlsx"), onPress: () => run((s) => exportLogbookXlsx(list, pilot, { signatures: s })) },
      { text: t("bulk.csv"), onPress: () => run((s) => exportLogbookCsv(list, pilot, { signatures: s })) },
      { text: t("bulk.cancel"), style: "cancel" },
    ]);
  };
  const deletePicked = () => {
    const list = pickedFlights.filter((f) => !f.locked);
    if (!list.length) return;
    Alert.alert(t("bulk.delete"), t("bulk.deleteConfirm", { n: list.length }), [
      { text: t("bulk.cancel"), style: "cancel" },
      {
        text: t("bulk.delete"),
        style: "destructive",
        onPress: async () => {
          const at = new Date().toISOString();
          await putMany("flights", list.map((f) => ({ ...f, deletedAt: at })));
          Alert.alert(t("bulk.delete"), t("bulk.deleted", { n: list.length }));
          stopSelecting();
        },
      },
    ]);
  };
  // the flights deleted by mistake, to restore
  const deletedFlights = useDeletedFlights();
  const [trashOpen, setTrashOpen] = useState(false);
  // signing the selection with the pilot's saved signature
  const [signing, setSigning] = useState(false);
  const pickedUnsigned = flights.filter((f) => picked.has(f.id) && !f.signatureId && !f.deletedAt);
  const pickUnsigned = () => setPicked(new Set(shown.filter((f) => !f.signatureId).map((f) => f.id)));
  const signPicked = () => {
    if (!pilot.signatureDataUrl)
      return Alert.alert(t("mysig.title"), t("mysig.none"), [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("mysig.create"), onPress: () => router.push("/profile") },
      ]);
    const n = pickedUnsigned.length;
    Alert.alert(t("mysig.signN", { n }), t("mysig.confirmMany", { n, total: formatDuration(sumFlights(pickedUnsigned).totalMin, pilot.timeDisplay), name: pilot.fullName }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("mysig.sign"),
        onPress: () => {
          setSigning(true);
          void signWithSaved(app, pickedUnsigned)
            .then((done) => (tap("success"), Alert.alert(t("mysig.title"), t("mysig.done", { n: done })), stopSelecting()))
            .catch((e) => Alert.alert(t("common.error"), e instanceof Error ? e.message : String(e)))
            .finally(() => setSigning(false));
        },
      },
    ]);
  };
  const sum = useMemo(() => sumFlights(shown), [shown]);
  // carried totals (hours from before Geardown): a "Report" line above the flights, counted in the totals,
  // shown when only the year narrows the list (they have no route, aircraft, function or operator, and
  // hours from before Geardown were not flown in the month they are dated from)
  const reports = useMemo(
    () =>
      q.trim() || fMonth || fType || fFn || fCond || fOp
        ? []
        : balances.filter((b) => !b.deletedAt && (!fYear || b.asOfDate.startsWith(fYear))).sort((a, b) => a.asOfDate.localeCompare(b.asOfDate)),
    [balances, q, fMonth, fType, fFn, fCond, fOp, fYear],
  );
  const carried = useMemo(
    () => reports.reduce((x, b) => ({ total: x.total + (b.totalMin || 0) + (hideSim ? 0 : b.fstdMin || 0), night: x.night + (b.nightMin || 0), ifr: x.ifr + (b.ifrMin || 0), ldg: x.ldg + (b.landingsDay || 0) + (b.landingsNight || 0) }), { total: 0, night: 0, ifr: 0, ldg: 0 }),
    [reports, hideSim],
  );
  /** flights the CV cannot place: no operator typed or recognised */
  /** "Private" and "Training" are stored as such and shown in the pilot's language */
  const opLabel = (op?: string) => (op === PRIVATE_OPERATOR ? t("log.op.private") : op === TRAINING_OPERATOR ? t("log.op.training") : op);
  const unassigned = useMemo(() => flights.filter((f) => !f.deletedAt && !f.isFstd && !ops.of(f)).length, [flights, ops]);
  // dismissed: hidden until more flights without an operator come in (private, training… stay as they are)
  const [dismissedAt, setDismissedAt] = useState(0);
  useEffect(() => {
    void Storage.getItem("unassigned-dismissed").then((v) => setDismissedAt(Number(v) || 0)).catch(() => undefined);
  }, []);
  const dismiss = () => {
    setDismissedAt(unassigned);
    void Storage.setItem("unassigned-dismissed", String(unassigned)).catch(() => undefined);
  };
  const airportCount = useMemo(() => new Set(shown.filter((f) => !f.isFstd).flatMap((f) => [f.depIcao, f.arrIcao])).size, [shown]);
  const short = (icao: string) => (airports().get(icao) ? airports().shortName(icao) : "");

  const sections = useMemo<Section[]>(() => {
    return logbookMonths(shown, matching).map((m) => ({ key: m.key, title: formatMonth(m.key, locale), month: m, data: m.flights }));
  }, [shown, matching, locale]);

  const confirmDelete = (f: Flight) =>
    Alert.alert(t("log.deleteTitle"), t("log.deleteBody", { route: `${f.depIcao}–${f.arrIcao}`, date: formatDate(f.date, locale) }), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("common.delete"), style: "destructive", onPress: () => void remove("flights", f.id) },
    ]);

  // back to the top of a long list: an arrow that shows once the pilot has scrolled down, and goes away at the top
  const listRef = useRef<SectionList<Flight>>(null);
  const [far, setFar] = useState(false);
  // and down to the end (the oldest flights), shown until the pilot is there
  const [nearEnd, setNearEnd] = useState(false);
  const topFade = useRef(new Animated.Value(0)).current;
  const endFade = useRef(new Animated.Value(0)).current;
  const topShown = far && view !== "calendar" && !selecting;
  const endShown = !nearEnd && view !== "calendar" && !selecting && sections.length > 0 && shown.length > 12;
  useEffect(() => {
    Animated.timing(topFade, { toValue: topShown ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [topShown, topFade]);
  useEffect(() => {
    Animated.timing(endFade, { toValue: endShown ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [endShown, endFade]);
  const responder = () => (listRef.current as unknown as { getScrollResponder?: () => { scrollTo?: (o: { y: number; animated: boolean }) => void; scrollToEnd?: (o: { animated: boolean }) => void } | null })?.getScrollResponder?.();
  // the far end of a long list is not laid out yet: go to the end again once it is
  const toEnd = () => {
    tap();
    responder()?.scrollToEnd?.({ animated: true });
    setTimeout(() => responder()?.scrollToEnd?.({ animated: false }), 450);
    setTimeout(() => responder()?.scrollToEnd?.({ animated: false }), 900);
  };

  // the lift, month by month: the month at the top of the screen, and a jump to the one picked
  const [scrolling, setScrolling] = useState(false);
  const [monthAt, setMonthAt] = useState(0);
  const monthIndex = useMemo(() => new Map(sections.map((s, i) => [s.key, i])), [sections]);
  const pickedAt = useRef(0);
  const onViewable = useRef(({ viewableItems }: { viewableItems: { section?: { key?: string } }[] }) => {
    // just after a jump the list is still settling: the month picked stays shown
    if (Date.now() - pickedAt.current < 700) return;
    const k = viewableItems[0]?.section?.key;
    if (k !== undefined) setMonthAt(monthIndexRef.current.get(k) ?? 0);
  }).current;
  const monthIndexRef = useRef(monthIndex);
  monthIndexRef.current = monthIndex;
  const sectionCount = useRef(sections.length);
  sectionCount.current = sections.length;
  const pendingMonth = useRef(0);
  const tries = useRef(0);
  const toMonth = (i: number) => {
    setMonthAt(i);
    pendingMonth.current = i;
    pickedAt.current = Date.now();
    tries.current = 0;
    listRef.current?.scrollToLocation({ sectionIndex: i, itemIndex: 0, viewOffset: 0, animated: false });
  };

  return (
    <View style={{ flex: 1, backgroundColor: "transparent" }}>
      <SectionList
        ref={listRef}
        onScroll={(e) => {
          const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
          setFar(contentOffset.y > 900);
          setNearEnd(contentOffset.y + layoutMeasurement.height > contentSize.height - 300);
        }}
        onScrollBeginDrag={() => setScrolling(true)}
        onMomentumScrollEnd={() => setScrolling(false)}
        onScrollEndDrag={(e) => {
          if (!e.nativeEvent.velocity?.y) setScrolling(false);
        }}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={VIEWABILITY}
        onScrollToIndexFailed={(info) => {
          // a month far down, not laid out yet: go near it on the average row height (better known each time), let the
          // rows there be laid out, then to the month itself; a few rounds at most
          if (tries.current++ > 8) return;
          responder()?.scrollTo?.({ y: info.averageItemLength * info.index, animated: false });
          const i = pendingMonth.current;
          setTimeout(() => {
            if (pendingMonth.current === i && i < sectionCount.current) listRef.current?.scrollToLocation({ sectionIndex: i, itemIndex: 0, viewOffset: 0, animated: false });
          }, 60);
        }}
        scrollEventThrottle={64}
        // the lift month by month stands for the scroll bar: iOS's own would make two
        showsVerticalScrollIndicator={!(view !== "calendar" && !selecting && sections.length >= 4)}
        sections={view === "calendar" ? [] : sections}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        keyExtractor={(f) => f.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[{ paddingBottom: 140, paddingTop: space.sm, flexGrow: 1 }, wide ? { width: "100%", maxWidth: 760, alignSelf: "center" } : null]}
        ListHeaderComponent={
          <>
          <OpeningPrompt style={{ marginHorizontal: space.md, marginTop: space.sm }} />
          {flights.length ? (
            <View style={{ marginHorizontal: space.md, marginTop: space.sm, gap: space.sm }}>
              <Coach id="logbook.cards">
                <Segmented<View3>
                  value={view}
                  onChange={pickView}
                  options={[
                    { value: "cards", label: t("log.cards") },
                    { value: "rows", label: t("cal.list") },
                    { value: "calendar", label: t("cal.calendar") },
                  ]}
                />
              </Coach>
              <Row style={{ alignItems: "center" }}>
              <Row style={{ flex: 1, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, backgroundColor: glass(c).strong }}>
                <Ionicons name="search" size={16} color={c.muted} />
                <TextInput
                  style={{ flex: 1, color: c.text, ...font.regular, fontSize: 15 }}
                  placeholder={t("log.searchShort")}
                  accessibilityLabel={t("log.search")}
                  placeholderTextColor={c.muted}
                  value={q}
                  onChangeText={setQ}
                  autoCorrect={false}
                  autoCapitalize="characters"
                  clearButtonMode="while-editing"
                  returnKeyType="search"
                />
              </Row>
              {/* the import (photos, airline PDF, CSV, e-mail): in sight beside the search */}
              <Pressable
                onPress={() => (tap(), router.push("/import" as never))}
                accessibilityRole="button"
                accessibilityLabel={t("uimp.title")}
                style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: c.accent + "66", backgroundColor: c.accent + "1a" }}
              >
                <Ionicons name="download-outline" size={16} color={c.accent} />
                <Txt style={{ fontWeight: "700", fontSize: 14 }} color={c.accent}>{t("log.import")}</Txt>
              </Pressable>
              </Row>
              {unassigned > dismissedAt && fOp !== "-" && access.canWrite ? (
                <Pressable
                  onPress={() => (tap(), setFOp("-"), setSelecting(true))}
                  style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.caution + "66", backgroundColor: c.caution + "1a" }}
                >
                  <Ionicons name="business-outline" size={18} color={c.caution} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Txt style={{ fontWeight: "700" }}>{t("log.unassigned.title", { n: unassigned })}</Txt>
                    <Txt variant="small">{t("log.unassigned.why")}</Txt>
                  </View>
                  <Txt variant="small" color={c.caution} style={{ fontWeight: "700" }}>{t("log.assign.go")}</Txt>
                  <Pressable onPress={() => (tap(), dismiss())} hitSlop={10} accessibilityLabel={t("log.unassigned.dismiss")}>
                    <Ionicons name="close" size={18} color={c.muted} />
                  </Pressable>
                </Pressable>
              ) : null}
              {/* what the selection adds up to */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {[
                  { icon: "time-outline", k: t("log.sum.total"), v: fmt(sum.totalMin + sum.fstdMin + carried.total), lead: true },
                  { icon: "airplane-outline", k: t("log.sum.flights"), v: String(shown.length) },
                  { icon: "moon-outline", k: t("log.sum.night"), v: fmt(sum.nightMin + carried.night) },
                  { icon: "cloud-outline", k: "IFR", v: fmt(sum.ifrMin + carried.ifr) },
                  { icon: "trending-down-outline", k: t("log.sum.landings"), v: String(sum.landingsDay + sum.landingsNight + carried.ldg) },
                  { icon: "location-outline", k: t("log.sum.airports"), v: String(airportCount) },
                ].map((x) => (
                  <View key={x.k} style={{ minWidth: 104, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 14, borderWidth: 1, borderColor: x.lead ? c.accent + "66" : glass(c).edge, backgroundColor: x.lead ? c.accent + "1a" : glass(c).strong }}>
                    <Row gap={4} style={{ alignItems: "center" }}>
                      <Ionicons name={x.icon as keyof typeof Ionicons.glyphMap} size={12} color={x.lead ? c.accent : c.muted} />
                      <Txt variant="small" style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.6 }}>{x.k}</Txt>
                    </Row>
                    <Txt mono style={{ fontSize: 19, fontWeight: "700", marginTop: 2 }} color={x.lead ? c.accent : undefined}>{x.v}</Txt>
                  </View>
                ))}
              </ScrollView>
              <Row style={{ justifyContent: "space-between", alignItems: "center", marginHorizontal: 4 }}>
                <Coach id="logbook.month">
                  <Pressable onPress={() => (tap(), setShowFilters((x) => !x))} hitSlop={14} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Ionicons name="options-outline" size={15} color={filtersOn ? c.accent : c.muted} />
                    <Txt variant="small" color={filtersOn ? c.accent : c.muted}>{filtersOn ? t("log.filtersOn") : t("log.filters")}</Txt>
                  </Pressable>
                </Coach>
                <Pressable onPress={() => (tap(), toggleSim())} hitSlop={14} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name={hideSim ? "checkbox" : "square-outline"} size={15} color={hideSim ? c.accent : c.muted} />
                  <Txt variant="small" color={hideSim ? c.accent : c.muted}>{t("log.hideSim")}</Txt>
                </Pressable>
                {access.canWrite && deletedFlights.length ? (
                  <Pressable onPress={() => (tap(), setTrashOpen(true))} hitSlop={14} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Ionicons name="trash-outline" size={15} color={c.muted} />
                    <Txt variant="small" color={c.muted}>{t("trash.button", { n: deletedFlights.length })}</Txt>
                  </Pressable>
                ) : null}
                {access.canWrite ? (
                  <Pressable onPress={() => (tap(), selecting ? stopSelecting() : setSelecting(true))} hitSlop={14} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Ionicons name="checkbox-outline" size={15} color={selecting ? c.accent : c.muted} />
                    <Txt variant="small" color={selecting ? c.accent : c.muted}>{selecting ? t("log.assign.stop") : t("log.assign.start")}</Txt>
                  </Pressable>
                ) : null}
              </Row>
              {showFilters ? (
                <View style={{ gap: 6 }}>
                  {[
                    { label: t("log.f.year"), value: fYear, set: pickYear, opts: years },
                    { label: t("log.f.month"), value: fMonth, set: setFMonth, opts: months, name: (m: string) => monthName(m, locale) },
                    { label: t("log.f.type"), value: fType, set: setFType, opts: typesFlown },
                    { label: t("log.f.function"), value: fFn, set: setFFn, opts: fns },
                    ...(ops.all.length ? [{ label: t("log.f.operator"), value: fOp, set: setFOp, opts: ops.all }] : []),
                  ].map((g) => (
                    <ScrollView key={g.label} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: "center" }}>
                      <Txt variant="small" style={{ width: 62 }}>{g.label}</Txt>
                      <Chip label={t("log.f.all")} selected={!g.value} onPress={() => g.set("")} />
                      {g.opts.map((o) => (
                        <Chip key={o} label={("name" in g && g.name ? g.name(o) : opLabel(o)) ?? o} selected={g.value === o} onPress={() => g.set(g.value === o ? "" : o)} />
                      ))}
                    </ScrollView>
                  ))}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: "center" }}>
                    <Txt variant="small" style={{ width: 62 }}>{t("log.f.cond")}</Txt>
                    <Chip label={t("log.f.all")} selected={!fCond} onPress={() => setFCond("")} />
                    {(["night", "ifr", "fstd"] as const).map((k) => (
                      <Chip key={k} label={t(`log.f.${k}`)} selected={fCond === k} onPress={() => setFCond(fCond === k ? "" : k)} />
                    ))}
                  </ScrollView>
                  {filtersOn ? (
                    <Pressable onPress={() => (setFYear(""), setFMonth(""), setFType(""), setFFn(""), setFCond(""), setFOp(""))} hitSlop={6} style={{ alignSelf: "flex-start", marginLeft: 4 }}>
                      <Txt variant="small" color={c.accent}>{t("log.f.reset")}</Txt>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
              {view !== "calendar"
                ? reports.map((b) => (
                    <Pressable
                      key={b.id}
                      onPress={() => (tap(), router.navigate("/opening" as never))}
                      accessibilityRole="button"
                      style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: c.accent + "55", backgroundColor: c.accent + "14" }}
                    >
                      <View style={{ width: 38, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: c.accent + "26" }}>
                        <Ionicons name="albums-outline" size={18} color={c.accent} />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Txt style={{ fontWeight: "700" }}>
                          {t("log.report.title")} <Txt variant="small">· {formatDate(b.asOfDate, locale)}</Txt>
                        </Txt>
                        <Txt variant="small" numberOfLines={1}>{b.label || t("log.report.hint")}</Txt>
                      </View>
                      <View style={{ alignItems: "flex-end", gap: 2 }}>
                        <Txt mono style={{ fontSize: 17, fontWeight: "700" }} color={c.accent}>{fmt(b.totalMin + (hideSim ? 0 : b.fstdMin || 0))}</Txt>
                        {b.nightMin > 0 ? <Txt mono variant="small">☾ {fmt(b.nightMin)}</Txt> : null}
                      </View>
                    </Pressable>
                  ))
                : null}
              {view === "calendar" ? <View style={{ marginHorizontal: -space.md }}><LogbookCalendar flights={shown} /></View> : null}
              {view !== "calendar" && (q.trim() || filtersOn) ? (
                <Txt variant="small" style={{ marginTop: 6, marginLeft: 4 }}>
                  {t("log.found", { n: shown.length, time: fmt(sumFlights(shown).totalMin) })}
                </Txt>
              ) : null}
            </View>
          ) : null}
          </>
        }
        ListEmptyComponent={view === "calendar" && flights.length ? undefined : q.trim() || filtersOn ? <EmptyState title={t("log.noMatch")} /> : <EmptyState title={t("log.empty")} hint={t("log.emptyHint")} action={<Button kind="secondary" title={t("uimp.title")} onPress={() => router.push("/import" as never)} />} />}
        renderSectionHeader={({ section }) => view === "cards" ? (
          <MonthSummary month={section.month} title={section.title} format={fmt} />
        ) : (
          <Row style={{ justifyContent: "space-between", marginHorizontal: space.md + 4, marginTop: space.lg, paddingHorizontal: 4, paddingVertical: 6 }}>
            <Txt variant="h2" style={{ fontSize: 20, fontWeight: "700", textTransform: "capitalize" }}>
              {section.title}
            </Txt>
            <Txt mono variant="small">
              {t("log.monthTotal", {
                n: section.data.length,
                time: fmt(section.month.loggedMin),
              })}
            </Txt>
          </Row>
        )}
        renderItem={({ item: f, index, section }) => {
          const first = index === 0;
          const last = index === section.data.length - 1;
          const d = new Date(`${f.date}T12:00:00Z`);
          const pending = pendingIds.has(f.id) ? (
            <Row gap={4} style={{ alignItems: "center" }}>
              <Ionicons name="cloud-upload-outline" size={12} color={c.scheme === "dark" ? "#FBBF24" : "#B45309"} />
              <Txt variant="small" style={{ fontSize: 11 }} color={c.scheme === "dark" ? "#FBBF24" : "#B45309"}>{t(sync.mode === "error" ? "sync.flightRefused" : "sync.flightPending")}</Txt>
            </Row>
          ) : null;
          const box = selecting ? (
            <View style={{ alignSelf: "center", width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: picked.has(f.id) ? c.accent : c.muted, backgroundColor: picked.has(f.id) ? c.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
              {picked.has(f.id) ? <Ionicons name="checkmark" size={15} color="#fff" /> : null}
            </View>
          ) : null;
          const press = {
            onPress: () => {
              tap();
              if (selecting) toggle(f.id);
              else router.push({ pathname: "/flight/[id]", params: { id: f.id } });
            },
            onLongPress: () => {
              tap("medium");
              confirmDelete(f);
            },
            delayLongPress: 350,
          };
          if (view === "cards")
            return (
              <>
                {section.data[index - 1]?.date !== f.date ? <DayLine date={f.date} day={section.month.days[f.date]!} format={fmt} /> : null}
                <Pressable
                  {...press}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    marginHorizontal: space.md,
                    marginTop: 8,
                    padding: 14,
                    borderRadius: 18,
                    borderWidth: 1,
                    borderColor: picked.has(f.id) ? c.accent : glass(c).edge,
                    backgroundColor: picked.has(f.id) ? c.accent + "22" : pressed ? glass(c).pane : glass(c).strong,
                    transform: [{ scale: pressed ? 0.99 : 1 }],
                  })}
                >
                  <Row gap={12}>
                    {box}
                    <View style={{ flex: 1, gap: 8 }}>
                      <FlightCard flight={f} operator={opLabel(ops.of(f))} format={fmt} />
                      {pending}
                    </View>
                  </Row>
                </Pressable>
              </>
            );
          return (
            <Pressable
              {...press}
              style={({ pressed }) => ({
                marginHorizontal: space.md,
                marginTop: first ? space.sm : 0,
                paddingHorizontal: space.md,
                paddingVertical: 12,
                borderTopLeftRadius: first ? 16 : 0,
                borderTopRightRadius: first ? 16 : 0,
                borderBottomLeftRadius: last ? 16 : 0,
                borderBottomRightRadius: last ? 16 : 0,
                borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
                borderBottomColor: glass(c).edge,
                backgroundColor: picked.has(f.id) ? c.accent + "22" : pressed ? glass(c).pane : glass(c).strong,
                transform: [{ scale: pressed ? 0.99 : 1 }],
              })}
            >
              <Row gap={12}>
                {box}
                {/* a coloured edge: night flights indigo, IFR sky, VFR green, simulator violet (as on the website) */}
                <View style={{ width: 3, alignSelf: "stretch", borderRadius: 2, backgroundColor: f.isFstd ? "#A78BFA" : f.nightMin > 0 ? "#818CF8" : f.ifrMin > 0 ? "#38BDF8" : "#34D399" }} />
                {/* date block: day of month, short weekday */}
                <View style={{ width: 44, alignItems: "center", paddingVertical: 4, borderRadius: 10, backgroundColor: glass(c).input }}>
                  <Txt style={{ fontSize: 20, fontWeight: "700", lineHeight: 23 }}>{d.getUTCDate()}</Txt>
                  <Txt variant="small" style={{ fontSize: 11, textTransform: "uppercase" }}>
                    {d.toLocaleDateString(intlTag(locale), { weekday: "short", timeZone: "UTC" }).replace(".", "")}
                  </Txt>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Row gap={6} style={{ alignItems: "center" }}>
                    {f.isFstd ? (
                      <Txt style={{ fontSize: 17, fontWeight: "600" }} color="#A78BFA" numberOfLines={1}>{`${t("log.fstd")} ${f.fstdType ?? ""}`}</Txt>
                    ) : (
                      <View style={{ flex: 1, flexDirection: "row", alignItems: "flex-start" }}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Txt mono style={{ fontSize: 17, fontWeight: "700", letterSpacing: 0.4 }}>{f.depIcao}</Txt>
                          <Txt variant="small" numberOfLines={1} style={{ fontSize: 12 }}>{short(f.depIcao)}</Txt>
                        </View>
                        {/* one length on every row, so the lines stand aligned */}
                        <View style={{ width: 44, height: 22, justifyContent: "center", alignItems: "center", marginHorizontal: 6 }}>
                          <View style={{ position: "absolute", left: 0, right: 0, top: 11, borderTopWidth: 1, borderStyle: "dashed", borderColor: c.accent + "aa" }} />
                          <View style={{ position: "absolute", left: 0, top: 9, width: 5, height: 5, borderRadius: 3, backgroundColor: c.accent }} />
                          <View style={{ position: "absolute", right: 0, top: 9, width: 5, height: 5, borderRadius: 3, backgroundColor: c.accent }} />
                          <Ionicons name="airplane" size={13} color={c.accent} style={{ backgroundColor: "transparent" }} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Txt mono style={{ fontSize: 17, fontWeight: "700", letterSpacing: 0.4 }}>{f.arrIcao}</Txt>
                          <Txt variant="small" numberOfLines={1} style={{ fontSize: 12 }}>{short(f.arrIcao)}</Txt>
                        </View>
                      </View>
                    )}
                  </Row>
                  <Row gap={6} style={{ alignItems: "center", flexWrap: "wrap" }}>
                    <View style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999, backgroundColor: (FN_TONE[f.function] ?? "#94A3B8") + "26" }}>
                      <Txt mono style={{ fontSize: 11.5, fontWeight: "700" }} color={FN_TONE[f.function] ?? c.muted}>{f.function}</Txt>
                    </View>
                    {f.registration ? (
                      <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: glass(c).edge, backgroundColor: glass(c).input }}>
                        <Txt mono style={{ fontSize: 11.5, fontWeight: "600" }}>{f.registration}</Txt>
                      </View>
                    ) : null}
                    <Txt variant="small" numberOfLines={1} style={{ flexShrink: 1 }}>
                      {[f.aircraftTypeIcao, !f.isFstd && f.outUtc ? `${formatClock(f.outUtc)}–${formatClock(f.inUtc)}` : "", f.flightNumber, opLabel(ops.of(f))].filter(Boolean).join(" · ")}
                    </Txt>
                  </Row>
                  <CockpitLine flight={f} />
                  {pending}
                </View>
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <View style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, backgroundColor: withAlpha(c.accent, c.scheme === "dark" ? 0.16 : 0.1) }}>
                    <Txt mono style={{ fontWeight: "700", fontSize: 15 }} color={c.accent}>
                      {fmt(f.isFstd ? f.fstdMin : f.totalMin)}
                    </Txt>
                  </View>
                  <Row gap={6} style={{ alignItems: "center" }}>
                    {f.nightMin > 0 ? (
                      <Txt mono variant="small" style={{ fontSize: 12 }} color="#818CF8">
                        ☾ {fmt(f.nightMin)}
                      </Txt>
                    ) : null}
                    {f.ifrMin > 0 && !f.isFstd ? (
                      <Txt mono variant="small" style={{ fontSize: 11, fontWeight: "700" }} color="#38BDF8">IFR</Txt>
                    ) : null}
                    {f.signatureId ? <Ionicons name="shield-checkmark" size={13} color={c.success} /> : null}
                  </Row>
                </View>
              </Row>
            </Pressable>
          );
        }}
      />
      <TrashSheet open={trashOpen} onClose={() => setTrashOpen(false)} />
      <BulkEditSheet
        open={bulkOpen}
        flights={pickedFlights}
        onClose={() => setBulkOpen(false)}
        onDone={(n) => {
          setBulkOpen(false);
          Alert.alert(t("bulk.edit"), t("bulk.done", { n }));
        }}
      />
      {selecting ? (
        <View style={{ position: "absolute", left: 12, right: 12, bottom: 24, gap: 8, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: "rgba(255,255,255,0.15)", backgroundColor: "rgba(6,18,38,0.97)" }}>
          <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
            <Txt color="#fff" style={{ fontWeight: "700" }}>{t("log.assign.picked", { n: picked.size })}</Txt>
            <Pressable onPress={() => setPicked(new Set(shown.map((f) => f.id)))} hitSlop={8}>
              <Txt variant="small" color={c.accent} style={{ fontWeight: "700" }}>{t("log.assign.all", { n: shown.length })}</Txt>
            </Pressable>
          </Row>
          {/* a date range, added to the selection */}
          <Row gap={6} style={{ alignItems: "center" }}>
            {[
              { v: rangeFrom, set: setRangeFrom, ph: t("log.assign.from") },
              { v: rangeTo, set: setRangeTo, ph: t("log.assign.to") },
            ].map((x) => (
              <TextInput
                key={x.ph}
                style={{ flex: 1, color: "#fff", ...mono, fontSize: 14, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.1)" }}
                placeholder={x.ph}
                placeholderTextColor="rgba(255,255,255,0.45)"
                keyboardType="number-pad"
                maxLength={10}
                value={x.v}
                // digits only: 20261101 → 2026-11-01
                onChangeText={(s) => {
                  const d = s.replace(/\D/g, "").slice(0, 8);
                  x.set(d.length > 6 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d);
                }}
              />
            ))}
            <Pressable disabled={!okDate(rangeFrom) && !okDate(rangeTo)} onPress={pickRange} style={{ paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, backgroundColor: okDate(rangeFrom) || okDate(rangeTo) ? c.accent + "33" : "rgba(255,255,255,0.06)" }}>
              <Ionicons name="calendar" size={16} color={c.accent} />
            </Pressable>
          </Row>
          <OperatorField value={assignTo} onChange={setAssignTo} known={ops.all} placeholder={t("log.assign.placeholder")} dark />
          {ops.all.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} keyboardShouldPersistTaps="handled">
              {ops.all.filter((o) => o !== PRIVATE_OPERATOR && o !== TRAINING_OPERATOR).slice(0, 8).map((o) => (
                <Chip key={o} label={o} selected={assignTo === o} onPress={() => setAssignTo(o)} />
              ))}
            </ScrollView>
          ) : null}
          {/* private and training flights: not a company, never an experience on the CV */}
          <Row gap={8}>
            {[PRIVATE_OPERATOR, TRAINING_OPERATOR].map((x) => (
              <Pressable key={x} disabled={!picked.size} onPress={() => void assign(x)} style={{ flex: 1, alignItems: "center", paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.25)", opacity: picked.size ? 1 : 0.5 }}>
                <Txt color="#fff">{opLabel(x)}</Txt>
              </Pressable>
            ))}
          </Row>
          {access.has("signature") ? (
            <Row gap={8}>
              <Pressable onPress={pickUnsigned} style={{ paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" }}>
                <Txt color="#fff">{t("mysig.unsigned", { n: shown.filter((f) => !f.signatureId).length })}</Txt>
              </Pressable>
              <Pressable disabled={!pickedUnsigned.length || signing} onPress={signPicked} style={{ flex: 1, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, borderColor: c.accent, opacity: pickedUnsigned.length ? 1 : 0.5 }}>
                <Ionicons name="create-outline" size={16} color={c.accent} />
                <Txt color={c.accent} style={{ fontWeight: "700" }}>{t("mysig.signN", { n: pickedUnsigned.length })}</Txt>
              </Pressable>
            </Row>
          ) : null}
          <Row gap={8}>
            {[
              { k: "edit", icon: "create-outline" as const, label: t("bulk.edit"), on: () => setBulkOpen(true), color: c.accent },
              { k: "export", icon: "share-outline" as const, label: t("bulk.export"), on: exportPicked, color: "#fff" },
              { k: "delete", icon: "trash-outline" as const, label: t("bulk.delete"), on: deletePicked, color: "#FF8A9A" },
            ].map((b) => (
              <Pressable key={b.k} disabled={!picked.size} onPress={() => (tap(), b.on())} style={{ flex: 1, flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center", paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: b.k === "edit" ? c.accent : "rgba(255,255,255,0.25)", opacity: picked.size ? 1 : 0.5 }}>
                <Ionicons name={b.icon} size={16} color={b.color} />
                <Txt color={b.color} style={{ fontWeight: "700" }}>{b.label}</Txt>
              </Pressable>
            ))}
          </Row>
          <Row gap={8}>
            <Pressable disabled={!picked.size} onPress={() => void assign()} style={{ flex: 1, alignItems: "center", paddingVertical: 11, borderRadius: 12, backgroundColor: picked.size ? c.accent : c.accent + "55" }}>
              <Txt color="#fff" style={{ fontWeight: "700" }}>{assignTo.trim() ? t("log.assign.go") : t("log.assign.clear")}</Txt>
            </Pressable>
            <Pressable onPress={stopSelecting} style={{ paddingHorizontal: 16, paddingVertical: 11, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.08)" }}>
              <Txt color="#fff">{t("log.assign.stop")}</Txt>
            </Pressable>
          </Row>
        </View>
      ) : null}
      {view !== "calendar" && !selecting ? (
        <MonthScrubber
          months={sections.map((s) => ({ key: s.key, label: s.title }))}
          current={monthAt}
          active={scrolling}
          onPick={toMonth}
          top={110}
          bottom={220}
        />
      ) : null}
      <Animated.View pointerEvents={endShown ? "auto" : "none"} style={{ position: "absolute", right: 18, bottom: 108, opacity: endFade, transform: [{ scale: endFade.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("log.toEnd")}
          hitSlop={8}
          onPress={toEnd}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: c.surface, borderWidth: 1, borderColor: c.accent, opacity: pressed ? 0.8 : 0.95, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } })}
        >
          <Ionicons name="arrow-down" size={22} color={c.accent} />
        </Pressable>
      </Animated.View>
      <Animated.View pointerEvents={topShown ? "auto" : "none"} style={{ position: "absolute", right: 18, bottom: endShown ? 160 : 108, opacity: topFade, transform: [{ scale: topFade.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("log.toTop")}
          hitSlop={8}
          onPress={() => (tap(), responder()?.scrollTo?.({ y: 0, animated: true }))}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: c.accent, opacity: pressed ? 0.8 : 0.95, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } })}
        >
          <Ionicons name="arrow-up" size={22} color="#fff" />
        </Pressable>
      </Animated.View>
    </View>
  );
}
