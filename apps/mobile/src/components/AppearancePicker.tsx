import React, { useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Haptics from "expo-haptics";
import { DARK_GROUNDS, LIGHT_GROUNDS } from "@cielo/core";
import { ACCENTS, BACKDROPS, LIGHT_BACKDROPS, setAccent, setBackdrop, setLightBackdrop, setThemePref, useLook, useScheme, type AccentId, type BackdropId, type LightBackdropId, type ThemePref } from "../appearance";
import { useApp } from "../state";
import type { I18nKey } from "../i18n";
import { Txt } from "./ui";
import { useTheme } from "../theme";

type GroundId = BackdropId | LightBackdropId;
const isLight = (id: GroundId): id is LightBackdropId => (LIGHT_BACKDROPS as string[]).includes(id);
/** the two shades of each background's picture: its page colour, and a deeper one for the gradient */
const BASE = (id: GroundId): [string, string] => {
  const g = isLight(id) ? LIGHT_GROUNDS[id] : DARK_GROUNDS[id];
  return isLight(id) ? [g.bg, g.surface2] : [g.surface, g.bg];
};

/** A small picture of a backdrop, with the chosen colour's glow. */
function Swatch({ id, accent, w, h }: { id: GroundId; accent: string; w: number; h: number }) {
  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id={`sw-${id}`} x1="0" y1="0" x2="0.6" y2="1">
          <Stop offset="0" stopColor={BASE(id)[0]} />
          <Stop offset="1" stopColor={BASE(id)[1]} />
        </LinearGradient>
        <RadialGradient id={`swg-${id}`} cx="0.9" cy="0" rx="0.9" ry="0.8" fx="0.9" fy="0" gradientUnits="objectBoundingBox">
          <Stop offset="0" stopColor={accent} stopOpacity={isLight(id) ? 0.3 : 0.45} />
          <Stop offset="1" stopColor={accent} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#sw-${id})`} />
      <Rect width={w} height={h} fill={`url(#swg-${id})`} />
    </Svg>
  );
}

/** One option of a list: its swatch (a colour dot, or a background picture), its name, a tick when chosen. */
type Option = { id: string; name: string; swatch: React.ReactNode };

/**
 * A setting that opens a list to pick from (the colours and backgrounds are too many to lay out on the screen): the
 * row shows the current choice; the list slides up, one tap picks and closes it.
 */
function PickRow({ label, current, options, onPick }: { label: string; current: Option; options: Option[]; onPick: (id: string) => void }) {
  const c = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current.name}`}
        onPress={() => (void Haptics.selectionAsync().catch(() => {}), setOpen(true))}
        style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, opacity: pressed ? 0.6 : 1 })}
      >
        <Txt style={{ flex: 1 }}>{label}</Txt>
        {current.swatch}
        <Txt variant="small" style={{ fontWeight: "600" }} color={c.text}>{current.name}</Txt>
        <Ionicons name="chevron-forward" size={16} color={c.muted} />
      </Pressable>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: c.bg }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 }}>
            <Txt variant="h2">{label}</Txt>
            <Pressable hitSlop={10} onPress={() => setOpen(false)} accessibilityRole="button">
              <Ionicons name="close" size={24} color={c.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 48 }}>
            {options.map((o, k) => {
              const on = o.id === current.id;
              return (
                <Pressable
                  key={o.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={o.name}
                  onPress={() => {
                    void Haptics.selectionAsync().catch(() => {});
                    onPick(o.id);
                    setOpen(false);
                  }}
                  style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, borderTopWidth: k ? 0.5 : 0, borderTopColor: c.border, opacity: pressed ? 0.6 : 1 })}
                >
                  {o.swatch}
                  <Txt style={{ flex: 1, fontWeight: on ? "700" : "400" }}>{o.name}</Txt>
                  {on ? <Ionicons name="checkmark" size={20} color={c.accent} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

/**
 * Compte › Apparence: the colour used across the app and a background for each mode (choosing one switches to its
 * mode, unless the theme follows the iPhone). Three rows, each opening its list. Kept on the account.
 */
export function AppearancePicker({ theme, onTheme }: { theme: ThemePref; onTheme?: (p: ThemePref) => void }) {
  const { t } = useApp();
  const look = useLook();
  const scheme = useScheme();
  const dot = (col: string) => <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: col }} />;
  const ground = (id: GroundId, mode: "dark" | "light") => (
    <View style={{ borderRadius: 7, overflow: "hidden" }}>
      <Swatch id={id} accent={ACCENTS[look.accent][mode]} w={40} h={26} />
    </View>
  );
  const accents: Option[] = (Object.keys(ACCENTS) as AccentId[]).map((id) => ({ id, name: t(`look.a.${id}` as I18nKey), swatch: dot(ACCENTS[id][scheme]) }));
  const darks: Option[] = BACKDROPS.map((id) => ({ id, name: t(`look.b.${id}` as I18nKey), swatch: ground(id, "dark") }));
  const lights: Option[] = LIGHT_BACKDROPS.map((id) => ({ id, name: t(`look.b.${id}` as I18nKey), swatch: ground(id, "light") }));
  // a background is for its mode: choosing one switches the app to that mode (unless it follows the iPhone)
  const toMode = (m: "dark" | "light") => {
    if (theme === "system" || theme === m) return;
    onTheme?.(m);
    setThemePref(m);
  };
  return (
    <View>
      <PickRow label={t("look.accent")} current={accents.find((o) => o.id === look.accent)!} options={accents} onPick={(id) => setAccent(id as AccentId)} />
      <PickRow label={t("look.backdropDark")} current={darks.find((o) => o.id === look.backdrop)!} options={darks} onPick={(id) => (setBackdrop(id as BackdropId), toMode("dark"))} />
      <PickRow label={t("look.backdropLight")} current={lights.find((o) => o.id === look.light)!} options={lights} onPick={(id) => (setLightBackdrop(id as LightBackdropId), toMode("light"))} />
      <Txt variant="small">{t("look.hint")}</Txt>
    </View>
  );
}
