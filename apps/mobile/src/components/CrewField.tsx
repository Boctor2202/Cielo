import React, { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { searchCrew, type CrewStat } from "@cielo/core";
import { glass, useTheme } from "../theme";
import { Field, Txt, tap } from "./ui";

/** A crew name, with the people already in the logbook suggested as it is typed. `list`: several names, separated by commas. */
export function CrewField({ label, value, onChange, people, list, placeholder }: { label: string; value: string; onChange: (v: string) => void; people: CrewStat[]; list?: boolean; placeholder?: string }) {
  const c = useTheme();
  const [focus, setFocus] = useState(false);
  const cut = list ? value.lastIndexOf(",") + 1 : 0;
  const typed = value.slice(cut);
  const hits = useMemo(() => (focus ? searchCrew(typed, people, 4).filter((n) => n !== typed.trim()) : []), [focus, typed, people]);
  return (
    <View style={{ gap: 4 }}>
      <Field
        label={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={list ? 400 : 120}
        onFocus={() => setFocus(true)}
        onBlur={() => setTimeout(() => setFocus(false), 150)}
      />
      {hits.length ? (
        <View style={{ borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: glass(c).edge }}>
          {hits.map((n, i) => (
            <Pressable
              key={n}
              accessibilityRole="button"
              onPress={() => (tap(), onChange(cut ? `${value.slice(0, cut)} ${n}` : n), setFocus(false))}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 12, borderTopWidth: i ? 1 : 0, borderTopColor: glass(c).edge, backgroundColor: pressed ? glass(c).pane : "transparent" })}
            >
              <Ionicons name="person-outline" size={14} color={c.accent} />
              <Txt numberOfLines={1} style={{ flex: 1, fontWeight: "600" }}>{n}</Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
