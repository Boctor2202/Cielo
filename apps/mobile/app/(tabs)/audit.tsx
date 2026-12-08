import React, { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { auditKey, auditLogbook, type AuditCode, type AuditIssue } from "@cielo/core";
import { Card, Row, Screen, Txt } from "../../src/components/ui";
import { formatDate, type I18nKey } from "../../src/i18n";
import { lookupAirport } from "../../src/airports";
import { todayUtc, useApp } from "../../src/state";
import { useTheme } from "../../src/theme";

const ORDER = ["error", "warning", "info"] as const;
/** Alerts the pilot chose to ignore (this device), by audit key: the key holds the flight's last change. */
const IGNORED_KEY = "auditIgnored";
/** A kind of alert this frequent gets an "ignore them all" button. */
const BULK_FROM = 3;

export default function Audit() {
  const { t, locale, flights, store } = useApp();
  const c = useTheme();
  const today = todayUtc();
  const issues = useMemo(() => auditLogbook(flights, { today, airports: lookupAirport }), [flights, today]);
  const byId = useMemo(() => new Map(flights.map((f) => [f.id, f])), [flights]);
  const color = { error: c.warning, warning: c.caution, info: c.muted } as const;
  const live = flights.filter((f) => !f.deletedAt).length;

  // ignored alerts go to their own section; an edit of the flight makes them show again (the key changes)
  const [ignored, setIgnored] = useState<Record<string, string>>({});
  const [showIgnored, setShowIgnored] = useState(false);
  useEffect(() => {
    store.getMeta(IGNORED_KEY).then((v) => {
      try {
        if (v) setIgnored(JSON.parse(v));
      } catch {
        /* none */
      }
    });
  }, [store]);
  const save = (next: Record<string, string>) => {
    setIgnored(next);
    void store.setMeta(IGNORED_KEY, JSON.stringify(next));
  };
  const keyOf = (i: AuditIssue) => auditKey(i, byId.get(i.flightId));
  const open = issues.filter((i) => !ignored[keyOf(i)]);
  const done = issues.filter((i) => ignored[keyOf(i)]);

  const ignore = (list: AuditIssue[]) => {
    const at = new Date().toISOString();
    save({ ...ignored, ...Object.fromEntries(list.map((i) => [keyOf(i), at])) });
  };
  const askIgnore = (i: AuditIssue) =>
    Alert.alert(t("audit.ignoreTitle"), t("audit.ignoreBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("audit.ignore"), onPress: () => ignore([i]) },
    ]);
  const askIgnoreAll = (code: AuditCode, list: AuditIssue[]) =>
    Alert.alert(t("audit.ignoreAll", { n: list.length }), t("audit.ignoreAllBody", { n: list.length, what: t(`audit.code.${code}` as I18nKey) }), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("audit.ignoreAll", { n: list.length }), onPress: () => ignore(list) },
    ]);
  const bringBack = (list: AuditIssue[]) => {
    const next = { ...ignored };
    for (const i of list) delete next[keyOf(i)];
    save(next);
  };

  const line = (i: AuditIssue, n: number, action: React.ReactNode) => {
    const f = byId.get(i.flightId);
    return (
      <Pressable key={`${i.flightId}-${i.code}-${n}`} onPress={() => router.push(`/flight/${i.flightId}`)}>
        <Row style={{ alignItems: "flex-start" }}>
          <View style={{ flex: 1, gap: 1 }}>
            <Txt>{t(`audit.code.${i.code}` as I18nKey, i.params as Record<string, string | number>)}</Txt>
            <Txt variant="small">{t(`audit.why.${i.code}` as I18nKey)}</Txt>
            {f ? (
              <Txt variant="small" mono>
                {formatDate(f.date, locale)} · {f.depIcao}→{f.arrIcao}
                {f.registration ? ` · ${f.registration}` : ""}
              </Txt>
            ) : null}
          </View>
          {action}
          <Ionicons name="chevron-forward" size={16} color={c.muted} />
        </Row>
      </Pressable>
    );
  };
  const textButton = (label: string, onPress: () => void) => (
    <Pressable onPress={onPress} hitSlop={8} style={{ paddingHorizontal: 6, paddingVertical: 2 }}>
      <Txt variant="small" color={c.accent}>{label}</Txt>
    </Pressable>
  );

  return (
    <Screen>
      <Txt variant="muted">{t("audit.subtitle", { n: live })}</Txt>
      {open.length === 0 ? (
        <Card>
          <Row>
            <Ionicons name="checkmark-circle" size={20} color={c.success} />
            <Txt style={{ flex: 1 }}>{t("audit.clean")}</Txt>
          </Row>
        </Card>
      ) : null}
      {ORDER.map((sev) => {
        const list = open.filter((i) => i.severity === sev);
        if (!list.length) return null;
        // the frequent kinds of alert, to ignore all at once (991 flights of an old logbook without times…)
        const kinds = [...new Set(list.map((i) => i.code))]
          .map((code) => ({ code, all: list.filter((i) => i.code === code) }))
          .filter((k) => k.all.length >= BULK_FROM);
        return (
          <Card key={sev}>
            <Txt variant="h2" color={color[sev]}>
              {t(`audit.sev.${sev}` as I18nKey)} · {list.length}
            </Txt>
            {kinds.map((k) => (
              <Row key={k.code} style={{ justifyContent: "space-between" }}>
                <Txt variant="small" style={{ flex: 1 }}>{t(`audit.code.${k.code}` as I18nKey, (k.all[0]!.params ?? {}) as Record<string, string | number>)} · {k.all.length}</Txt>
                {textButton(t("audit.ignoreAll", { n: k.all.length }), () => askIgnoreAll(k.code, k.all))}
              </Row>
            ))}
            {list.slice(0, 150).map((i, n) => line(i, n, textButton(t("audit.ignore"), () => askIgnore(i))))}
          </Card>
        );
      })}
      {done.length > 0 ? (
        <Card>
          <Pressable onPress={() => setShowIgnored((v) => !v)}>
            <Row style={{ justifyContent: "space-between" }}>
              <Txt variant="h2" color={c.muted}>{t("audit.ignored")} · {done.length}</Txt>
              <Ionicons name={showIgnored ? "chevron-up" : "chevron-down"} size={18} color={c.muted} />
            </Row>
          </Pressable>
          {showIgnored ? (
            <>
              {done.length > 1 ? <Row style={{ justifyContent: "flex-end" }}>{textButton(t("audit.unignoreAll"), () => bringBack(done))}</Row> : null}
              {done.slice(0, 150).map((i, n) => line(i, n, textButton(t("audit.unignore"), () => bringBack([i]))))}
            </>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
