import React, { useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { APPROACH_TYPES, BULK_EDIT_KINDS, LOGGED_SHARES, PILOT_FUNCTIONS, planBulkEdit, shareLabel, type BulkEdit, type BulkEditKind, type Flight, type PilotFunction } from "@cielo/core";
import { airports } from "../airports";
import { useApp } from "../state";
import { font, glass, radius, space, useTheme } from "../theme";
import { Chip, Txt, tap } from "./ui";
import type { I18nKey } from "../i18n";

/**
 * Editing the flights selected in the logbook (iPhone): the list of fields, then the value of the one touched, a
 * preview of what changes (signatures it breaks, locked flights left), and the change on every flight.
 */
export function BulkEditSheet({ open, flights, onClose, onDone }: { open: boolean; flights: Flight[]; onClose: () => void; onDone: (changed: number) => void }) {
  const { t, putMany, aircraftTypes } = useApp();
  const c = useTheme();
  const [kind, setKind] = useState<BulkEditKind | null>(null);
  const [fn, setFn] = useState<PilotFunction>("PIC");
  const [text, setText] = useState("");
  const [text2, setText2] = useState("");
  const [flag, setFlag] = useState(true);
  const [multi, setMulti] = useState(true);
  const [share, setShare] = useState(1);
  const [remMode, setRemMode] = useState<"append" | "replace" | "clear">("append");
  const [apType, setApType] = useState(APPROACH_TYPES[0]!);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setText("");
    setText2("");
  }, [kind]);
  useEffect(() => {
    if (!open) setKind(null);
  }, [open]);

  const edit: BulkEdit | null = useMemo(() => {
    switch (kind) {
      case null: return null;
      case "function": return { kind, value: fn };
      case "picName": return { kind, value: text };
      case "pilotFlying": return { kind, value: flag };
      case "operation": return { kind, value: multi ? "multi_pilot" : "single_pilot" };
      case "aircraft": return text || text2 ? { kind, ...(text ? { registration: text } : {}), ...(text2 ? { aircraftTypeIcao: text2 } : {}) } : null;
      case "operator": return { kind, value: text };
      case "ifr": case "actualImc": case "xc": return { kind, value: flag };
      case "night": return { kind };
      case "loggedShare": return { kind, value: share === 1 ? undefined : share };
      case "flightNumber": return { kind, value: text };
      case "remarks": return remMode !== "clear" && !text.trim() ? null : { kind, mode: remMode, value: text };
      case "crew": return text.trim() ? { kind, member: { name: text, role: text2.trim() || "—" } } : null;
      case "approach": return { kind, approach: { type: apType, count: 1, ...(text.trim() ? { airport: text.trim().toUpperCase() } : {}) } };
      case "fstd": return { kind, ...(text.trim() ? { fstdType: text.trim() } : {}) };
    }
  }, [kind, fn, text, text2, flag, multi, share, remMode, apType]);

  const ctx = useMemo(() => {
    const idx = airports();
    const types = new Map(aircraftTypes.map((x) => [x.icao.toUpperCase(), x]));
    return { airports: (i: string) => idx.get(i), aircraftType: (i: string) => types.get(i.toUpperCase()) };
  }, [aircraftTypes]);
  const plan = useMemo(() => (edit ? planBulkEdit(flights, edit, ctx) : null), [edit, flights, ctx]);

  const apply = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      // one write for the whole selection
      await putMany("flights", plan.changed);
      onDone(plan.changed.length);
    } catch {
      Alert.alert(t("bulk.title", { n: flights.length }), t("common.error" as I18nKey));
    } finally {
      setBusy(false);
    }
  };

  const label = (k: BulkEditKind) => t(`bulk.f.${k}` as I18nKey);
  const hintKinds: BulkEditKind[] = ["function", "pilotFlying", "operation", "aircraft", "night", "loggedShare", "fstd"];
  const input = (v: string, set: (s: string) => void, ph: string, caps = false) => (
    <TextInput
      value={v}
      onChangeText={set}
      placeholder={ph}
      placeholderTextColor={c.muted}
      autoCapitalize={caps ? "characters" : "sentences"}
      style={{ color: c.text, fontSize: 16, paddingHorizontal: 12, paddingVertical: 11, borderRadius: radius.md, backgroundColor: glass(c).input, borderWidth: 0.5, borderColor: glass(c).edge }}
    />
  );

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: space.lg, paddingBottom: space.sm }}>
          <Pressable onPress={() => (kind ? setKind(null) : onClose())} hitSlop={10}>
            <Text style={{ color: c.accent, fontSize: 17 }}>{kind ? t("bulk.back") : t("bulk.cancel")}</Text>
          </Pressable>
          <Txt style={{ fontSize: 17, ...font.semibold }}>{t("bulk.title", { n: flights.length })}</Txt>
          <View style={{ width: 60 }} />
        </View>
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.md, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          {!kind ? (
            <>
              <Txt variant="small">{t("bulk.intro")}</Txt>
              <View style={{ borderRadius: radius.md, overflow: "hidden", backgroundColor: glass(c).pane }}>
                {BULK_EDIT_KINDS.map((k, i) => (
                  <Pressable key={k} onPress={() => (tap(), setKind(k))} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 13, borderTopWidth: i ? 0.5 : 0, borderTopColor: glass(c).edge, backgroundColor: pressed ? glass(c).input : "transparent" })}>
                    <Text style={{ flex: 1, color: c.text, fontSize: 16 }}>{label(k)}</Text>
                    <Ionicons name="chevron-forward" size={16} color={c.muted} />
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <>
              <Txt style={{ fontSize: 20, ...font.semibold }}>{label(kind)}</Txt>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {kind === "function" && PILOT_FUNCTIONS.map((f) => <Chip key={f} label={f} selected={fn === f} onPress={() => setFn(f)} />)}
                {kind === "pilotFlying" && [<Chip key="pf" label={t("bulk.pf")} selected={flag} onPress={() => setFlag(true)} />, <Chip key="pm" label={t("bulk.pm")} selected={!flag} onPress={() => setFlag(false)} />]}
                {kind === "operation" && [<Chip key="s" label={t("bulk.single")} selected={!multi} onPress={() => setMulti(false)} />, <Chip key="m" label={t("bulk.multi")} selected={multi} onPress={() => setMulti(true)} />]}
                {(kind === "ifr" || kind === "actualImc" || kind === "xc") && [<Chip key="a" label={t("bulk.all")} selected={flag} onPress={() => setFlag(true)} />, <Chip key="n" label={t("bulk.none")} selected={!flag} onPress={() => setFlag(false)} />]}
                {kind === "loggedShare" && LOGGED_SHARES.map((s) => <Chip key={String(s)} label={s === 1 ? t("bulk.shareAll") : shareLabel(s)} selected={share === s} onPress={() => setShare(s)} />)}
                {kind === "remarks" && [
                  <Chip key="a" label={t("bulk.remAppend")} selected={remMode === "append"} onPress={() => setRemMode("append")} />,
                  <Chip key="r" label={t("bulk.remReplace")} selected={remMode === "replace"} onPress={() => setRemMode("replace")} />,
                  <Chip key="c" label={t("bulk.remClear")} selected={remMode === "clear"} onPress={() => setRemMode("clear")} />,
                ]}
                {kind === "approach" && APPROACH_TYPES.map((a) => <Chip key={a} label={a} selected={apType === a} onPress={() => setApType(a)} />)}
              </View>
              {(kind === "picName" || kind === "flightNumber" || kind === "operator" || (kind === "remarks" && remMode !== "clear")) && input(text, setText, kind === "remarks" ? t("bulk.text") : label(kind), kind === "flightNumber")}
              {kind === "aircraft" && (
                <>
                  {input(text, setText, t("bulk.registration"), true)}
                  {input(text2, setText2, t("bulk.type"), true)}
                </>
              )}
              {kind === "crew" && (
                <>
                  {input(text, setText, t("bulk.crewName"))}
                  {input(text2, setText2, t("bulk.crewRole"))}
                </>
              )}
              {kind === "approach" && input(text, setText, t("bulk.apAirport"), true)}
              {kind === "fstd" && input(text, setText, t("bulk.fstdType"))}
              {hintKinds.includes(kind) ? <Txt variant="small">{t(`bulk.h.${kind}` as I18nKey)}</Txt> : null}
              {plan ? (
                <View style={{ gap: 6, marginTop: space.sm }}>
                  <Txt style={{ ...font.semibold }}>{t("bulk.preview", { n: plan.changed.length })}</Txt>
                  {plan.signed ? <Txt variant="small" color={c.caution}>{t("bulk.signed", { n: plan.signed })}</Txt> : null}
                  {plan.locked ? <Txt variant="small">{t("bulk.locked", { n: plan.locked })}</Txt> : null}
                </View>
              ) : null}
              <Pressable
                disabled={!plan || !plan.changed.length || busy}
                onPress={() => void apply()}
                style={{ marginTop: space.md, alignItems: "center", paddingVertical: 14, borderRadius: radius.md, backgroundColor: plan?.changed.length ? c.accent : c.accent + "55" }}
              >
                <Text style={{ color: c.onAccent, fontSize: 16, ...font.semibold }}>{t("bulk.apply")}</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
