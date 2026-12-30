import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { feedLabel, intlTag, type Roster } from "@cielo/core";
import { feedRosters, lastFeedSync, subscribeFeed, syncFeed, unsubscribeFeed, type FeedResult } from "../calendarFeeds";
import { useApp } from "../state";
import type { I18nKey } from "../i18n";
import { space, useTheme, withAlpha } from "../theme";
import { Button, Field, Glass, Row, Txt } from "./ui";
import { Coach } from "../coach";

/**
 * Where the roster comes from, in one card: connected by a calendar link (iCloud, Google, Outlook, a crew portal),
 * which then updates by itself every hour, or a file imported by hand each time.
 */
export function RosterSources({ onImport, importing }: { onImport: () => void; importing: boolean }) {
  const { t, locale, store, pilot, session, reload, access, rosterEvents } = useApp();
  const c = useTheme();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [feeds, setFeeds] = useState<(Roster & { last: string | null })[]>([]);
  const load = useCallback(async () => {
    const rs = await feedRosters(store);
    setFeeds(await Promise.all(rs.map(async (r) => ({ ...r, last: await lastFeedSync(store, r.id) }))));
  }, [store]);
  useEffect(() => {
    void load();
  }, [load, rosterEvents]);
  const done = async (r: FeedResult) => {
    await load();
    if ("error" in r) return Alert.alert(t("roster.title"), t(`roster.feed.err.${r.error}` as I18nKey));
    await reload();
    Alert.alert(t("roster.title"), t("roster.feed.done", r));
  };
  // today: the time only
  const when = (iso: string) => {
    const d = new Date(iso);
    const time = d.toLocaleTimeString(intlTag(locale), { hour: "2-digit", minute: "2-digit" });
    return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString(intlTag(locale), { day: "numeric", month: "short" })} ${time}`;
  };
  const icon = (name: React.ComponentProps<typeof Ionicons>["name"]) => (
    <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(c.accent, 0.15) }}>
      <Ionicons name={name} size={18} color={c.accent} />
    </View>
  );
  const toggle = () => (access.canWrite ? setOpen((o) => !o) : router.push("/subscription"));
  const chevron = <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={c.muted} />;
  return (
    <Glass style={{ marginTop: space.sm }}>
      <View style={{ paddingHorizontal: 14 }}>
        <Coach id="roster.open">
          {feeds.length ? (
            feeds.map((f) => (
              <Row key={f.id} style={{ gap: 12, alignItems: "center", paddingVertical: 12 }}>
                <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={`${feedLabel(f.fileName!)}, ${t("roster.feed.manage")}`} accessibilityState={{ expanded: open }} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12 }}>
                  {icon("link")}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Row style={{ gap: 6, alignItems: "center" }}>
                      <Txt style={{ fontWeight: "700", flexShrink: 1 }} numberOfLines={1}>{feedLabel(f.fileName!)}</Txt>
                      {chevron}
                    </Row>
                    <Txt variant="small">{f.last ? t("roster.feed.last", { when: when(f.last) }) : t("roster.feed.never")}</Txt>
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("roster.feed.syncNow")}
                  disabled={busy !== null}
                  hitSlop={6}
                  onPress={async () => {
                    setBusy(f.id);
                    const r = await syncFeed(store, pilot, f, session?.access_token).catch(() => ({ error: "upstream" as const }));
                    setBusy(null);
                    await done(r);
                  }}
                  style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: withAlpha(c.accent, 0.4), opacity: pressed ? 0.6 : 1 })}
                >
                  {busy === f.id ? <ActivityIndicator size="small" color={c.accent} /> : <Ionicons name="sync" size={18} color={c.accent} />}
                </Pressable>
              </Row>
            ))
          ) : (
            <Pressable onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 }}>
              {icon("link")}
              <View style={{ flex: 1, gap: 2 }}>
                <Txt style={{ fontWeight: "700" }}>{t("roster.feed.title")}</Txt>
                <Txt variant="small">{t("roster.feed.auto")}</Txt>
              </View>
              {chevron}
            </Pressable>
          )}
        </Coach>
        {open ? (
          <View style={{ gap: space.sm, paddingBottom: 14 }}>
            {feeds.map((f) => (
              <Button
                key={f.id}
                kind="secondary"
                small
                title={feeds.length > 1 ? `${t("roster.feed.remove")} · ${feedLabel(f.fileName!)}` : t("roster.feed.remove")}
                onPress={() =>
                  Alert.alert(t("roster.feed.remove"), t("roster.feed.removeConfirm"), [
                    { text: t("common.cancel"), style: "cancel" },
                    { text: t("roster.feed.remove"), style: "destructive", onPress: async () => (await unsubscribeFeed(store, f), await load(), await reload()) },
                  ])
                }
              />
            ))}
            {feeds.length ? <Txt style={{ fontWeight: "700", marginTop: space.sm }}>{t("roster.feed.another")}</Txt> : null}
            <Txt variant="small">{t("roster.feed.help")}</Txt>
            <Coach id="roster.url">
              <Field value={url} onChangeText={setUrl} placeholder={t("roster.feed.placeholder")} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            </Coach>
            <Coach id="roster.subscribe">
              <Button
                small
                title={t("roster.feed.subscribe")}
                loading={busy === "new"}
                disabled={!url.trim() || busy !== null}
                onPress={async () => {
                  setBusy("new");
                  const r = await subscribeFeed(store, pilot, url, session?.access_token);
                  setBusy(null);
                  if (!("error" in r)) (setUrl(""), setOpen(false));
                  await done(r);
                }}
              />
            </Coach>
            <Coach id="roster.how">
              <Txt variant="small">{t("roster.feed.how")}</Txt>
            </Coach>
          </View>
        ) : null}
        <View style={{ height: 1, backgroundColor: "rgba(148,163,184,0.18)" }} />
        <Pressable onPress={onImport} disabled={importing} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, opacity: pressed ? 0.6 : 1 })}>
          {icon("document-outline")}
          <View style={{ flex: 1, gap: 2 }}>
            <Txt style={{ fontWeight: "700" }}>{t("roster.import")}</Txt>
            <Txt variant="small">{t("roster.importHint")}</Txt>
          </View>
          {importing ? <ActivityIndicator size="small" color={c.accent} /> : <Ionicons name="chevron-forward" size={18} color={c.muted} />}
        </Pressable>
      </View>
    </Glass>
  );
}
