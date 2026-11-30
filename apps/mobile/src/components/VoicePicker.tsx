import React, { useEffect, useState } from "react";
import { AppState, Modal, Pressable, ScrollView, Text, View } from "react-native";
import * as Speech from "expo-speech";
import { Ionicons } from "@expo/vector-icons";
import { pickRogerVoice, ROGER_VOICE_RATE, voiceRegion, type Locale, type RogerVoice, type RogerVoiceRate, type RogerVoiceTier } from "@cielo/core";
import { saveVoiceSetting, useRogerVoices, useVoiceSetting } from "../voice";
import { useApp } from "../state";
import { font, glass, radius, space, useTheme } from "../theme";
import { Segmented, Txt, tap } from "./ui";
import type { I18nKey } from "../i18n";

const languageName = (l: Locale) => {
  try {
    return new Intl.DisplayNames([l], { type: "language" }).of(l) ?? l;
  } catch {
    return ({ en: "English", fr: "Français", es: "Español", de: "Deutsch" } as const)[l];
  }
};
const TIER_KEY: Record<RogerVoiceTier, I18nKey> = { premium: "roger.tierPremium", enhanced: "roger.tierEnhanced", standard: "roger.tierStandard" };

/** "Roger's voice" in Plus: a row showing the voice in use, opening the list of the iPhone's voices with a sample for each. */
export function VoiceSettingRow() {
  const { t, locale } = useApp();
  const c = useTheme();
  const [open, setOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const voices = useRogerVoices(locale, refresh);
  const setting = useVoiceSetting();
  const current = voices ? pickRogerVoice(voices, setting.voice) : undefined;

  // back from iOS Settings (a voice downloaded there): read the list again
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => s === "active" && open && setRefresh((n) => n + 1));
    return () => sub.remove();
  }, [open]);

  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => (tap(), setOpen(true))} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 40 }}>
        <View style={{ flex: 1 }}>
          <Txt>{t("roger.voiceTitle")}</Txt>
          <Txt variant="small">{t("roger.voiceHint")}</Txt>
        </View>
        <Text style={{ color: c.muted, fontSize: 15, maxWidth: 170 }} numberOfLines={1}>
          {current ? `${current.name} · ${t(TIER_KEY[current.tier])}` : t("roger.voiceAuto")}
        </Text>
        <Text style={{ color: c.muted, fontSize: 20, marginTop: -2 }}>›</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <VoiceSheet voices={voices} locale={locale} onClose={() => (void Speech.stop(), setOpen(false))} />
      </Modal>
    </>
  );
}

function VoiceSheet({ voices, locale, onClose }: { voices: RogerVoice[] | null; locale: Locale; onClose: () => void }) {
  const { t } = useApp();
  const c = useTheme();
  const setting = useVoiceSetting();
  const [playing, setPlaying] = useState<string | null>(null);

  const sample = (id: string, voice?: RogerVoice) => {
    void Speech.stop();
    if (playing === id) return setPlaying(null);
    setPlaying(id);
    const best = voice ?? voices?.[0];
    Speech.speak(t("roger.voiceSample"), {
      language: best?.language,
      voice: best?.id,
      rate: ROGER_VOICE_RATE[setting.rate],
      onDone: () => setPlaying((p) => (p === id ? null : p)),
      onStopped: () => setPlaying((p) => (p === id ? null : p)),
    });
  };
  const choose = (id: string) => {
    tap();
    saveVoiceSetting({ voice: id });
  };

  const row = (id: string, title: React.ReactNode, sub: string, voice: RogerVoice | undefined, first: boolean, last: boolean) => {
    const on = setting.voice === id;
    return (
      <Pressable
        key={id || "auto"}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        onPress={() => choose(id)}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 14,
          paddingVertical: 11,
          backgroundColor: pressed ? glass(c).input : "transparent",
          borderTopWidth: first ? 0 : 0.5,
          borderTopColor: glass(c).edge,
          borderTopLeftRadius: first ? radius.md : 0,
          borderTopRightRadius: first ? radius.md : 0,
          borderBottomLeftRadius: last ? radius.md : 0,
          borderBottomRightRadius: last ? radius.md : 0,
        })}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("roger.voiceListen")}
          hitSlop={8}
          onPress={() => sample(id || "auto", voice)}
          style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: glass(c).input, alignItems: "center", justifyContent: "center" }}
        >
          <Ionicons name={playing === (id || "auto") ? "stop" : "play"} size={14} color={c.accent} />
        </Pressable>
        <View style={{ flex: 1 }}>
          {title}
          {sub ? <Text style={{ color: c.muted, fontSize: 12.5, marginTop: 2 }}>{sub}</Text> : null}
        </View>
        {on ? <Ionicons name="checkmark" size={20} color={c.accent} /> : null}
      </Pressable>
    );
  };
  const tierColor: Record<RogerVoiceTier, string> = { premium: c.accent, enhanced: "#2E5E8C", standard: glass(c).input };
  const name = (v: RogerVoice) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Text style={{ color: c.text, fontSize: 16 }}>{v.name}</Text>
      <View style={{ backgroundColor: tierColor[v.tier], borderRadius: 5, paddingHorizontal: 5, paddingVertical: 1 }}>
        <Text style={{ color: v.tier === "standard" ? c.muted : "#fff", fontSize: 10, ...font.semibold, textTransform: "uppercase" }}>{t(TIER_KEY[v.tier])}</Text>
      </View>
    </View>
  );
  const group = (label: string) => <Txt variant="label" style={{ marginTop: space.md, marginBottom: 6, marginLeft: 4, textTransform: "uppercase", fontSize: 12.5 }}>{label}</Txt>;
  const box = { backgroundColor: glass(c).pane, borderRadius: radius.md, borderWidth: 0.5, borderColor: glass(c).edge } as const;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.sm }}>
        <Txt variant="h2">{t("roger.voiceTitle")}</Txt>
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10}>
          <Text style={{ color: c.accent, fontSize: 17, ...font.semibold }}>{t("roger.voiceDone")}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 40 }}>
        {group(t("roger.voiceGroupAuto"))}
        <View style={box}>{row("", <Text style={{ color: c.text, fontSize: 16 }}>{t("roger.voiceAuto")}</Text>, t("roger.voiceAutoHint"), undefined, true, true)}</View>
        {voices && voices.length > 0 ? (
          <>
            {group(languageName(locale))}
            <View style={box}>{voices.map((v, i) => row(v.id, name(v), voiceRegion(v.language, locale), v, i === 0, i === voices.length - 1))}</View>
          </>
        ) : voices ? (
          <Txt variant="small" style={{ marginTop: space.md }}>{t("roger.voiceNone")}</Txt>
        ) : null}
        {group(t("roger.voiceRate"))}
        <Segmented<RogerVoiceRate>
          value={setting.rate}
          onChange={(rate) => saveVoiceSetting({ rate })}
          options={[
            { value: "slow", label: t("roger.rateSlow") },
            { value: "normal", label: t("roger.rateNormal") },
            { value: "fast", label: t("roger.rateFast") },
          ]}
        />
        <Txt variant="small" style={{ marginTop: space.lg }}>{t("roger.voiceMore")}</Txt>
      </ScrollView>
    </View>
  );
}
