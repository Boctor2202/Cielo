import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import {
  bodyClock,
  clockMinute,
  fatigueWeek,
  formatDuration,
  homeOf,
  layoverSleepPlans,
  minuteLabel,
  recovery,
  WOCL_FROM_MIN,
  WOCL_TO_MIN,
  type LayoverSleepPlan,
} from "@cielo/core";
import { Card, Chip, Row, Screen, Txt } from "../../src/components/ui";
import { Requires } from "../../src/components/Access";
import { lookupAirport } from "../../src/airports";
import { useApp } from "../../src/state";
import { useFtlSettings } from "../../src/ftlSettings";
import { ensureNotificationPermission } from "../../src/notifications";
import { fatigueOptions, scheduleSleepReminders, setSleepRemindersOn, sleepRemindersOn } from "../../src/sleepReminders";
import type { I18nKey } from "../../src/i18n";
import { glass, space, useTheme } from "../../src/theme";

const H = 3_600_000;
const MIN = 60_000;
const NIGHT = { text: "#eef2ff", soft: "#aab6d8", violet: "#c4b5fd", sleep: "#7c6cf0", nap: "#a5b4fc", duty: "#f8fafc", low: "rgba(248,113,113,.35)", bodyNight: "rgba(129,140,248,.22)" };

/** "18:00" on a clock with this UTC offset. */
const at = (iso: string, offsetMin: number) => minuteLabel(clockMinute(iso, offsetMin));
/** "+6 h", "−5 h 30" */
const shiftLabel = (min: number) => {
  const a = Math.abs(min);
  return `${min >= 0 ? "+" : "−"}${Math.floor(a / 60)} h${a % 60 ? ` ${String(a % 60).padStart(2, "0")}` : ""}`;
};
const cityOf = (icao?: string) => {
  if (!icao) return "";
  const a = lookupAirport(icao) as { city?: string; name?: string } | undefined;
  return a?.city || a?.name || icao;
};

export default function SleepScreen() {
  return (
    <Requires feature="roster">
      <Sleep />
    </Requires>
  );
}

