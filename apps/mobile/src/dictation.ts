import { useRef, useState } from "react";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { INTL_TAG, type Locale } from "@cielo/core";

/** Words the recogniser should expect from a pilot (ICAO alphabet, reports, rules). */
const HINTS = [
  "Alfa", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India", "Juliett", "Kilo", "Lima", "Mike", "November", "Oscar", "Papa",
  "Quebec", "Romeo", "Sierra", "Tango", "Uniform", "Victor", "Whiskey", "X-ray", "Yankee", "Zulu",
  "METAR", "TAF", "PIC", "PICUS", "SIC", "FTL", "FDP", "IFR", "VFR", "ATPL", "CPL", "ADS-B", "Roger", "Geardown", "A320", "B737", "ORO.FTL", "FCL.060",
];

/**
 * Push-to-talk dictation with the iPhone's speech recogniser: `start` when the button is pressed, `stop` when it is
 * released; the text so far comes through `onText` (interim results), the final text when recognition ends.
 */
export function useDictation(locale: Locale, onText: (text: string, final: boolean) => void) {
  const [listening, setListening] = useState(false);
  const [denied, setDenied] = useState(false);
  const base = useRef("");
  const latest = useRef("");

  useSpeechRecognitionEvent("start", () => setListening(true));
  useSpeechRecognitionEvent("end", () => {
    setListening(false);
    onText(latest.current, true);
  });
  useSpeechRecognitionEvent("result", (e) => {
    const said = e.results[0]?.transcript ?? "";
    latest.current = [base.current, said].filter(Boolean).join(" ");
    onText(latest.current, false);
  });
  useSpeechRecognitionEvent("error", (e) => {
    setListening(false);
    if (e.error === "not-allowed" || e.error === "service-not-allowed") setDenied(true);
  });

  const start = async (current: string) => {
    const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync().catch(() => null);
    if (!perm?.granted) return setDenied(true);
    setDenied(false);
    base.current = current.trim();
    latest.current = base.current;
    ExpoSpeechRecognitionModule.start({ lang: INTL_TAG[locale] ?? "en-GB", interimResults: true, continuous: true, addsPunctuation: true, contextualStrings: HINTS });
  };
  const stop = () => ExpoSpeechRecognitionModule.stop();
  return { listening, denied, start, stop };
}
