import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import { gettingStarted, type StartStep } from "@cielo/core";
import { feedRosters } from "../calendarFeeds";
import { useApp } from "../state";
import { useRogerStatus } from "../roger";
import { useTheme } from "../theme";
import { Card, Txt, tap } from "./ui";
import type { I18nKey } from "../i18n";

/* the steps the pilot ticks on this phone (Roger asked, the tour opened) and the card hidden */
const listeners = new Set<() => void>();
const read = (k: string) => {
  try {
    return Storage.getItemSync(k) === "1";
  } catch {
    return false;
  }
};
export function markStart(k: "gd-start-roger" | "gd-start-tour" | "gd-start-hidden") {
  try {
    Storage.setItemSync(k, "1");
  } catch {
    /* not kept */
  }
  listeners.forEach((f) => f());
}
let version = 0;
listeners.add(() => version++);
const useFlags = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => version);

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
  const { t, pilot, flights, balances, licenses, store, session } = useApp();
  // an account without Roger (Basic plan, Roger switched off) cannot do that step
  const [roger] = useRogerStatus(session?.access_token);
  const c = useTheme();
  useFlags();
  const [rosterLink, setRosterLink] = useState(false);
  useEffect(() => {
    let live = true;
    void feedRosters(store).then((r) => live && setRosterLink(r.length > 0)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [store, flights.length]);

  const steps = useMemo(
    () =>
      gettingStarted({
        pilot,
        flights: flights.filter((f) => f.source !== "roster").length,
        balances: balances.length,
        licences: licenses.length,
        rosterLink,
        askedRoger: read("gd-start-roger"),
        toured: read("gd-start-tour"),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pilot, flights, balances, licenses, rosterLink, version],
  );
  if (read("gd-start-hidden")) return null;
  const shown = steps.filter((s) => s.id !== "roger" || s.done || roger?.enabled !== false);
  const done = shown.filter((s) => s.done).length;
  if (done === shown.length) return null;

  return (
    <Card style={{ borderWidth: 1, borderColor: c.accent + "55", gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="h2">{t("start.title" as I18nKey)}</Txt>
          <Txt variant="small">{t("start.intro" as I18nKey)}</Txt>
        </View>
        <Pressable hitSlop={10} accessibilityLabel={t("start.hide" as I18nKey)} onPress={() => (tap(), markStart("gd-start-hidden"))}>
          <Ionicons name="close" size={20} color={c.muted} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.text + "14", overflow: "hidden" }}>
          <View style={{ width: `${(done / shown.length) * 100}%`, height: "100%", backgroundColor: c.accent }} />
        </View>
        <Txt variant="small" mono>{t("start.progress" as I18nKey, { done, total: shown.length })}</Txt>
      </View>
      {shown.map((s) => (
        <Pressable
          key={s.id}
          disabled={s.done}
          onPress={() => {
            tap();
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
      ))}
    </Card>
  );
}