function Sleep() {
  const { t, locale, rosterEvents } = useApp();
  const c = useTheme();
  const { settings } = useFtlSettings();
  const opts = useMemo(() => fatigueOptions(settings), [settings]);
  const [now] = useState(() => new Date().toISOString());
  const plans = useMemo(() => layoverSleepPlans(rosterEvents, now, opts), [rosterEvents, now, opts]);
  const rec = useMemo(() => recovery(rosterEvents, now, opts), [rosterEvents, now, opts]);
  const week = useMemo(() => fatigueWeek(rosterEvents, now, opts), [rosterEvents, now, opts]);
  const [pick, setPick] = useState(0);
  const plan = plans[Math.min(pick, plans.length - 1)];
  const home = useMemo(() => homeOf(rosterEvents, opts).base, [rosterEvents, opts]);
  const homeCity = home ? cityOf(home) : t("sleep.base");
  const days = (n: number) => t(n === 1 ? "sleep.day1" : "sleep.dayN", { n });

  return (
    <Screen>
      <Txt variant="small">{t("sleep.subtitle")}</Txt>
      <Reminders />

      {!plans.length ? (
        <Card>
          <Txt variant="muted">{t("sleep.noLayover")}</Txt>
          <Pressable onPress={() => router.navigate("/roster")}>
            <Txt color={c.accent} style={{ fontWeight: "600" }}>{t("more.roster")} ›</Txt>
          </Pressable>
        </Card>
      ) : (
        <>
          {plans.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {plans.map((p, i) => (
                <Chip
                  key={p.id}
                  label={`${new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: p.zone }).format(new Date(p.releaseUtc))} · ${p.airportIcao}`}
                  selected={p === plan}
                  onPress={() => setPick(i)}
                />
              ))}
            </ScrollView>
          ) : null}
          {plan ? <SleepCard plan={plan} now={now} city={cityOf(plan.airportIcao)} homeCity={homeCity} /> : null}
        </>
      )}

      <Card>
        <Txt variant="h2">{t("sleep.recoveryTitle")}</Txt>
        <Row gap={space.md} style={{ alignItems: "center" }}>
          <Ring days={rec.days} label={days(rec.days)} />
          <View style={{ flex: 1, gap: 4 }}>
            {rec.backAtBaseUtc ? (
              <Txt style={{ fontWeight: "600" }}>
                {t("sleep.backAtBase", { date: new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(new Date(rec.backAtBaseUtc)) })}
              </Txt>
            ) : null}
            <Txt variant="small" color={c.text}>
              {rec.days === 0
                ? Math.abs(rec.tripShiftMin) >= 120
                  ? t("sleep.inStepAfterTrip", { shift: shiftLabel(rec.tripShiftMin) })
                  : t("sleep.inStep")
                : t(rec.direction === "east" ? "sleep.behindEast" : "sleep.behindWest", { shift: shiftLabel(Math.abs(rec.shiftMin)), days: days(rec.days) })}
            </Txt>
            <Txt variant="small" style={{ fontSize: 11.5 }}>{t("sleep.recoveryRule")}</Txt>
          </View>
        </Row>
      </Card>

      <Card>
        <Txt variant="h2">{t("sleep.weekTitle")}</Txt>
        <View style={styles.stats}>
          <Stat icon="sunny-outline" iconColor={c.caution} value={String(week.earlyStarts)} label={t("sleep.earlyStarts")} tone={week.earlyStarts >= 3 ? "watch" : week.earlyStarts ? "info" : "ok"} />
          <Stat icon="moon-outline" iconColor={c.warning} value={String(week.woclDuties)} label={t("sleep.woclDuties")} tone={week.woclDuties >= 2 ? "watch" : week.woclDuties ? "info" : "ok"} />
          <Stat icon="globe-outline" iconColor={c.accent} value={`${week.zonesCrossedH} h`} label={t("sleep.zones")} tone="info" />
          <Stat
            icon="bed-outline"
            iconColor={c.success}
            value={week.shortestRestMin != null ? formatDuration(week.shortestRestMin).replace(":", " h ") : "—"}
            label={t("sleep.shortestRest")}
            tone={week.shortestRestMin == null ? "info" : week.shortestRestMin < 12 * 60 ? "watch" : "ok"}
          />
        </View>
      </Card>

      <Card>
        <Row style={{ justifyContent: "space-between" }}>
          <Txt variant="h2" style={{ flex: 1 }}>{t("sleep.chartTitle")}</Txt>
          <Txt variant="small">{t("sleep.chartScale")}</Txt>
        </Row>
        <WeekChart week={week} locale={locale} />
        <Row style={{ flexWrap: "wrap" }} gap={space.md}>
          <Legend color={c.accent} text={t("sleep.legendDuty")} />
          <Legend color={c.caution} text={t("sleep.legendEarly")} />
          <Legend color={c.warning} text={t("sleep.legendWocl")} />
          <Legend color="rgba(220,38,38,.3)" text={t("sleep.legendWoclBand")} />
        </Row>
      </Card>

      <Row style={{ alignItems: "flex-start" }}>
        <Ionicons name="information-circle-outline" size={15} color={c.muted} />
        <Txt variant="small" style={{ flex: 1, fontSize: 12 }}>{t("sleep.disclaimer")}</Txt>
      </Row>
    </Screen>
  );
}

