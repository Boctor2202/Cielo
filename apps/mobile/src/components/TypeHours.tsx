import React, { useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { sumTypeHours, type TypeHours as Hours } from "@cielo/core";
import { useApp } from "../state";
import { glass, space, useTheme } from "../theme";
import { Track } from "./Bars";
import { Card, Row, Txt, tap } from "./ui";

/** Lines shown before "Show all". */
const FIRST = 6;

/** Hours on each aircraft type: PIC, SIC, dual and cross-country in sight, the rest one tap away. */
export function TypeHours({ rows, format }: { rows: Hours[]; format: (m: number) => string }) {
  const { t } = useApp();
  const c = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  const max = Math.max(1, ...rows.map((r) => r.totalMin));
  const total = sumTypeHours(rows);
  const time = (m: number) => (m ? format(m) : "—");
  const cell = (label: string, value: string, dim = value === "—") => (
    <View key={label} style={{ flexBasis: "22%", flexGrow: 1, gap: 1 }}>
      <Txt variant="small" style={{ fontSize: 11 }} numberOfLines={1}>{label}</Txt>
      <Txt mono numberOfLines={1} style={{ fontSize: 14, fontWeight: "600" }} color={dim ? c.muted : undefined}>{value}</Txt>
    </View>
  );
  /** keeps the last line on the same columns as the others */
  const blank = (k: number) => Array.from({ length: k }, (_, i) => <View key={`b${i}`} style={{ flexBasis: "22%", flexGrow: 1 }} />);
  const main = (r: Hours) => {
    const extra = [r.picusMin, r.lifusMin, r.instructorMin].filter(Boolean).length;
    return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {cell("PIC", time(r.picMin))}
      {cell("SIC", time(r.sicMin))}
      {cell("Dual", time(r.dualMin))}
      {cell("XC", time(r.xcMin))}
      {/* in sight as soon as there is some: a type flown under supervision only would show four dashes */}
      {r.picusMin ? cell("PICUS", time(r.picusMin)) : null}
      {r.lifusMin ? cell("LIFUS", time(r.lifusMin)) : null}
      {r.instructorMin ? cell("FI", time(r.instructorMin)) : null}
      {extra ? blank(4 - extra) : null}
    </View>
    );
  };
  const rest = (r: Hours) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 10, borderRadius: 12, backgroundColor: glass(c).input }}>
      {cell(t("dash.night"), time(r.nightMin))}
      {cell("IFR", time(r.ifrMin))}
      {cell(t("stats.flightsLabel"), r.flights ? String(r.flights) : "—")}
      {cell(t("dash.landings"), r.landings ? String(r.landings) : "—")}
      {r.simMin || r.carriedMin ? cell(t("stats.sim"), time(r.simMin)) : null}
      {r.simMin || r.carriedMin ? cell(t("stats.carried"), time(r.carriedMin)) : null}
      {r.simMin || r.carriedMin ? blank(2) : null}
    </View>
  );
  const shown = all ? rows : rows.slice(0, FIRST);
  return (
    <Card>
      <Txt variant="h2">{t("stats.byType")}</Txt>
      {shown.map((r, i) => {
        const on = open === (r.type || "-");
        return (
          <Pressable
            key={r.type || "-"}
            onPress={() => (tap(), setOpen(on ? null : r.type || "-"))}
            accessibilityRole="button"
            accessibilityState={{ expanded: on }}
            style={({ pressed }) => ({ gap: 8, paddingTop: i ? 12 : 4, borderTopWidth: i ? 1 : 0, borderTopColor: glass(c).edge, opacity: pressed ? 0.7 : 1 })}
          >
            <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
              <Txt style={{ flex: 1, fontSize: 16, fontWeight: "700" }} numberOfLines={1}>{r.type || t("stats.noType")}</Txt>
              <Txt mono style={{ fontSize: 16, fontWeight: "700" }}>{format(r.totalMin)}</Txt>
              <Ionicons name={on ? "chevron-up" : "chevron-down"} size={16} color={c.muted} />
            </Row>
            <Track ratio={r.totalMin / max} height={6} />
            {main(r)}
            {on ? rest(r) : null}
          </Pressable>
        );
      })}
      {rows.length > FIRST ? (
        <Pressable onPress={() => (tap(), setAll(!all))} hitSlop={8} style={{ alignSelf: "center", paddingVertical: 8 }}>
          <Txt color={c.accent} style={{ fontWeight: "700" }}>{all ? t("stats.showLess") : t("stats.showAll", { n: rows.length })}</Txt>
        </Pressable>
      ) : null}
      {rows.length > 1 ? (
        <View style={{ gap: 8, padding: 12, marginTop: space.sm, borderRadius: 14, borderWidth: 1, borderColor: c.accent + "55", backgroundColor: c.accent + "12" }}>
          <Row style={{ justifyContent: "space-between" }}>
            <Txt style={{ fontWeight: "700" }}>{t("stats.allTypes")}</Txt>
            <Txt mono style={{ fontSize: 16, fontWeight: "700" }} color={c.accent}>{format(total.totalMin)}</Txt>
          </Row>
          {main(total)}
        </View>
      ) : null}
      <Txt variant="small">{t("stats.xcNote")}</Txt>
    </Card>
  );
}
