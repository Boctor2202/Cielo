import React, { useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Storage from "expo-sqlite/kv-store";
import { router } from "expo-router";
import { crewStats, formatDuration, mergeCrew, mergeSuggestions, personKey, type CrewStat, type Flight } from "@cielo/core";
import { renameCrew } from "../crew";
import { formatDate } from "../i18n";
import { useApp } from "../state";
import { glass, space, useTheme, withAlpha } from "../theme";
import { FN_TONE } from "./FlightCard";
import { Button, Card, Chip, EmptyState, Field, Row, Segmented, Stat, Txt, tap } from "./ui";

const DISMISSED = "crew.notSame";
type Sort = "flights" | "minutes" | "last";

const readDismissed = (): string[] => {
  try {
    return JSON.parse(Storage.getItemSync(DISMISSED) ?? "[]") as string[];
  } catch {
    return [];
  }
};
const initials = (name: string) => name.split(/[\s-]+/).filter(Boolean).map((w) => w[0]!.toUpperCase()).filter((_, i, a) => i === 0 || i === a.length - 1).join("");

/** The people the pilot flew with: flights and hours together, who was flying, and two names of one person merged. */
export function CrewStats({ flights }: { flights: Flight[] }) {
  const { t, locale, pilot, flights: all, access } = useApp();
  const c = useTheme();
  const fmt = (m: number) => formatDuration(m, pilot.timeDisplay);
  const people = useMemo(() => crewStats(flights, pilot.fullName), [flights, pilot.fullName]);
  // the names are brought together in the whole logbook, whatever the period shown
  const everyone = useMemo(() => crewStats(all, pilot.fullName), [all, pilot.fullName]);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("flights");
  const [limit, setLimit] = useState(40);
  const [open, setOpen] = useState<CrewStat | null>(null);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [merging, setMerging] = useState<CrewStat[] | null>(null);
  const [notSame, setNotSame] = useState(readDismissed);
  const dismiss = (id: string) => {
    const next = [...notSame, id];
    setNotSame(next);
    void Storage.setItem(DISMISSED, JSON.stringify(next)).catch(() => undefined);
  };
  const suggestions = useMemo(() => (access.canWrite ? mergeSuggestions(everyone, notSame) : []), [everyone, notSame, access.canWrite]);
  const shown = useMemo(() => {
    const k = personKey(q).split(" ").filter(Boolean);
    const list = people.filter((p) => k.every((w) => p.key.includes(w)));
    if (sort === "minutes") list.sort((a, b) => b.minutes + b.simMin - (a.minutes + a.simMin));
    if (sort === "last") list.sort((a, b) => b.last.localeCompare(a.last));
    return list;
  }, [people, q, sort]);
  const named = useMemo(() => new Set(people.flatMap((p) => p.list.map((f) => f.id))).size, [people]);
  const count = (p: CrewStat) => countOf(p, t);
  const stop = () => (setPicking(false), setPicked([]));

  if (!everyone.length) return <EmptyState title={t("stats.tabCrew")} hint={t("cs.empty")} />;
  return (
    <>
      <Card>
        <Row gap={space.md} style={{ alignItems: "flex-start" }}>
          <Stat label={t("cs.people")} value={String(people.length)} />
          <Stat label={t("cs.named")} value={String(named)} />
        </Row>
        {people[0] ? (
          <Pressable accessibilityRole="button" onPress={() => (tap(), setOpen(people[0]!))} style={{ gap: 2 }}>
            <Txt variant="label">{t("cs.top")}</Txt>
            <Txt numberOfLines={1} style={{ fontSize: 20, fontWeight: "700" }}>{people[0].name}</Txt>
            <Txt variant="small">{count(people[0])}</Txt>
          </Pressable>
        ) : null}
      </Card>

      {suggestions.length && !picking ? (
        <Card>
          <Txt variant="h2">{t("cs.sameTitle")}</Txt>
          <Txt variant="small">{t("cs.sameHint")}</Txt>
          {suggestions.slice(0, 5).map((s) => (
            <View key={s.id} style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: glass(c).edge }}>
              <Txt>
                <Txt style={{ fontWeight: "700" }}>{s.from.name}</Txt> <Txt variant="small">({s.from.flights + s.from.sims})</Txt> → <Txt style={{ fontWeight: "700" }}>{s.into.name}</Txt> <Txt variant="small">({s.into.flights + s.into.sims})</Txt>
              </Txt>
              <Row>
                <Button small title={t("cs.merge")} onPress={() => setMerging([s.into, s.from])} />
                <Button small kind="ghost" title={t("cs.notSame")} onPress={() => dismiss(s.id)} />
              </Row>
            </View>
          ))}
        </Card>
      ) : null}

      <Field value={q} onChangeText={setQ} placeholder={t("cs.search")} accessibilityLabel={t("cs.search")} autoCorrect={false} clearButtonMode="while-editing" />
      <Segmented<Sort> value={sort} onChange={setSort} options={[{ value: "flights", label: t("cs.byFlights") }, { value: "minutes", label: t("cs.byHours") }, { value: "last", label: t("cs.byLast") }]} />
      {access.canWrite && everyone.length > 1 ? (
        picking ? (
          <Card style={{ borderColor: c.accent }}>
            <Txt style={{ fontWeight: "600" }}>{t("cs.pick")}</Txt>
            <Row>
              <Button small title={picked.length > 1 ? `${t("cs.merge")} (${picked.length})` : t("cs.merge")} disabled={picked.length < 2} onPress={() => setMerging(everyone.filter((p) => picked.includes(p.key)))} />
              <Button small kind="ghost" title={t("cs.cancel")} onPress={stop} />
            </Row>
          </Card>
        ) : (
          <Button small kind="secondary" title={t("cs.mergeNames")} onPress={() => setPicking(true)} />
        )
      ) : null}

      <Card style={{ paddingVertical: 4, gap: 0 }}>
        {shown.length ? null : <Txt variant="small" style={{ paddingVertical: 14 }}>{t("cs.noMatch")}</Txt>}
        {shown.slice(0, limit).map((p, i) => {
          const on = picked.includes(p.key);
          return (
            <Pressable
              key={p.key}
              accessibilityRole="button"
              accessibilityState={picking ? { selected: on } : undefined}
              onPress={() => (tap(), picking ? setPicked(on ? picked.filter((k) => k !== p.key) : [...picked, p.key]) : setOpen(p))}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderTopColor: glass(c).edge, opacity: pressed ? 0.7 : 1 })}
            >
              {picking ? (
                <Ionicons name={on ? "checkbox" : "square-outline"} size={24} color={on ? c.accent : c.muted} />
              ) : (
                <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: withAlpha(c.accent, 0.16) }}>
                  <Txt style={{ fontWeight: "800", fontSize: 14 }} color={c.accent}>{initials(p.name)}</Txt>
                </View>
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Row gap={6} style={{ alignItems: "center" }}>
                  <Txt numberOfLines={1} style={{ fontSize: 16, fontWeight: "700", flexShrink: 1 }}>{p.name}</Txt>
                  <Seats p={p} />
                </Row>
                <Txt variant="small" numberOfLines={1}>{`${count(p)} · ${formatDate(p.last, locale)}`}</Txt>
              </View>
              <Txt mono style={{ fontSize: 17, fontWeight: "800" }} color={c.accent}>{fmt(p.minutes + p.simMin)}</Txt>
            </Pressable>
          );
        })}
      </Card>
      {shown.length > limit ? <Button small kind="ghost" title={`+ ${Math.min(80, shown.length - limit)}`} onPress={() => setLimit(limit + 80)} /> : null}

      <Person p={open} onClose={() => setOpen(null)} onMerge={access.canWrite ? (p) => (setOpen(null), setTimeout(() => setMerging([everyone.find((x) => x.key === p.key) ?? p]), 450)) : undefined} />
      {merging ? <MergeSheet key={merging.map((p) => p.key).join("|")} people={merging} onClose={() => setMerging(null)} onDone={() => (setMerging(null), stop())} /> : null}
    </>
  );
}

