import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { bodyClock, clockMinute, dutyFatigue, layoverPlanFor, layoverSleepPlans, minuteLabel, type Layover, type PrebriefRotation } from "@cielo/core";
import { useApp } from "../state";
import { useFtlSettings } from "../ftlSettings";
import { fatigueOptions } from "../sleepReminders";
import { glass, useTheme } from "../theme";
import { Row, Txt } from "./ui";

const shiftLabel = (min: number) => {
  const a = Math.abs(min);
  return `${min >= 0 ? "+" : "−"}${Math.floor(a / 60)} h${a % 60 ? ` ${String(a % 60).padStart(2, "0")}` : ""}`;
};

/** Prébriefing: the report time for the body, and the way to the sleep advice. */
export function SleepLine({ rotation }: { rotation: PrebriefRotation }) {
  const { t, rosterEvents } = useApp();
  const c = useTheme();
  const { settings } = useFtlSettings();
  const opts = useMemo(() => fatigueOptions(settings), [settings]);
  const f = useMemo(() => dutyFatigue(rosterEvents, rotation.reportUtc, rotation.releaseUtc, opts), [rosterEvents, rotation, opts]);
  const shift = useMemo(() => bodyClock(rosterEvents, rotation.reportUtc, opts).shiftMin, [rosterEvents, rotation, opts]);
  const notes = [f.earlyStart ? t("sleep.prebriefEarly") : f.inWocl ? t("sleep.prebriefWocl") : null, Math.abs(shift) >= 60 ? t("sleep.prebriefShift", { shift: shiftLabel(shift) }) : null].filter(Boolean);
  const watch = f.earlyStart || f.inWocl;
  return (
    <Pressable onPress={() => router.navigate("/sleep")} style={{ borderRadius: 14, borderWidth: 1, padding: 10, gap: 2, borderColor: watch ? c.caution : glass(c).edge, backgroundColor: watch ? c.caution + "1A" : glass(c).strong }}>
      <Row gap={8} style={{ alignItems: "flex-start" }}>
        <Ionicons name="moon" size={15} color="#6E5BEA" style={{ marginTop: 2 }} />
        <View style={{ flex: 1 }}>
          <Txt style={{ fontSize: 14 }}>
            {t("sleep.prebriefLine", { time: minuteLabel(f.reportBodyMin) })}
            {notes.length ? <Txt variant="small"> · {notes.join(" · ")}</Txt> : null}
          </Txt>
          <Txt variant="small" color={c.accent} style={{ fontWeight: "600" }}>{t("sleep.prebriefLink")} ›</Txt>
        </View>
      </Row>
    </Pressable>
  );
}

/** Layover screen: tonight's sleep window, when the roster has this layover (Max). */
export function LayoverSleep({ layover }: { layover: Layover }) {
  const { t, locale, rosterEvents, access } = useApp();
  const { settings } = useFtlSettings();
  const [now] = useState(() => new Date().toISOString());
  const plan = useMemo(() => {
    if (!access.has("roster")) return undefined;
    return layoverPlanFor(layoverSleepPlans(rosterEvents, now, fatigueOptions(settings)), layover.airportIcao, layover.arrivalUtc);
  }, [access, rosterEvents, now, settings, layover.airportIcao, layover.arrivalUtc]);
  const main = plan?.sleeps[0];
  if (!plan || !main) return null;
  const lt = (iso: string) => minuteLabel(clockMinute(iso, plan.localOffsetMin));
  const day = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: plan.zone }).format(new Date(main.fromUtc));
  return (
    <Pressable onPress={() => router.navigate("/sleep")} style={{ borderRadius: 18, padding: 14, gap: 2, backgroundColor: "#18295a" }}>
      <Txt style={{ fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.6 }} color="#c4b5fd">🌙 {t("sleep.sleepWindow", { day })}</Txt>
      <Txt style={{ fontSize: 26, fontWeight: "800", fontVariant: ["tabular-nums"] }} color="#eef2ff">
        {lt(main.fromUtc)} → {lt(main.toUtc)}
      </Txt>
      <Txt variant="small" color="#aab6d8">
        {t("sleep.wakeBy", { time: lt(plan.wakeByUtc) })}
        {plan.nap ? ` · ${t("sleep.napTitle", { from: lt(plan.nap.fromUtc), to: lt(plan.nap.toUtc) })}` : ""}
      </Txt>
      <Txt variant="small" color="#c4b5fd" style={{ fontWeight: "700", marginTop: 4 }}>{t("sleep.prebriefLink")} ›</Txt>
    </Pressable>
  );
}
