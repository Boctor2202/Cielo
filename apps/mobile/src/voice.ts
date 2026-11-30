import { useEffect, useState } from "react";
import * as Speech from "expo-speech";
import Storage from "expo-sqlite/kv-store";
import { INTL_TAG, pickRogerVoice, ROGER_VOICE_RATE, rogerVoices, type Locale, type RogerVoice, type RogerVoiceRate } from "@cielo/core";

/** Roger's voice: the pilot's choice of the iPhone's voices ("" = the best one of the language) and the pace, kept on the phone. */
type VoiceSetting = { voice: string; rate: RogerVoiceRate };
const KEY = "rogerVoice";
const read = (): VoiceSetting => {
  try {
    const v = JSON.parse(Storage.getItemSync(KEY) ?? "{}");
    return { voice: typeof v.voice === "string" ? v.voice : "", rate: v.rate in ROGER_VOICE_RATE ? v.rate : "normal" };
  } catch {
    return { voice: "", rate: "normal" };
  }
};
const listeners = new Set<(s: VoiceSetting) => void>();
export function saveVoiceSetting(patch: Partial<VoiceSetting>) {
  const next = { ...read(), ...patch };
  try {
    Storage.setItemSync(KEY, JSON.stringify(next));
  } catch {
    /* not kept */
  }
  listeners.forEach((l) => l(next));
}
export function useVoiceSetting(): VoiceSetting {
  const [s, setS] = useState(read);
  useEffect(() => {
    listeners.add(setS);
    return () => void listeners.delete(setS);
  }, []);
  return s;
}

let cache: Promise<Speech.Voice[]> | null = null;
/** The device's voices (read once; `refresh` after the pilot may have downloaded new ones in iOS Settings). */
export function deviceVoices(refresh = false): Promise<Speech.Voice[]> {
  if (!cache || refresh) cache = Speech.getAvailableVoicesAsync().catch(() => []);
  return cache;
}
export function useRogerVoices(locale: Locale, refreshKey = 0): RogerVoice[] | null {
  const [voices, setVoices] = useState<RogerVoice[] | null>(null);
  useEffect(() => {
    let live = true;
    void deviceVoices(refreshKey > 0).then((all) => {
      if (live) setVoices(rogerVoices(all.map((v) => ({ id: v.identifier, name: v.name, language: v.language, quality: v.quality })), locale));
    });
    return () => {
      live = false;
    };
  }, [locale, refreshKey]);
  return voices;
}

/** Options for Speech.speak: language, the chosen (or best) voice, the pace. */
export async function rogerSpeechOptions(locale: Locale): Promise<Speech.SpeechOptions> {
  const s = read();
  const all = await deviceVoices();
  const v = pickRogerVoice(rogerVoices(all.map((x) => ({ id: x.identifier, name: x.name, language: x.language, quality: x.quality })), locale), s.voice);
  return { language: v?.language ?? INTL_TAG[locale], voice: v?.id, rate: ROGER_VOICE_RATE[s.rate] };
}