const countOf = (p: CrewStat, t: ReturnType<typeof useApp>["t"]) =>
  [
    p.flights || !p.sims ? (p.flights === 1 ? t("cs.flights1") : t("cs.flights", { n: p.flights })) : "",
    p.sims ? (p.sims === 1 ? t("cs.sims1") : t("cs.sims", { n: p.sims })) : "",
  ].filter(Boolean).join(" · ");

/** In which seat they flew with the pilot. */
function Seats({ p }: { p: CrewStat }) {
  const { t } = useApp();
  const c = useTheme();
  const student = t("cs.student");
  const tone = (x: string) => (x === student ? FN_TONE.DUAL : FN_TONE[x]);
  const tags = [...(p.asPic ? ["PIC"] : []), ...(p.asSic ? ["SIC"] : []), ...(p.asStudent ? [student] : []), ...(!p.asPic && !p.asSic && !p.asStudent ? [t("cs.crew")] : [])];
  return (
    <>
      {tags.map((x) => (
        <View key={x} style={{ paddingHorizontal: 7, paddingVertical: 1, borderRadius: 999, backgroundColor: tone(x) ? tone(x) + "26" : glass(c).input }}>
          <Txt mono style={{ fontSize: 11, fontWeight: "700" }} color={c.scheme === "dark" ? (tone(x) ?? c.muted) : x === student ? "#B45309" : x === "PIC" ? "#047857" : x === "SIC" ? "#0369A1" : c.muted}>{x}</Txt>
        </View>
      ))}
    </>
  );
}

