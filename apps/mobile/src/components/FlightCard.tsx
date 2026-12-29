import React from "react";
import { View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { cockpit, distanceNm, formatClock, intlTag, loggedMin, pfOrPm, type Flight, type LogbookMonth } from "@cielo/core";
import { airports, lookupAirport } from "../airports";
import { useApp } from "../state";
import { glass, space, useTheme, withAlpha } from "../theme";
import { Row, Txt } from "./ui";

/** Function badges: command green, co-pilot blue, supervised command teal, instruction amber / violet. */
export const FN_TONE: Record<string, string> = { PIC: "#34D399", SIC: "#38BDF8", PICUS: "#2DD4BF", DUAL: "#FBBF24", FI: "#A78BFA", FE: "#E879F9" };
const NIGHT = "#818CF8";
const IFR = "#38BDF8";
const SIM = "#A78BFA";
const PF = "#FBBF24";

/** A tone readable on the light background too. */
const ink = (tone: string, dark: boolean) => (dark ? tone : ({ "#34D399": "#047857", "#38BDF8": "#0369A1", "#2DD4BF": "#0F766E", "#FBBF24": "#B45309", "#A78BFA": "#6D28D9", "#E879F9": "#A21CAF", "#818CF8": "#4338CA" } as Record<string, string>)[tone] ?? tone);

function Tag({ label, tone }: { label: string; tone?: string }) {
  const c = useTheme();
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: tone ? tone + "26" : glass(c).input }}>
      <Txt mono style={{ fontSize: 11.5, fontWeight: "700" }} color={tone ? ink(tone, c.scheme === "dark") : c.muted}>{label}</Txt>
    </View>
  );
}