function Reminders() {
  const { t, rosterEvents } = useApp();
  const { settings } = useFtlSettings();
  const [on, setOn] = useState(sleepRemindersOn);
  const toggle = async (v: boolean) => {
    if (v && !(await ensureNotificationPermission().catch(() => false))) return;
    setSleepRemindersOn(v);
    setOn(v);
    void scheduleSleepReminders(rosterEvents, settings, t).catch(() => undefined);
  };
  return (
    <Card>
      <Row style={{ justifyContent: "space-between" }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt>{t("sleep.remind")}</Txt>
          <Txt variant="small" style={{ fontSize: 12 }}>{t("sleep.remindHint")}</Txt>
        </View>
        <Switch value={on} onValueChange={(v) => void toggle(v)} />
      </Row>
    </Card>
  );
}

// ------------------------------------------------------------------ sleep card (night)

function SleepCard({ plan, now, city, homeCity }: { plan: LayoverSleepPlan; now: string; city: string; homeCity: string }) {
  const { t, locale, rosterEvents } = useApp();
  const { settings } = useFtlSettings();
  const opts = useMemo(() => fatigueOptions(settings), [settings]);
  // the clocks: now when the pilot is there, else at the release
  const there = now >= plan.releaseUtc && now < plan.nextReportUtc;
  const ref = there ? now : plan.releaseUtc;
  const b = useMemo(() => bodyClock(rosterEvents, ref, opts), [rosterEvents, ref, opts]);
  const bodyOffset = b?.bodyOffsetMin ?? plan.bodyOffsetMin;
  const localOffset = plan.localOffsetMin;
  const shift = plan.shiftMin;
  const main = plan.sleeps[0];
  const day = (iso: string) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: plan.zone }).format(new Date(iso));
  const lt = (iso: string) => at(iso, localOffset);
  const bodyCity = b?.onHomeTime ? homeCity : Math.abs(bodyOffset - localOffset) < 30 ? city : undefined;

  return (
    <View style={styles.night}>
      <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="nightBg" x1="0" y1="0" x2="0.6" y2="1">
            <Stop offset="0" stopColor="#0d1b3a" />
            <Stop offset="0.5" stopColor="#18295a" />
            <Stop offset="1" stopColor="#2a2f6b" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#nightBg)" />
      </Svg>
      <View style={{ gap: 2 }}>
        <Txt style={{ fontSize: 20, fontWeight: "700" }} color={NIGHT.text}>{t("sleep.layoverTitle", { city })}</Txt>
        <Txt variant="small" color={NIGHT.soft}>{plan.airportIcao} · {t("sleep.onGround", { d: formatDuration(plan.groundMin).replace(":", " h ") })}</Txt>
      </View>

      {/* clocks */}
      <View style={[styles.panel, { flexDirection: "row", justifyContent: "space-around", alignItems: "center" }]}>
        <Clock minute={clockMinute(ref, localOffset)} label={t(there ? "sleep.localNow" : "sleep.localAtRelease")} sub={city} />
        <View style={{ alignItems: "center", gap: 2, maxWidth: 80 }}>
          <Txt style={{ fontSize: 17, fontWeight: "700" }} color={NIGHT.violet}>{shiftLabel(shift)}</Txt>
          <Txt variant="small" color={NIGHT.soft} style={{ fontSize: 11, textAlign: "center" }}>
            {Math.abs(shift) < 30 ? t("sleep.inStepShort") : plan.strategy === "base" ? t("sleep.notAdjusted") : t("sleep.adjusting")}
          </Txt>
        </View>
        <Clock minute={clockMinute(ref, bodyOffset)} label={t("sleep.body")} sub={bodyCity ? t("sleep.onTimeOf", { city: bodyCity }) : t("sleep.between")} body />
      </View>

      {/* tonight */}
      <View style={[styles.panel, { borderColor: "rgba(167,139,250,.45)", backgroundColor: "rgba(139,92,246,.22)" }]}>
        {main ? (
          <>
            <Txt style={{ fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.6 }} color={NIGHT.violet}>
              {t("sleep.sleepWindow", { day: day(main.fromUtc) })}
            </Txt>
            <Txt style={{ fontSize: 30, fontWeight: "800", fontVariant: ["tabular-nums"] }} color={NIGHT.text}>
              {lt(main.fromUtc)} <Txt style={{ fontSize: 26 }} color={NIGHT.violet}>→</Txt> {lt(main.toUtc)}
            </Txt>
            <Txt variant="small" color="#d6ddf3">
              {plan.strategy === "base" ? t("sleep.strategyBase", { city: homeCity }) : t("sleep.strategyLocal", { city })} {t("sleep.wakeBy", { time: lt(plan.wakeByUtc) })}
            </Txt>
            {plan.sleeps.length > 1 ? (
              <Txt variant="small" color={NIGHT.soft} style={{ fontSize: 12 }}>
                {t("sleep.nextNights")} {plan.sleeps.slice(1).map((s) => `${day(s.fromUtc)} ${lt(s.fromUtc)} → ${lt(s.toUtc)}`).join(" · ")}
              </Txt>
            ) : null}
          </>
        ) : (
          <Txt variant="small" color={NIGHT.text}>{t("sleep.noSleepWindow")}</Txt>
        )}
        <Tracks plan={plan} />
      </View>

      {/* advice */}
      {plan.nap ? (
        <Advice icon="moon" tint={NIGHT.nap} title={t("sleep.napTitle", { from: lt(plan.nap.fromUtc), to: lt(plan.nap.toUtc) })} text={t("sleep.napText", { wake: lt(plan.wakeByUtc) })} />
      ) : null}
      <Advice
        icon="airplane"
        tint={plan.nextDuty.inWocl ? "#fca5a5" : "#d6ddf3"}
        title={plan.nextDuty.earlyStart ? t("sleep.nextEarly") : plan.nextDuty.inWocl ? t("sleep.nextWocl") : t("sleep.nextDay")}
        text={t("sleep.nextText", { report: lt(plan.nextReportUtc), body: minuteLabel(plan.nextDuty.reportBodyMin) })}
      />
      {plan.light ? (
        <Advice
          icon="sunny"
          tint="#fcd34d"
          title={t("sleep.lightTitle")}
          text={t("sleep.lightText", { seekFrom: lt(plan.light.seekFromUtc), seekTo: lt(plan.light.seekToUtc), avoidFrom: lt(plan.light.avoidFromUtc), avoidTo: lt(plan.light.avoidToUtc) })}
        />
      ) : null}
    </View>
  );
}

