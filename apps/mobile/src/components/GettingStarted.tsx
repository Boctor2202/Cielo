import React from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { coachUi, type StartStep } from "@cielo/core";
import { Coach, stopCoach, useCoach } from "../coach";
import { markStart, readStart, useStartSteps } from "../startSteps";
import { useApp } from "../state";
import { useTheme } from "../theme";
import { Button, Card, Txt, tap } from "./ui";
import type { I18nKey } from "../i18n";

const ROUTE: Record<StartStep, string> = {
  profile: "/profile",
  licences: "/documents",
  import: "/import",
  roster: "/roster",
  signature: "/profile",
  roger: "/roger",
  tour: "/stats",
};

/**
 * « Getting started » on the Overview: the steps that give a new pilot the whole of Geardown, each ticked by itself
 * once done; it goes away when every step is done, or when the pilot hides it.
 */
export function GettingStarted() {
  const { t, locale } = useApp();
  const c = useTheme();
  const shown = useStartSteps();
  const coach = useCoach();
  if (readStart("gd-start-hidden")) return null;
  const done = shown.filter((s) => s.done).length;
  if (done === shown.length) return null;

  return (
    <Card style={{ borderWidth: 1, borderColor: c.accent + "55", gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="h2">{t("start.title" as I18nKey)}</Txt>
          <Txt variant="small">{t("start.intro" as I18nKey)}</Txt>
        </View>
        <Pressable hitSlop={10} accessibilityLabel={t("start.hide" as I18nKey)} onPress={() => (tap(), stopCoach(), markStart("gd-start-hidden"))}>
          <Ionicons name="close" size={20} color={c.muted} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.text + "14", overflow: "hidden" }}>
          <View style={{ width: `${(done / shown.length) * 100}%`, height: "100%", backgroundColor: c.accent }} />
        </View>
        <Txt variant="small" mono>{t("start.progress" as I18nKey, { done, total: shown.length })}</Txt>
      </View>
      {/* the tutorial mode: off, one press starts it from the first step left */}
      {coach.allowed && !coach.on ? <Button small kind="secondary" title={coachUi("start", locale)} onPress={() => coach.start()} /> : null}
      {shown.map((s) => (
        <Coach key={s.id} id={`start.${s.id}`}>
        <Pressable
          disabled={s.done}
          onPress={() => {
            tap();
            // with the tutorial on, the tour is shown on the tab bar rather than by opening one page
            if (s.id === "tour" && coach.on) return coach.start("tour");
            if (s.id === "tour") markStart("gd-start-tour");
            router.push(ROUTE[s.id] as never);
          }}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, opacity: pressed ? 0.6 : 1 })}
        >
          <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: s.done ? c.accent : c.muted + "66", backgroundColor: s.done ? c.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
            {s.done ? <Ionicons name="checkmark" size={15} color={c.onAccent} /> : null}
          </View>
          <View style={{ flex: 1 }}>
            <Txt style={{ fontWeight: "700", textDecorationLine: s.done ? "line-through" : "none" }} color={s.done ? c.muted : undefined}>{t(`start.${s.id}.title` as I18nKey)}</Txt>
            {s.done ? null : <Txt variant="small">{t(`start.${s.id}.hint` as I18nKey)}</Txt>}
          </View>
          {s.done ? null : <Ionicons name="chevron-forward" size={16} color={c.accent} />}
        </Pressable>
        </Coach>
      ))}
    </Card>
  );
}