/** What a month adds up to, above its flights. */
export function MonthSummary({ month, title, format }: { month: LogbookMonth; title: string; format: (m: number) => string }) {
  const { t } = useApp();
  const c = useTheme();
  const top = Math.max(1, ...month.trend.map((x) => x.minutes));
  const s = month.totals;
  const figures = [
    { k: t("log.sum.flights"), v: String(s.flights) },
    ...(s.nightMin ? [{ k: t("log.sum.night"), v: format(s.nightMin) }] : []),
    ...(s.ifrMin ? [{ k: "IFR", v: format(s.ifrMin) }] : []),
    ...(month.pf + month.pm ? [{ k: "PF / PM", v: `${month.pf} / ${month.pm}` }] : []),
    { k: t("log.landingsShort"), v: String(s.landingsDay + s.landingsNight) },
    ...(s.fstdMin ? [{ k: t("stats.sim"), v: format(s.fstdMin) }] : []),
  ];
  return (
    <View style={{ marginHorizontal: space.md, marginTop: space.lg, padding: 16, gap: 12, borderRadius: 20, borderWidth: 1, borderColor: withAlpha(c.accent, 0.35), backgroundColor: withAlpha(c.accent, c.scheme === "dark" ? 0.13 : 0.09) }}>
      <Row style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
        <View style={{ flexShrink: 1 }}>
          <Txt numberOfLines={1} style={{ fontSize: 15, fontWeight: "600" }} color={c.muted}>{title}</Txt>
          <Txt mono style={{ fontSize: 30, fontWeight: "800", lineHeight: 36 }}>{format(month.loggedMin)}</Txt>
        </View>
        <View style={{ width: 138, gap: 3 }} accessible accessibilityLabel={t("dash.m12")}>
          <View style={{ flexDirection: "row", alignItems: "flex-end", height: 36, gap: 3 }}>
            {month.trend.map((x, i) => (
              <View key={x.key} style={{ flex: 1, height: x.minutes ? Math.max(3, (x.minutes / top) * 36) : 2, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: i === 11 ? c.accent : withAlpha(c.accent, 0.35) }} />
            ))}
          </View>
          <Txt variant="small" style={{ fontSize: 11, textAlign: "right" }}>{t("dash.m12")}</Txt>
        </View>
      </Row>
      <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 18, rowGap: 8 }}>
        {figures.map((x) => (
          <View key={x.k}>
            <Txt variant="small" style={{ fontSize: 11.5 }}>{x.k}</Txt>
            <Txt mono style={{ fontSize: 15, fontWeight: "700" }}>{x.v}</Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The date above the flights of a day, with their total. */
export function DayLine({ date, day, format }: { date: string; day: { rows: number; minutes: number }; format: (m: number) => string }) {
  const { t, locale } = useApp();
  const label = new Date(`${date}T12:00:00Z`).toLocaleDateString(intlTag(locale), { weekday: "long", day: "numeric", timeZone: "UTC" });
  return (
    <Row style={{ justifyContent: "space-between", marginHorizontal: space.md + 6, marginTop: 16, marginBottom: 2 }}>
      <Txt style={{ fontSize: 14, fontWeight: "700" }}>{label.charAt(0).toUpperCase() + label.slice(1)}</Txt>
      {day.rows > 1 ? <Txt mono variant="small" style={{ fontWeight: "600" }}>{t("log.monthTotal", { n: day.rows, time: format(day.minutes) })}</Txt> : null}
    </Row>
  );
}

/** The two pilots of a flight, the one in command first, the pilot flying in bold; nothing when the other one is not named. */
export function CockpitLine({ flight }: { flight: Flight }) {
  const { t, pilot } = useApp();
  const c = useTheme();
  const k = cockpit(flight, pilot.fullName);
  if (!k) return null;
  return (
    <Row gap={6} style={{ alignItems: "center" }}>
      <Ionicons name="people-outline" size={14} color={c.muted} />
      <Txt variant="small" numberOfLines={1} style={{ flex: 1, fontSize: 13 }}>
        {k.pilots.map((p, i) => (
          <React.Fragment key={i}>
            {i ? " · " : ""}
            {p.pf ? <Txt style={{ fontSize: 13, fontWeight: "800" }}>{p.name ?? t("log.me")}</Txt> : (p.name ?? t("log.me"))}
            {p.student ? ` (${t("cs.student")})` : ""}
          </React.Fragment>
        ))}
        {k.more.length ? ` ${t("log.crewMore", { n: k.more.length })}` : ""}
      </Txt>
    </Row>
  );
}

/** One flight: the route with its time and distance, block times, function and conditions. */
export function FlightCard({ flight: f, operator, format }: { flight: Flight; operator?: string; format: (m: number) => string }) {
  const { t, locale } = useApp();
  const c = useTheme();
  const role = pfOrPm(f);
  const a = lookupAirport(f.depIcao);
  const b = lookupAirport(f.arrIcao);
  const nm = !f.isFstd && a && b ? Math.round(distanceNm(a, b)) : 0;
  const end = (icao: string, at: string | null | undefined, right?: boolean) => (
    <View style={{ width: 114, alignItems: right ? "flex-end" : "flex-start" }}>
      <Txt mono numberOfLines={1} style={{ fontSize: 21, fontWeight: "800", letterSpacing: 0.3 }}>{icao}</Txt>
      <Txt variant="small" numberOfLines={1} style={{ fontSize: 12.5 }}>{airports().get(icao) ? airports().shortName(icao) : " "}</Txt>
      {at ? <Txt mono style={{ fontSize: 14, fontWeight: "700", marginTop: 2 }}>{formatClock(at)}</Txt> : null}
    </View>
  );
  const under = [f.flightNumber, operator].filter(Boolean).join(" · ");
  return (
    <View style={{ gap: 10 }}>
      {f.isFstd ? (
        <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
          <Row gap={10} style={{ flex: 1, alignItems: "center" }}>
            <View style={{ width: 38, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: SIM + "26" }}>
              <Ionicons name="desktop-outline" size={18} color={ink(SIM, c.scheme === "dark")} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt style={{ fontSize: 17, fontWeight: "700" }}>{t("log.f.fstd")}</Txt>
              <Txt variant="small" numberOfLines={1}>{[f.fstdType, f.aircraftTypeIcao].filter(Boolean).join(" · ")}</Txt>
            </View>
          </Row>
          <Txt mono style={{ fontSize: 18, fontWeight: "800" }} color={c.accent}>{format(loggedMin(f))}</Txt>
        </Row>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
          {end(f.depIcao, f.outUtc)}
          <View style={{ flex: 1, alignItems: "center" }}>
            <Txt mono style={{ fontSize: 15, fontWeight: "800" }} color={c.accent}>{format(f.totalMin)}</Txt>
            <View style={{ alignSelf: "stretch", height: 18, flexDirection: "row", alignItems: "center", gap: 5 }}>
              <View style={{ flex: 1, borderTopWidth: 1.5, borderStyle: "dashed", borderColor: withAlpha(c.accent, 0.6) }} />
              <Ionicons name="airplane" size={16} color={c.accent} />
              <View style={{ flex: 1, borderTopWidth: 1.5, borderStyle: "dashed", borderColor: withAlpha(c.accent, 0.6) }} />
            </View>
            {nm ? <Txt variant="small" style={{ fontSize: 12 }}>{`${nm.toLocaleString(intlTag(locale))} NM`}</Txt> : null}
            {f.outUtc ? <Txt variant="small" style={{ fontSize: 11 }}>UTC</Txt> : null}
          </View>
          {end(f.arrIcao, f.inUtc, true)}
        </View>
      )}
      <CockpitLine flight={f} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: glass(c).edge }}>
        <Tag label={f.function} tone={FN_TONE[f.function]} />
        {role ? <Tag label={role} tone={role === "PF" ? PF : undefined} /> : null}
        {f.nightMin > 0 ? <Tag label={`☾ ${format(f.nightMin)}`} tone={NIGHT} /> : null}
        {f.ifrMin > 0 && !f.isFstd ? <Tag label="IFR" tone={IFR} /> : null}
        {f.signatureId ? <Ionicons name="shield-checkmark" size={15} color={c.success} accessibilityLabel={t("log.signed")} /> : null}
        <Txt mono variant="small" numberOfLines={1} style={{ marginLeft: "auto", fontSize: 12.5 }}>{(f.isFstd ? [] : [f.registration, f.aircraftTypeIcao]).filter(Boolean).join(" · ")}</Txt>
      </View>
      {under ? <Txt variant="small" numberOfLines={1} style={{ fontSize: 12.5 }}>{under}</Txt> : null}
    </View>
  );
}
