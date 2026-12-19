import React, { useMemo, useState } from "react";
import { Alert, LayoutAnimation, Platform, Pressable, UIManager, View } from "react-native";
import { Flag } from "../../src/components/Flag";
import { countryName, intlTag, layoverStays, nightsByCountry, nightsByMonth, nightsYears } from "@cielo/core";
import { EXPORT_EN, buildXlsx } from "@cielo/export";
import { Button, Card, EmptyState, Row, Screen, Segmented, Stat, Txt } from "../../src/components/ui";
import { lookupAirport } from "../../src/airports";
import { shareFile } from "../../src/exporters";
import { formatDate } from "../../src/i18n";
import { useApp } from "../../src/state";
import { space, useTheme } from "../../src/theme";

if (Platform.OS === "android") UIManager.setLayoutAnimationEnabledExperimental?.(true);


/**
 * Nights spent on layover per country and year, from the logbook: what a pilot needs for the "frais réels"
 * of the tax return (the per-country rates are applied by the pilot or their accountant).
 */
export default function Nights() {
  const { t, locale, flights, pilot } = useApp();
  const c = useTheme();
  const thisYear = new Date().getUTCFullYear();
  const [year, setYear] = useState(String(thisYear - (new Date().getUTCMonth() < 6 ? 1 : 0)));
  // a month of the year (1-12), or the whole year
  const [month, setMonth] = useState<number | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const stays = useMemo(() => layoverStays(flights, pilot.homeBaseIcao, (i) => lookupAirport(i)?.country), [flights, pilot.homeBaseIcao]);
  // the years with nights in the logbook (this year always), the four latest
  const years = useMemo(() => [...new Set([thisYear, ...nightsYears(stays), Number(year)])].sort((a, b) => b - a).slice(0, 4).map(String), [stays, thisYear, year]);
  const r = useMemo(() => nightsByCountry(stays, Number(year), month ?? undefined), [stays, year, month]);
  const perMonth = useMemo(() => nightsByMonth(stays, Number(year)), [stays, year]);
  const maxMonth = Math.max(1, ...perMonth);
  const monthName = (m: number, style: "long" | "narrow") => new Date(Date.UTC(2026, m - 1, 15)).toLocaleDateString(intlTag(locale), { month: style, timeZone: "UTC" });
  const period = month ? `${year}-${String(month).padStart(2, "0")}` : year;
  const cname = (code: string) => (code === "??" ? t("nights.unknown") : countryName(code, locale) ?? code);

  // exports are in English, whatever the language of the app
  const N = EXPORT_EN.nights;
  const ename = (code: string) => (code === "??" ? N.unknown : countryName(code, "en") ?? code);
  const exportCsv = async () => {
    const lines = [
      [N.country, N.nights, N.stays, N.airports].join(";"),
      ...r.countries.map((x) => [ename(x.country), x.nights, x.stays, x.airports.join(" ")].join(";")),
      "",
      [N.airports, N.country, N.from, N.to, N.nights].join(";"),
      ...r.stays.map((s) => [s.airport, ename(s.country), s.from, s.to, s.nights].join(";")),
    ];
    try {
      await shareFile(`geardown-${N.file}-${period}.csv`, "﻿" + lines.join("\r\n"), "text/csv", "public.comma-separated-values-text");
    } catch (e) {
      Alert.alert(t("common.error"), e instanceof Error ? e.message : String(e));
    }
  };

  const exportXlsx = async () => {
    const bytes = buildXlsx([
      { name: N.sheetCountries, header: true, widths: [28, 10, 10, 40], rows: [[N.country, N.nights, N.stays, N.airports], ...r.countries.map((x) => [ename(x.country), x.nights, x.stays, x.airports.join(", ")]), [N.total, r.total, r.stays.length, ""]] },
      { name: N.sheetStays, header: true, widths: [12, 28, 14, 14, 8], rows: [[N.airports, N.country, N.from, N.to, N.nights], ...r.stays.map((s) => [s.airport, ename(s.country), s.from, s.to, s.nights])] },
    ]);
    try {
      await shareFile(`geardown-${N.file}-${period}.xlsx`, bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "org.openxmlformats.spreadsheetml.sheet");
    } catch (e) {
      Alert.alert(t("common.error"), e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen>
      <Segmented<string> value={year} onChange={(y) => (setYear(y), setMonth(null), setOpen(null))} options={years.map((y) => ({ value: y, label: y }))} />
      {/* nights per month: touch a month to see its countries, touch it again for the whole year */}
      <Card>
        <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
          <Txt style={{ fontWeight: "700", textTransform: "capitalize" }}>{month ? `${monthName(month, "long")} ${year}` : t("nights.wholeYear", { year })}</Txt>
          {month ? (
            <Pressable hitSlop={8} onPress={() => (setMonth(null), setOpen(null))} accessibilityRole="button">
              <Txt variant="small" color={c.accent} style={{ fontWeight: "600" }}>{t("nights.showYear")}</Txt>
            </Pressable>
          ) : null}
        </Row>
        <Row style={{ alignItems: "flex-end", gap: 4, height: 96, marginTop: space.xs }}>
          {perMonth.map((n, i) => {
            const m = i + 1;
            const sel = month === m;
            return (
              <Pressable
                key={m}
                style={{ flex: 1, alignItems: "center", gap: 3 }}
                accessibilityRole="button"
                accessibilityState={{ selected: sel }}
                accessibilityLabel={`${monthName(m, "long")} : ${t("nights.n", { n })}`}
                onPress={() => (setMonth(sel ? null : m), setOpen(null))}
              >
                {n ? <Txt mono variant="small" style={{ fontSize: 10 }} color={sel ? c.accent : c.muted}>{n}</Txt> : null}
                <View style={{ alignSelf: "stretch", height: Math.max(3, (n / maxMonth) * 56), borderRadius: 4, backgroundColor: n ? c.accent : c.muted, opacity: n ? (month && !sel ? 0.35 : 1) : 0.25 }} />
                <Txt variant="small" style={{ fontSize: 11, textTransform: "uppercase", fontWeight: sel ? "700" : "400" }} color={sel ? c.text : c.muted}>{monthName(m, "narrow")}</Txt>
              </Pressable>
            );
          })}
        </Row>
      </Card>
      {!pilot.homeBaseIcao ? <Txt variant="small" color={c.caution}>{t("nights.noBase")}</Txt> : null}
      <Card>
        <Row gap={space.md}>
          <Stat label={t("nights.total")} value={String(r.total)} />
          <Stat label={t("nights.countries")} value={String(r.countries.length)} />
        </Row>
        <Txt variant="small">{t("nights.how", { base: pilot.homeBaseIcao ?? "—" })}</Txt>
      </Card>
      {r.countries.length === 0 ? <EmptyState title={t(month ? "nights.emptyMonth" : "nights.empty")} /> : null}
      {r.countries.map((x) => (
        <Card
          key={x.country}
          onPress={() => {
            // the stays unroll under the country
            LayoutAnimation.configureNext(LayoutAnimation.create(220, "easeInEaseOut", "opacity"));
            setOpen(open === x.country ? null : x.country);
          }}
        >
          <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
            <Row style={{ flex: 1, alignItems: "center" }} gap={10}>
              <Flag code={x.country} />
              <Txt style={{ fontWeight: "700", flex: 1 }}>{cname(x.country)}</Txt>
            </Row>
            <Txt mono style={{ fontWeight: "700", fontSize: 18 }} color={c.accent}>
              {t("nights.n", { n: x.nights })}
            </Txt>
          </Row>
          <Txt variant="small">{t("nights.detail", { stays: x.stays, airports: x.airports.join(", ") })}</Txt>
          {open === x.country ? (
            <View style={{ gap: 4, marginTop: space.xs }}>
              {r.stays
                .filter((s) => s.country === x.country)
                .map((s) => (
                  <Row key={`${s.airport}${s.from}`} style={{ justifyContent: "space-between" }}>
                    <Txt variant="small" mono>{s.airport}</Txt>
                    <Txt variant="small">{`${formatDate(s.from, locale)} → ${formatDate(s.to, locale)}`}</Txt>
                    <Txt variant="small" mono>{s.nights}</Txt>
                  </Row>
                ))}
            </View>
          ) : null}
        </Card>
      ))}
      {r.countries.length ? <Button title={t("nights.exportXlsx")} onPress={() => void exportXlsx()} /> : null}
      {r.countries.length ? <Button kind="secondary" title={t("nights.export")} onPress={() => void exportCsv()} /> : null}
      <Pressable>
        <Txt variant="small" color={c.muted}>{t("nights.note")}</Txt>
      </Pressable>
      <View style={{ height: space.md }} />
    </Screen>
  );
}
