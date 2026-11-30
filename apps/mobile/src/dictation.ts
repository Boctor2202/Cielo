import { useEffect, useRef, useState } from "react";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { getLocales } from "expo-localization";
import Storage from "expo-sqlite/kv-store";

/** The languages the pilot can dictate in (the recogniser's tags). */
export const DICTATION_LANGS = ["fr-FR", "en-US", "es-ES", "de-DE"] as const;
export type DictationLang = (typeof DICTATION_LANGS)[number];
const KEY = "dictationLang";

/**
 * The language to listen in: the one the pilot chose last, else the phone's own language (the one they speak),
 * not the app's (many pilots run the app in English and speak French).
 */
export function initialDictationLang(): DictationLang {
  try {
    const saved = Storage.getItemSync(KEY);
    if (saved && (DICTATION_LANGS as readonly string[]).includes(saved)) return saved as DictationLang;
  } catch {
    /* none kept */
  }
  try {
    const code = getLocales()[0]?.languageCode ?? "en";
    return DICTATION_LANGS.find((l) => l.startsWith(code)) ?? "en-US";
  } catch {
    return "en-US";
  }
}
export function saveDictationLang(l: DictationLang) {
  try {
    Storage.setItemSync(KEY, l);
  } catch {
    /* not kept */
  }
}

/** Words the recogniser should expect from a pilot (ICAO alphabet, reports, rules). */
const HINTS = [
  "Alfa", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India", "Juliett", "Kilo", "Lima", "Mike", "November", "Oscar", "Papa",
  "Quebec", "Romeo", "Sierra", "Tango", "Uniform", "Victor", "Whiskey", "X-ray", "Yankee", "Zulu",
  "METAR", "TAF", "PIC", "PICUS", "SIC", "FTL", "FDP", "IFR", "VFR", "ATPL", "CPL", "ADS-B", "Roger", "Geardown", "A320", "B737", "ORO.FTL", "FCL.060",
];

/**
 * Who uses the recogniser now: the dictation of the Roger screen, or the "Hey Roger" listener. Its events reach
 * every listener, so each one ignores what it did not start.
 */
let owner: "dictation" | "wake" | null = null;
export const speechOwner = () => owner;
export const setSpeechOwner = (o: typeof owner) => {
  owner = o;
};

/**
 * Dictation with the iPhone's speech recogniser. Push-to-talk: `start` when the button is pressed, `stop` when it is
 * released. Hands-free (`start(text, true)`, after "Hey Roger" or Siri): recognition ends by itself after the pilot
 * stops speaking. The text so far comes through `onText` (interim results), the final text when recognition ends.
 */
export function useDictation(lang: DictationLang, onText: (text: string, final: boolean) => void) {
  const [listening, setListening] = useState(false);
  const [denied, setDenied] = useState(false);
  const base = useRef("");
  const latest = useRef("");
  const mine = () => owner === "dictation";

  useSpeechRecognitionEvent("start", () => mine() && setListening(true));
  useSpeechRecognitionEvent("end", () => {
    if (!mine()) return;
    owner = null;
    setListening(false);
    onText(latest.current, true);
  });
  useSpeechRecognitionEvent("result", (e) => {
    if (!mine()) return;
    const said = e.results[0]?.transcript ?? "";
    latest.current = [base.current, said].filter(Boolean).join(" ");
    onText(latest.current, false);
  });
  useSpeechRecognitionEvent("error", (e) => {
    if (!mine()) return;
    owner = null;
    setListening(false);
    if (e.error === "not-allowed" || e.error === "service-not-allowed") setDenied(true);
  });

  const start = async (current: string, handsFree = false) => {
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync().catch(() => null);
    if (!perm?.granted) return setDenied(true);
    setDenied(false);
    // the "Hey Roger" listener gives way, and the recogniser gets a moment to really stop (else this one starts deaf)
    if (owner === "wake") {
      ExpoSpeechRecognitionModule.abort();
      await new Promise((r) => setTimeout(r, 400));
    }
    owner = "dictation";
    base.current = current.trim();
    latest.current = base.current;
    ExpoSpeechRecognitionModule.start({ lang, interimResults: true, continuous: !handsFree, addsPunctuation: true, contextualStrings: HINTS });
  };
  const stop = () => mine() && ExpoSpeechRecognitionModule.stop();
  // leaving the screen mid-dictation: stop and give the microphone back ("Hey Roger" listens again)
  useEffect(
    () => () => {
      if (owner === "dictation") {
        ExpoSpeechRecognitionModule.abort();
        owner = null;
      }
    },
    [],
  );
  return { listening, denied, start, stop };
}
