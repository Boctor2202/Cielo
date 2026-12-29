import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { aircraftTypeName, searchAircraftTypes } from "@cielo/core";
import { useApp } from "../state";
import { useTheme } from "../theme";
import { Field, Row, Txt } from "./ui";

/**
 * The aircraft the pilot flies: searched by name, maker, model or code ("Latitude", "737-800"), the ICAO code follows
 * by itself. A code the list does not know can still be entered.
 */
export function TypesField({ value, suggestions, onChange }: { value: string[]; suggestions: string[]; onChange: (v: string[]) => void }) {
  const { t, aircraftTypes } = useApp();
  const c = useTheme();
  const [text, setText] = useState("");
  const hits = useMemo(() => searchAircraftTypes(aircraftTypes, text, 6).filter((x) => !value.includes(x.icao)), [aircraftTypes, text, value]);
  const typed = text.trim().toUpperCase();
  const options = hits.length
    ? hits.map((x) => ({ code: x.icao, name: `${x.manufacturer} ${x.model}` }))
    : /^[A-Z][A-Z0-9]{1,3}$/.test(typed) && !value.includes(typed)
      ? [{ code: typed, name: t("profile.unknownType") }]
      : [];
  const add = (code: string) => {
    if (!value.includes(code) && value.length < 12) onChange([...value, code]);
    setText("");
  };
  const rest = suggestions.filter((x) => !value.includes(x));
  const chip = (x: string, on: boolean) => (
    <Pressable
      key={x}
      accessibilityRole="button"
      accessibilityLabel={`${on ? t("common.delete") : t("common.add")} ${x}`}
      onPress={() => (on ? onChange(value.filter((v) => v !== x)) : add(x))}
      style={({ pressed }) => ({ minHeight: 36, maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 999, borderWidth: 1, borderStyle: on ? "solid" : "dashed", borderColor: on ? c.accent : c.border, backgroundColor: on ? `${c.accent}22` : "transparent", paddingHorizontal: 12, paddingVertical: 6, opacity: pressed ? 0.6 : 1 })}
    >
      {on ? null : <Ionicons name="add" size={15} color={c.muted} />}
      <Txt mono color={on ? c.accent : c.muted} style={{ fontWeight: "700" }}>{x}</Txt>
      {aircraftTypeName(aircraftTypes, x) ? <Txt variant="small" numberOfLines={1} style={{ flexShrink: 1 }}>{aircraftTypeName(aircraftTypes, x)}</Txt> : null}
      {on ? <Ionicons name="close" size={15} color={c.accent} /> : null}
    </Pressable>
  );
  return (
    <View style={{ gap: 6 }}>
      <Field
        label={t("profile.currentTypes")}
        value={text}
        onChangeText={setText}
        autoCorrect={false}
        autoCapitalize="none"
        placeholder={t("profile.searchType")}
        hint={typed && !options.length ? t("profile.noType") : t("profile.currentTypesHint")}
        onBlur={() => {
          // a complete code typed without picking it is kept
          const exact = hits.find((x) => x.icao === typed);
          if (exact) add(exact.icao);
        }}
      />
      {typed && options.length ? (
        <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12, backgroundColor: c.bg, overflow: "hidden" }}>
          {options.map((o) => (
            <Pressable key={o.code} accessibilityRole="button" onPress={() => add(o.code)} style={({ pressed }) => ({ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}>
              <Txt mono style={{ fontWeight: "700", width: 52 }}>{o.code}</Txt>
              <Txt variant="small" numberOfLines={1} style={{ flex: 1 }}>{o.name}</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
      {value.length || rest.length ? (
        <Row style={{ flexWrap: "wrap" }} gap={6}>
          {value.map((x) => chip(x, true))}
          {rest.map((x) => chip(x, false))}
        </Row>
      ) : null}
    </View>
  );
}
