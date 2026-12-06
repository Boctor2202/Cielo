import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import Storage from "expo-sqlite/kv-store";
import { clockMinute, layoverSleepPlans, minuteLabel, sleepReminders, type FatigueOptions, type FtlSettings, type RosterEvent } from "@cielo/core";
import { notificationPermission } from "./notifications";
import type { TFunction } from "./i18n";
import { useApp } from "./state";
import { useFtlSettings } from "./ftlSettings";
import { lookupAirport } from "./airports";

/**
 * Sleep reminders on layovers: 30 minutes before the suggested bedtime, 15 minutes before the nap.
 * Off until the pilot turns them on (Sommeil screen). Local notifications for the next 72 hours,
 * planned again whenever the roster changes. Only with the permission the pilot already gave.
 */
const PREFIX = "sl:";
const KEY = "reminders.sleep";

export const sleepRemindersOn = () => {
  try {
    return Storage.getItemSync(KEY) === "on";
  } catch {
    return false;
  }
};
export const setSleepRemindersOn = (on: boolean) => {
  try {
    Storage.setItemSync(KEY, on ? "on" : "off");
  } catch {
    /* not kept */
  }
};

export const fatigueOptions = (settings: FtlSettings): FatigueOptions => ({ settings, timezoneOf: (icao: string) => lookupAirport(icao)?.timezone });

export async function scheduleSleepReminders(events: RosterEvent[], settings: FtlSettings, t: TFunction): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(pending.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (!sleepRemindersOn() || (await notificationPermission()) !== "granted") return;
  const now = new Date().toISOString();
  const plans = layoverSleepPlans(events, now, fatigueOptions(settings));
  for (const r of sleepReminders(plans, now)) {
    const off = r.plan.localOffsetMin;
    const lt = (iso: string) => minuteLabel(clockMinute(iso, off));
    const a = lookupAirport(r.plan.airportIcao);
    const city = a?.city || a?.name || r.plan.airportIcao;
    const nap = r.kind === "nap";
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX}${r.plan.id}:${r.window.fromUtc}`,
      content: {
        title: t(nap ? "sleep.notifNap" : "sleep.notifSleep", { city }),
        body: nap ? t("sleep.notifNapBody", { from: lt(r.window.fromUtc), to: lt(r.window.toUtc) }) : t("sleep.notifBody", { from: lt(r.window.fromUtc), to: lt(r.window.toUtc), wake: lt(r.plan.wakeByUtc) }),
        data: { kind: "sleep", route: "/sleep" },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.atUtc) },
    }).catch(() => undefined);
  }
}

/** Keeps the reminders in step with the roster. */
export function SleepReminderSync() {
  const { t, rosterEvents } = useApp();
  const { settings } = useFtlSettings();
  useEffect(() => {
    const id = setTimeout(() => void scheduleSleepReminders(rosterEvents, settings, t).catch(() => undefined), 2500);
    return () => clearTimeout(id);
  }, [rosterEvents, settings, t]);
  return null;
}
