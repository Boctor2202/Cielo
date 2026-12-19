import React, { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { formatDuration, impliedOffDay, intlTag, rosterByDay, rosterCoverage, rosterDayMain, rosterMonthDays, rosterMonthSummary, shiftMonth, type RosterEvent, type RosterEventKind } from "@cielo/core";
import { useApp } from "../state";
import { font, glass, radius, space, useTheme } from "../theme";
import { Glass, tap } from "./ui";
import type { I18nKey } from "../i18n";

/**
 * Roster › Month: the month's figures, then a calendar (a day with a flight: tinted, with a plane and where it ends;
 * a standby: dashed outline and an hourglass; a day off: a plain, faded cell; any other duty: a coloured line); touching a day shows its duties below, in the usual cards.
 */
export function RosterMonth({
  events,
  month,
  onMonth,
  selected,
  onSelect,
  kindColor,
}: {
  events: RosterEvent[];
  month: string;
  onMonth: (m: string) => void;
  selected: string;
  onSelect: (day: string) => void;
  kindColor: (k: string) => string;
}) {
  const { t, locale } = useApp();
  const c = useTheme();
  const days = useMemo(() => rosterMonthDays(month), [month]);
  const byDay = useMemo(() => rosterByDay(events), [events]);
  const cover = useMemo(() => rosterCoverage(events), [events]);
  const sum = useMemo(() => rosterMonthSummary(events, month), [events, month]);
  const today = new Date().toISOString().slice(0, 10);
  const title = new Date(`${month}-01T12:00:00Z`).toLocaleDateString(intlTag(locale), { month: "long", year: "numeric", timeZone: "UTC" });
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 0, 5 + i)).toLocaleDateString(intlTag(locale), { weekday: "short", timeZone: "UTC" }).replace(".", ""));
  const plural = (n: number, one: I18nKey, other: I18nKey) => t(n === 1 ? one : other);
  const chips: [string, string][] = [
    [String(sum.flights), plural(sum.flights, "roster.sumFlights_one", "roster.sumFlights_other")],
    [formatDuration(sum.blockMinutes), t("roster.sumBlock")],
    [String(sum.offDays), plural(sum.offDays, "roster.sumOff_one", "roster.sumOff_other")],
    ...(sum.standbys ? ([[String(sum.standbys), plural(sum.standbys, "roster.sumStandby_one", "roster.sumStandby_other")]] as [string, string][]) : []),
    ...(sum.sims ? ([[String(sum.sims), plural(sum.sims, "roster.sumSim_one", "roster.sumSim_other")]] as [string, string][]) : []),
    ...(sum.leaveDays ? ([[String(sum.leaveDays), plural(sum.leaveDays, "roster.sumLeave_one", "roster.sumLeave_other")]] as [string, string][]) : []),
  ];
  const go = (n: number) => {
    tap();
    const m = shiftMonth(month, n);
    onMonth(m);
    onSelect(today.startsWith(m) ? today : `${m}-01`);
  };
  const arrow = (n: number, label: I18nKey) => (
    <Pressable accessibilityRole="button" accessibilityLabel={t(label)} hitSlop={8} onPress={() => go(n)} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: glass(c).pane, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={n < 0 ? "chevron-back" : "chevron-forward"} size={18} color={c.text} />
    </Pressable>
  );

  return (
    <View style={{ gap: space.sm, marginTop: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        {arrow(-1, "roster.prevMonth")}
        <Pressable onPress={() => (onMonth(today.slice(0, 7)), onSelect(today))} accessibilityRole="button">
          <Text style={{ color: c.text, fontSize: 18, ...font.semibold, textTransform: "capitalize" }}>{title}</Text>
        </Pressable>
        {arrow(1, "roster.nextMonth")}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {chips.map(([n, label]) => (
          <View key={label} style={{ flexDirection: "row", gap: 4, backgroundColor: glass(c).pane, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 5 }}>
            <Text style={{ color: c.text, fontSize: 13, ...font.semibold }}>{n}</Text>
            <Text style={{ color: c.muted, fontSize: 13 }}>{label}</Text>
          </View>
        ))}
      </View>
      <Glass>
        <View style={{ padding: 6 }}>
          <View style={{ flexDirection: "row" }}>
            {weekdays.map((w, i) => (
              <Text key={i} style={{ flex: 1, textAlign: "center", color: c.muted, fontSize: 11, textTransform: "uppercase", marginBottom: 4 }}>{w}</Text>
            ))}
          </View>
          {[0, 1, 2, 3, 4, 5].map((week) => {
            const row = days.slice(week * 7, week * 7 + 7);
            if (week === 5 && !row[0]!.startsWith(month)) return null; // a sixth row only when the month reaches it
            return (
              <View key={week} style={{ flexDirection: "row", gap: 3, marginBottom: 3 }}>
                {row.map((d) => {
                  const inMonth = d.startsWith(month);
                  // a day with nothing on it, inside the roster's span, is a day off (a duty added later replaces it)
                  const main = inMonth ? (rosterDayMain(byDay.get(d) ?? []) ?? (impliedOffDay(d, byDay, cover) ? { kind: "OFF" as const, arrIcao: null } : null)) : null;
                  const sel = d === selected;
                  const label = main ? (main.arrIcao && (main.kind === "FLIGHT" || main.kind === "DEADHEAD") ? main.arrIcao : t(`roster.short.${main.kind as Exclude<RosterEventKind, "FLIGHT" | "DEADHEAD">}` as I18nKey)) : "";
                  const rest = main && (main.kind === "OFF" || main.kind === "REST" || main.kind === "LEAVE");
                  const flying = !!main && (main.kind === "FLIGHT" || main.kind === "DEADHEAD");
                  const legs = flying ? (byDay.get(d) ?? []).filter((e) => e.kind === "FLIGHT" || e.kind === "DEADHEAD").length : 0;
                  return (
                    <Pressable
                      key={d}
                      disabled={!inMonth}
                      accessibilityRole="button"
                      accessibilityState={{ selected: sel }}
                      accessibilityLabel={`${new Date(`${d}T12:00:00Z`).toLocaleDateString(intlTag(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}${main ? `, ${t(`roster.kind.${main.kind}` as I18nKey)}` : ""}`}
                      onPress={() => (tap(), onSelect(d))}
                      style={{
                        flex: 1,
                        height: 50,
                        borderRadius: 8,
                        alignItems: "center",
                        paddingTop: 3,
                        // days off fade back so the working days stand out
                        backgroundColor: inMonth && !rest ? glass(c).input : "transparent",
                        borderWidth: sel ? 2 : 0,
                        borderColor: c.accent,
                        overflow: "hidden",
                      }}
                    >
                      <View style={d === today ? { backgroundColor: c.accent, borderRadius: 9, paddingHorizontal: 5 } : null}>
                        <Text style={{ fontSize: 12, ...font.semibold, color: d === today ? "#06230F" : inMonth ? c.text : c.muted, opacity: inMonth ? 1 : 0.4 }}>{+d.slice(8)}</Text>
                      </View>
                      {main && flying ? (
                        <>
                          {/* a day with a flight stands out: tinted cell, a plane, and where it ends */}
                          <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: kindColor(main.kind), opacity: 0.12 }} />
                          {!sel ? <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 8, borderWidth: 1.5, borderColor: kindColor(main.kind), opacity: 0.55 }} /> : null}
                          <View style={{ position: "absolute", bottom: 15, flexDirection: "row", alignItems: "center", gap: 1 }}>
                            <Ionicons name={main.kind === "DEADHEAD" ? "airplane-outline" : "airplane"} size={13} color={kindColor(main.kind)} style={{ transform: [{ rotate: "-45deg" }] }} />
                            {legs > 1 ? <Text style={{ fontSize: 9, ...font.semibold, color: kindColor(main.kind) }}>{legs}</Text> : null}
                          </View>
                          <Text numberOfLines={1} style={{ position: "absolute", bottom: 2, fontSize: 9.5, ...font.semibold, fontVariant: ["tabular-nums"], color: c.text, letterSpacing: 0.2 }}>
                            {label}
                          </Text>
                        </>
                      ) : main && main.kind === "STANDBY" ? (
                        <>
                          {/* a standby: dashed outline and an hourglass, so it never reads as a flight or a day off */}
                          {!sel ? <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 8, borderWidth: 1.5, borderStyle: "dashed", borderColor: kindColor(main.kind), opacity: 0.7 }} /> : null}
                          <Ionicons name="hourglass-outline" size={12} color={kindColor(main.kind)} style={{ position: "absolute", bottom: 16 }} />
                          <Text numberOfLines={1} style={{ position: "absolute", bottom: 2, fontSize: 9.5, ...font.semibold, color: kindColor(main.kind), letterSpacing: 0.2 }}>
                            {label}
                          </Text>
                        </>
                      ) : main && rest ? (
                        // a day off, rest or leave: a quiet cell, nothing to draw the eye
                        <Text numberOfLines={1} style={{ position: "absolute", bottom: 2, fontSize: 9.5, color: c.muted, letterSpacing: 0.2 }}>
                          {label}
                        </Text>
                      ) : main ? (
                        <>
                          <View style={{ position: "absolute", left: 4, right: 4, bottom: 16, height: 3, borderRadius: 2, backgroundColor: kindColor(main.kind) }} />
                          <Text numberOfLines={1} style={{ position: "absolute", bottom: 2, fontSize: 9.5, fontVariant: ["tabular-nums"], color: rest ? c.muted : c.text, letterSpacing: 0.2 }}>
                            {label}
                          </Text>
                        </>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
        </View>
      </Glass>
    </View>
  );
}