function Advice({ icon, tint, title, text }: { icon: React.ComponentProps<typeof Ionicons>["name"]; tint: string; title: string; text: string }) {
  return (
    <View style={[styles.panel, { flexDirection: "row", gap: 10, padding: 10 }]}>
      <View style={[styles.adviceIcon, { backgroundColor: tint + "33" }]}>
        <Ionicons name={icon} size={16} color={tint} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Txt style={{ fontWeight: "700", fontSize: 14 }} color={NIGHT.text}>{title}</Txt>
        <Txt variant="small" color="#b9c3e3" style={{ fontSize: 12.5 }}>{text}</Txt>
      </View>
    </View>
  );
}

function Clock({ minute, label, sub, body }: { minute: number; label: string; sub: string; body?: boolean }) {
  const h = (minute / 60) % 12;
  const m = minute % 60;
  const hand = (deg: number, len: number) => {
    const r = ((deg - 90) * Math.PI) / 180;
    return { x2: 36 + len * Math.cos(r), y2: 36 + len * Math.sin(r) };
  };
  return (
    <View style={{ alignItems: "center", gap: 2, flex: 1 }}>
      <Svg width={72} height={72} viewBox="0 0 72 72">
        <Defs>
          <LinearGradient id="bodyClock" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#8b5cf6" />
            <Stop offset="1" stopColor="#6366f1" />
          </LinearGradient>
        </Defs>
        <Circle cx={36} cy={36} r={32} fill={body ? "url(#bodyClock)" : "rgba(255,255,255,0.06)"} stroke={body ? "none" : "rgba(255,255,255,0.25)"} strokeWidth={2} />
        {[0, 90, 180, 270].map((d) => {
          const a = hand(d, 28);
          const b = hand(d, 24);
          return <Line key={d} x1={a.x2} y1={a.y2} x2={b.x2} y2={b.y2} stroke={body ? "#ede9fe" : NIGHT.soft} strokeWidth={2} strokeLinecap="round" />;
        })}
        <Line x1={36} y1={36} {...hand(h * 30 + m * 0.5, 17)} stroke="#fff" strokeWidth={3.5} strokeLinecap="round" />
        <Line x1={36} y1={36} {...hand(m * 6, 25)} stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />
        <Circle cx={36} cy={36} r={3} fill="#fff" />
      </Svg>
      <Txt style={{ fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5 }} color={NIGHT.soft}>{label}</Txt>
      <Txt style={{ fontSize: 22, fontWeight: "800", fontVariant: ["tabular-nums"] }} color={NIGHT.text}>{minuteLabel(minute)}</Txt>
      <Txt variant="small" color={NIGHT.soft} style={{ fontSize: 11.5, textAlign: "center" }} numberOfLines={2}>{sub}</Txt>
    </View>
  );
}

type Span = { left: `${number}%`; width: `${number}%` };