function Sheet({ title, onClose, visible, children }: { title: string; onClose: () => void; visible: boolean; children: React.ReactNode }) {
  const c = useTheme();
  const { t } = useApp();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
        <Row style={{ justifyContent: "space-between", alignItems: "center", padding: space.lg }}>
          <Txt variant="h2" numberOfLines={2} style={{ flex: 1 }}>{title}</Txt>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={t("cs.cancel")}>
            <Ionicons name="close" size={24} color={c.muted} />
          </Pressable>
        </Row>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 60, gap: space.md }}>{children}</ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Person({ p, onClose, onMerge }: { p: CrewStat | null; onClose: () => void; onMerge?: (p: CrewStat) => void }) {
  const { t, locale, pilot } = useApp();
  const c = useTheme();
  const [limit, setLimit] = useState(30);
  const fmt = (m: number) => formatDuration(m, pilot.timeDisplay);
  if (!p) return null;
  const others = p.names.filter((n) => n !== p.name);
  const facts: [string, string][] = [
    [t("cs.byFlights"), String(p.flights)],
    [t("cs.hoursTogether"), fmt(p.minutes)],
    ...(p.sims ? [[p.sims === 1 ? t("cs.sims1") : t("cs.sims", { n: p.sims }), fmt(p.simMin)] as [string, string]] : []),
    [t("cs.firstFlight"), formatDate(p.first, locale)],
    [t("cs.lastFlight"), formatDate(p.last, locale)],
    ...(p.asStudent ? ([...(p.asPic ? [["PIC", String(p.asPic)]] : []), ...(p.asSic ? [["SIC", String(p.asSic)]] : []), [t("cs.student"), String(p.asStudent)]] as [string, string][]) : []),
    ...(p.myPf + p.theirPf ? ([[t("cs.youPf"), String(p.myPf)], [t("cs.theyPf"), String(p.theirPf)]] as [string, string][]) : []),
  ];
  return (
    <Sheet visible title={p.name} onClose={onClose}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {facts.map(([k, v]) => (
          <View key={k} style={{ flexBasis: "47%", flexGrow: 1, padding: 12, borderRadius: 14, backgroundColor: glass(c).input, gap: 2 }}>
            <Txt variant="label">{k}</Txt>
            <Txt mono style={{ fontSize: 17, fontWeight: "700" }}>{v}</Txt>
          </View>
        ))}
      </View>
      {others.length ? <Txt variant="small">{t("cs.written", { names: others.join(", ") })}</Txt> : null}
      {onMerge ? <Button small kind="secondary" title={t("cs.mergeRename")} onPress={() => onMerge(p)} /> : null}
      <Txt variant="h2">{t("cs.open")}</Txt>
      <View>
        {p.list.slice(0, limit).map((f, i) => (
          <Pressable
            key={f.id}
            accessibilityRole="button"
            onPress={() => (tap(), onClose(), router.push({ pathname: "/flight/[id]", params: { id: f.id } }))}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: glass(c).edge, opacity: pressed ? 0.6 : 1 })}
          >
            <View style={{ flex: 1 }}>
              <Txt mono style={{ fontWeight: "700" }}>{f.isFstd ? `${t("log.fstd")} ${f.fstdType ?? ""}` : `${f.depIcao} → ${f.arrIcao}`}</Txt>
              <Txt variant="small" numberOfLines={1}>{[formatDate(f.date, locale), f.registration, f.aircraftTypeIcao].filter(Boolean).join(" · ")}</Txt>
            </View>
            <Txt mono style={{ fontWeight: "700" }}>{fmt(f.isFstd ? f.fstdMin : f.totalMin)}</Txt>
            <Ionicons name="chevron-forward" size={14} color={c.muted} />
          </Pressable>
        ))}
      </View>
      {p.list.length > limit ? <Button small kind="ghost" title={`+ ${Math.min(100, p.list.length - limit)}`} onPress={() => setLimit(limit + 100)} /> : null}
    </Sheet>
  );
}

function MergeSheet({ people, onClose, onDone }: { people: CrewStat[]; onClose: () => void; onDone: () => void }) {
  const { t, flights, putMany, session } = useApp();
  // the most complete name first
  const names = [...new Set(people.flatMap((p) => p.names))].sort((a, b) => b.length - a.length);
  const [name, setName] = useState(names[0] ?? "");
  const [busy, setBusy] = useState(false);
  const keys = people.map((p) => p.key);
  const plan = useMemo(() => mergeCrew(flights, keys, name), [flights, keys.join("|"), name]);
  const n = new Set(people.flatMap((p) => p.list.map((f) => f.id))).size;
  const merge = async () => {
    setBusy(true);
    try {
      await putMany("flights", plan.changed);
      void renameCrew(session?.access_token, keys, name.trim()).catch(() => undefined);
      tap("success");
      onDone();
      Alert.alert(t("cs.done", { name: name.trim(), n }));
    } catch {
      Alert.alert(t("common.error"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet visible title={people.length > 1 ? t("cs.mergeNames") : t("cs.mergeRename")} onClose={onClose}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {names.slice(0, 12).map((x) => (
          <Chip key={x} label={x} selected={x === name} onPress={() => setName(x)} />
        ))}
      </View>
      <Field label={t("cs.keep")} value={name} onChangeText={setName} autoCapitalize="words" autoCorrect={false} maxLength={120} />
      <Txt variant="small">{t("cs.effect", { n })}</Txt>
      {plan.signed ? <Txt variant="small">{t("cs.signed", { n: plan.signed })}</Txt> : null}
      <Button title={t("cs.merge")} loading={busy} disabled={!personKey(name) || !plan.changed.length} onPress={() => void merge()} />
    </Sheet>
  );
}
