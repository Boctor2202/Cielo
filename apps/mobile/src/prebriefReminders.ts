import { useEffect } from "react";
import * as Notifications from "expo-notifications";
import Storage from "expo-sqlite/kv-store";
import { formatDuration, upcomingRotations, type FtlSettings, type RosterEvent } from "@cielo/core";
import { notificationPermission } from "./notifications";
import type { TFunction } from "./i18n";
import { useApp } from "./state";
import { useFtlSettings } from "./ftlSettings";

/**
 * Prébriefing reminders: the evening before a rotation (18:00, phone time) and 2 hours before report.
 * Local notifications for the next rotations, planned again whenever the roster changes. They open
 * the Prébriefing screen. Off by default: the pilot turns them on, and only with the permission granted.
 */
const PREFIX = "pb:";
const KEY = "reminders.prebrief";
const EVENING_HOUR = 18;
const BEFORE_MIN = 120;

/** Off until the pilot turns them on (Prébriefing screen). */
export const prebriefRemindersOn = () => {
  try {
    return Storage.getItemSync(KEY) === "on";
  } catch {
    return false;
  }
};
export const setPrebriefRemindersOn = (on: boolean) => {
  try {
    Storage.setItemSync(KEY, on ? "on" : "off");
  } catch {
    /* not kept */
  }
};

const hm = (iso: string) => `${iso.slice(11, 16)}Z`;

export async function schedulePrebriefReminders(events: RosterEvent[], settings: FtlSettings, t: TFunction): Promise<void> {
  const pending = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(pending.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (!prebriefRemindersOn() || (await notificationPermission()) !== "granted") return;
  const now = Date.now();
  const rotations = upcomingRotations(events, new Date(now).toISOString(), settings, 6).filter((r) => Date.parse(r.reportUtc) > now);
  for (const r of rotations) {
    const report = Date.parse(r.reportUtc);
    const first = r.legs[0]!;
    const body = t("pb.notifBody", {
      report: hm(r.reportUtc),
      dep: first.dep,
      n: r.legs.length,
      fdp: r.analysis?.maxFdpMin ? formatDuration(r.analysis.maxFdpMin) : "—",
    });
    // the evening before, at 18:00 on the phone's clock
    const eve = new Date(report);
    eve.setDate(eve.getDate() - 1);
    eve.setHours(EVENING_HOUR, 0, 0, 0);
    const plans = [
      { id: `${PREFIX}${r.id}:eve`, at: eve.getTime(), title: t("pb.notifEve") },
      { id: `${PREFIX}${r.id}:2h`, at: report - BEFORE_MIN * 60_000, title: t("pb.notif2h") },
    ];
    for (const p of plans) {
      // the evening reminder only when it comes before the 2-hour one, and both in the future
      if (p.at <= now || (p.id.endsWith(":eve") && p.at >= report - BEFORE_MIN * 60_000)) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: p.id,
        content: { title: p.title, body, data: { kind: "prebrief", route: "/prebriefing" } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(p.at) },
      }).catch(() => undefined);
    }
  }
}

/** Keeps the reminders in step with the roster. */
export function PrebriefReminderSync() {
  const { t, rosterEvents } = useApp();
  const { settings } = useFtlSettings();
  useEffect(() => {
    const id = setTimeout(() => void schedulePrebriefReminders(rosterEvents, settings, t).catch(() => undefined), 2000);
    return () => clearTimeout(id);
  }, [rosterEvents, settings, t]);
  return null;
}
