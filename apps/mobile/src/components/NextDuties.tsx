import React, { useMemo } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatClock, intlTag, rosterDayKey, type RosterEvent } from "@cielo/core";
import type { I18nKey } from "../i18n";
import { useApp } from "../state";
import { useTheme } from "../theme";
import { Coach } from "../coach";
import { Button, Card, Row, Txt, tap } from "./ui";

/** The icon of each kind of duty, in the list and its cards. */
export const KIND_ICON: Record<string, React.ComponentProps<typeof Ionicons>["name"]> = {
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

/** The colour of each kind of duty. */
export const dutyColor = (c: ReturnType<typeof useTheme>, k: string) =>
  k === "FLIGHT" ? c.accent : k === "DEADHEAD" ? "#64D2FF" : k === "SIM" ? "#BF5AF2" : k === "STANDBY" ? c.caution : k === "OFF" || k === "REST" || k === "LEAVE" ? c.muted : "#0A84FF";

/** Duties shown at most, so the tools below stay in sight. */
const MAX = 5;

/** The next days of the roster, at the top of Activity: a touch opens the whole roster. */
export function NextDuties() {
  const { t, locale, rosterEvents } = useApp();
  const c = useTheme();
  const days = useMemo(() => {
    const now = new Date().toISOString();
    const by = new Map<string, RosterEvent[]>();
    const next = rosterEvents.filter((x) => !x.deletedAt && x.endUtc >= now).sort((x, y) => x.startUtc.localeCompare(y.startUtc)).slice(0, MAX);
    for (const e of next) by.set(rosterDayKey(e), [...(by.get(rosterDayKey(e)) ?? []), e]);
    return [...by.entries()];
  }, [rosterEvents]);
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const dayTitle = (d: string) =>
    d === today ? t("common.today") : d === tomorrow ? t("roster.tomorrow") : new Date(`${d}T12:00:00Z`).toLocaleDateString(intlTag(locale), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const open = () => router.navigate("/roster");

  return (
    <Coach id="activity.roster">
    <Card>
      <Pressable accessibilityRole="button" onPress={() => (tap(), open())} hitSlop={10} style={{ minHeight: 28, justifyContent: "center" }}>
        <Row style={{ justifyContent: "space-between" }}>
          <Txt variant="h2">{t("roster.title")}</Txt>
          <Row gap={2}>
            <Txt variant="label" color={c.accent}>{t("roster.seeAll")}</Txt>
            <Ionicons name="chevron-forward" size={15} color={c.accent} />
          </Row>
        </Row>
      </Pressable>
      {days.length ? (
        days.map(([day, list]) => (
          <View key={day} style={{ gap: 2 }}>
            <Txt variant="label">{dayTitle(day).replace(/^./, (x) => x.toUpperCase())}</Txt>
            {list.map((e) => (
              <Duty key={e.id} e={e} onPress={open} />
            ))}
          </View>
        ))
      ) : (
        <>
          <Txt variant="muted">{t("roster.empty")}</Txt>
          <Button kind="secondary" title={t("roster.connect")} onPress={open} />
        </>
      )}
    </Card>
    </Coach>
  );
}

function Duty({ e, onPress }: { e: RosterEvent; onPress: () => void }) {
  const { t } = useApp();
  const c = useTheme();
  const color = dutyColor(c, e.kind);
  const moving = (e.kind === "FLIGHT" || e.kind === "DEADHEAD") && !!e.depIcao && !!e.arrIcao;
  const rest = e.kind === "OFF" || e.kind === "REST" || e.kind === "LEAVE";
  const kind = t(`roster.kind.${e.kind}` as I18nKey);
  return (
    <Pressable accessibilityRole="button" onPress={() => (tap(), onPress())} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : e.tentative ? 0.6 : 1 })}>
      <Row gap={12}>
        <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: `${color}26` }}>
          <Ionicons name={KIND_ICON[e.kind] ?? "ellipse-outline"} size={16} color={color} style={moving ? { transform: [{ rotate: "-45deg" }] } : undefined} />
        </View>
        <Txt numberOfLines={1} style={{ flex: 1, fontSize: 17, fontWeight: rest ? "500" : "700" }} color={rest ? c.muted : undefined}>
          {moving ? `${e.depIcao} → ${e.arrIcao}` : kind}
        </Txt>
        {e.tentative ? <Txt variant="small" color={color}>{t("roster.option")}</Txt> : null}
        {rest ? null : <Txt mono variant="small">{formatClock(e.startUtc)}–{formatClock(e.endUtc)} UTC</Txt>}
      </Row>
    </Pressable>
  );
}