/** One bar per local day of the layover: the body's night, its low, sleep, nap and duty. */
function Tracks({ plan }: { plan: LayoverSleepPlan }) {
  const { t, locale } = useApp();
  const off = plan.localOffsetMin;
  const bodyOffset = plan.bodyOffsetMin;
  const release = Date.parse(plan.releaseUtc);
  const end = Date.parse(plan.nextReleaseUtc);
  const firstDay = release - clockMinute(plan.releaseUtc, off) * MIN;
  const days: number[] = [];
  for (let d = firstDay; d < end && days.length < 8; d += 24 * H) days.push(d);
  const span = (from: number, to: number, d: number): Span | null => {
    const a = Math.max(from, d);
    const b = Math.min(to, d + 24 * H);
    return b > a ? { left: `${((a - d) / (24 * H)) * 100}%`, width: `${((b - a) / (24 * H)) * 100}%` } : null;
  };
  // the body's night and low on the local day: from body minutes, repeated each day
  const bodyBand = (fromMin: number, lenMin: number, d: number) => {
    const out: Span[] = [];
    const startBody = clockMinute(new Date(d).toISOString(), bodyOffset);
    for (let k = -1; k <= 1; k++) {
      const s = d + (fromMin - startBody + k * 1440) * MIN;
      const sp = span(s, s + lenMin * MIN, d);
      if (sp) out.push(sp);
    }
    return out;
  };
  return (
    <View style={{ gap: 6, marginTop: 6 }}>
      {days.map((d) => {
        const duty = span(Date.parse(plan.nextReportUtc), end, d);
        const nap = plan.nap ? span(Date.parse(plan.nap.fromUtc), Date.parse(plan.nap.toUtc), d) : null;
        return (
          <View key={d} style={{ gap: 3 }}>
            <Txt style={{ fontSize: 11.5, fontWeight: "700", textTransform: "capitalize" }} color={NIGHT.soft}>
              {new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(d + off * MIN + 12 * H))}
            </Txt>
            <View style={styles.track}>
              {bodyBand(23 * 60, 8 * 60, d).map((s, i) => <View key={`n${i}`} style={[styles.band, s, { backgroundColor: NIGHT.bodyNight }]} />)}
              {bodyBand(WOCL_FROM_MIN, WOCL_TO_MIN - WOCL_FROM_MIN, d).map((s, i) => <View key={`w${i}`} style={[styles.band, s, { backgroundColor: NIGHT.low }]} />)}
              {plan.sleeps.map((w, i) => {
                const s = span(Date.parse(w.fromUtc), Date.parse(w.toUtc), d);
                return s ? <Block key={`s${i}`} span={s} color={NIGHT.sleep} text={t("sleep.blockSleep")} ink="#fff" /> : null;
              })}
              {nap ? <Block span={nap} color={NIGHT.nap} text={t("sleep.blockNap")} ink="#1e1b4b" /> : null}
              {duty ? <Block span={duty} color={NIGHT.duty} text={t("sleep.blockDuty")} ink="#0e2a47" /> : null}
            </View>
          </View>
        );
      })}
      <Row style={{ justifyContent: "space-between" }}>
        {["00", "06", "12", "18", "24"].map((h) => (
          <Txt key={h} style={{ fontSize: 10 }} color="#8f9cc4">{h}</Txt>
        ))}
      </Row>
      <Row style={{ flexWrap: "wrap" }} gap={10}>
        <Legend color="rgba(129,140,248,.6)" text={t("sleep.legendBodyNight")} ink={NIGHT.soft} />
        <Legend color="#f87171" text={t("sleep.legendLow")} ink={NIGHT.soft} />
        <Legend color={NIGHT.sleep} text={t("sleep.blockSleep")} ink={NIGHT.soft} />
        <Legend color={NIGHT.nap} text={t("sleep.blockNap")} ink={NIGHT.soft} />
        <Legend color={NIGHT.duty} text={t("sleep.blockDuty")} ink={NIGHT.soft} />
      </Row>
    </View>
  );
}

function Block({ span, color, text, ink }: { span: Span; color: string; text: string; ink: string }) {
  return (
    <View style={[styles.block, span, { backgroundColor: color }]}>
      {parseFloat(span.width) > 18 ? (
        <Txt style={{ fontSize: 10.5, fontWeight: "800" }} color={ink} numberOfLines={1}>{text}</Txt>
      ) : null}
    </View>
  );
}

function Legend({ color, text, ink }: { color: string; text: string; ink?: string }) {
  return (
    <Row gap={5}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color }} />
      <Txt variant="small" style={{ fontSize: 11.5 }} color={ink}>{text}</Txt>
    </Row>
  );
}

// ------------------------------------------------------------------ fatigue (day)

