import React, { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { intlTag, type Flight } from "@cielo/core";
import { Button, Row, Txt, tap } from "./ui";
import { formatMonth } from "../i18n";
import { todayUtc, useApp } from "../state";
import { glass, space, useTheme, withAlpha } from "../theme";

const pad = (n: number) => String(n).padStart(2, "0");
const addMonths = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};

/**
 * A period chosen on a calendar: a tap on the first day, a tap on the last one (one day alone is a period too). The
 * days flown carry a dot, and the button says how many flights the period holds.
 */
export function DateRangeSheet({ open, flights, from, to, onClose, onPick }: {
  open: boolean;
  /** the flights shown in the logbook */
  flights: Flight[];
  /** YYYY-MM-DD, "" when not chosen */
  from: string;
  to: string;
  onClose: () => void;
  onPick: (from: string, to: string) => void;
}) {
  const { t, locale } = useApp();
  const c = useTheme();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [month, setMonth] = useState(todayUtc().slice(0, 7));
  useEffect(() => {
    if (!open) return;
    setA(from);
    setB(to);
    // on the period already chosen, or on the latest flight shown
    setMonth((from || flights.reduce((d, f) => (f.date > d ? f.date : d), "") || todayUtc()).slice(0, 7));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const flown = useMemo(() => new Set(flights.map((f) => f.date)), [flights]);
  const end = b || a;
  const n = a ? flights.filter((f) => f.date >= a && f.date <= end).length : 0;
  const press = (d: string) => {
    tap();
    if (!a || b) return setA(d), setB("");
    if (d < a) return setB(a), setA(d);
    setB(d);
  };

  // Monday-first grid, always six weeks so the buttons do not move from month to month
  const [y, m] = month.split("-").map(Number) as [number, number];
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = Array.from({ length: 42 }, (_, i) => (i < lead || i >= lead + days ? null : `${month}-${pad(i - lead + 1)}`));
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 0, 5 + i)).toLocaleDateString(intlTag(locale), { weekday: "narrow", timeZone: "UTC" }));
  const arrow = (icon: "play-back" | "chevron-back" | "chevron-forward" | "play-forward", by: number, label: string) => (
    <Pressable onPress={() => (tap(), setMonth(addMonths(month, by)))} hitSlop={6} accessibilityRole="button" accessibilityLabel={label} style={{ width: 36, height: 40, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={icon} size={icon.startsWith("play") ? 16 : 22} color={c.accent} />
    </Pressable>
  );

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "center", padding: space.md }} onPress={onClose}>
        <Pressable style={{ width: "100%", maxWidth: 440, alignSelf: "center", backgroundColor: c.bg, borderRadius: 20, borderWidth: 1, borderColor: glass(c).edge, padding: space.md, gap: space.sm }} onPress={() => undefined}>
          <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
            <Row gap={0}>
              {arrow("play-back", -12, t("log.range.prevYear"))}
              {arrow("chevron-back", -1, t("cal.prev"))}
            </Row>
            <Txt style={{ fontWeight: "700", fontSize: 17 }}>{formatMonth(month, locale)}</Txt>
            <Row gap={0}>
              {arrow("chevron-forward", 1, t("cal.next"))}
              {arrow("play-forward", 12, t("log.range.nextYear"))}
            </Row>
          </Row>
          <View style={{ flexDirection: "row" }}>
            {weekdays.map((w, i) => (
              <Txt key={i} variant="small" style={{ flex: 1, textAlign: "center", textTransform: "uppercase" }}>{w}</Txt>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {cells.map((d, i) => {
              if (!d) return <View key={i} style={{ width: `${100 / 7}%`, height: 44 }} />;
              const edge = d === a || d === end;
              const inside = !!a && d > a && d < end;
              return (
                <Pressable key={d} onPress={() => press(d)} accessibilityRole="button" accessibilityLabel={d} accessibilityState={{ selected: edge || inside }} style={{ width: `${100 / 7}%`, height: 44, padding: 2 }}>
                  <View style={{ flex: 1, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: edge ? c.accent : inside ? withAlpha(c.accent, 0.25) : "transparent" }}>
                    <Txt style={{ fontSize: 15, fontWeight: edge || flown.has(d) ? "700" : "400" }} color={edge ? "#fff" : flown.has(d) ? c.text : c.muted}>{Number(d.slice(8))}</Txt>
                    <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: flown.has(d) ? (edge ? "#fff" : c.accent) : "transparent" }} />
                  </View>
                </Pressable>
              );
            })}
          </View>
          <Txt variant="small" style={{ textAlign: "center" }}>{!a ? t("log.range.first") : !b ? t("log.range.last") : t("log.range.again")}</Txt>
          <Button title={t("log.range.pick", { n })} disabled={!n} onPress={() => onPick(a, end)} />
          <Button kind="ghost" title={t("common.cancel")} onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