function Ring({ days, label }: { days: number; label: string }) {
  const c = useTheme();
  const circ = 2 * Math.PI * 36;
  const frac = days === 0 ? 1 : Math.max(0.12, 1 - Math.min(days, 7) / 8);
  return (
    <Svg width={92} height={92} viewBox="0 0 88 88">
      <Defs>
        <LinearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#8b5cf6" />
          <Stop offset="1" stopColor="#6366f1" />
        </LinearGradient>
      </Defs>
      <Circle cx={44} cy={44} r={36} fill="none" stroke={glass(c).edge} strokeWidth={10} />
      <Circle cx={44} cy={44} r={36} fill="none" stroke="url(#ringGrad)" strokeWidth={10} strokeLinecap="round" strokeDasharray={`${circ}`} strokeDashoffset={circ * (1 - frac)} transform="rotate(-90 44 44)" />
      <SvgText x={44} y={48} textAnchor="middle" fontSize={22} fontWeight="700" fill={c.text}>{days}</SvgText>
      <SvgText x={44} y={63} textAnchor="middle" fontSize={10} fill={c.muted}>{label.replace(/^\d+\s*/, "")}</SvgText>
    </Svg>
  );
}

function Stat({ icon, iconColor, value, label, tone }: { icon: React.ComponentProps<typeof Ionicons>["name"]; iconColor: string; value: string; label: string; tone: "watch" | "info" | "ok" }) {
  const { t } = useApp();
  const c = useTheme();
  const pill = { watch: c.caution, info: c.accent, ok: c.success }[tone];
  return (
    <View style={[styles.stat, { backgroundColor: glass(c).input, borderColor: glass(c).edge }]}>
      <Row style={{ justifyContent: "space-between" }}>
        <Ionicons name={icon} size={18} color={iconColor} />
        <View style={{ borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1, backgroundColor: pill + "22" }}>
          <Txt style={{ fontSize: 10.5, fontWeight: "800" }} color={pill}>{t(`sleep.tone.${tone}` as I18nKey)}</Txt>
        </View>
      </Row>
      <Txt style={{ fontSize: 26, fontWeight: "800", fontVariant: ["tabular-nums"] }}>{value}</Txt>
      <Txt variant="small" style={{ fontSize: 12 }}>{label}</Txt>
    </View>
  );
}

function WeekChart({ week, locale }: { week: ReturnType<typeof fatigueWeek>; locale: string }) {
  const c = useTheme();
  const pct = (m: number) => `${(m / 1440) * 100}%` as const;
  return (
    <Row gap={6} style={{ alignItems: "flex-end" }}>
      {week.days.map((d) => (
        <View key={d.date} style={{ flex: 1, alignItems: "center", gap: 4 }}>
          <View style={[styles.col, { backgroundColor: glass(c).input }]}>
            <View style={{ position: "absolute", left: 0, right: 0, top: pct(WOCL_FROM_MIN), height: pct(WOCL_TO_MIN - WOCL_FROM_MIN), backgroundColor: "rgba(220,38,38,.15)" }} />
            {d.duties.map((x, i) => (
              <View
                key={i}
                style={{ position: "absolute", left: 3, right: 3, borderRadius: 5, top: pct(x.fromMin), height: pct(Math.max(x.toMin - x.fromMin, 20)), backgroundColor: x.earlyStart ? c.caution : x.inWocl ? c.warning : c.accent }}
              />
            ))}
          </View>
          <Txt variant="small" style={{ fontSize: 11, textTransform: "capitalize" }}>
            {new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(`${d.date}T12:00:00Z`))}
          </Txt>
        </View>
      ))}
    </Row>
  );
}

const styles = StyleSheet.create({
  night: { borderRadius: 20, overflow: "hidden", padding: 14, gap: 10 },
  panel: { borderRadius: 16, borderWidth: 1, borderColor: "rgba(255,255,255,.1)", backgroundColor: "rgba(255,255,255,.05)", padding: 12, gap: 4 },
  adviceIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  track: { height: 34, borderRadius: 11, overflow: "hidden", backgroundColor: "rgba(255,255,255,.06)" },
  band: { position: "absolute", top: 0, bottom: 0 },
  block: { position: "absolute", top: 5, bottom: 5, borderRadius: 8, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: { flexBasis: "47%", flexGrow: 1, borderRadius: 14, borderWidth: 1, padding: 10, gap: 4 },
  col: { height: 150, width: "100%", borderRadius: 8, overflow: "hidden" },
});
