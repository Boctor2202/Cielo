import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { router, usePathname } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { wakeQuestion } from "@cielo/core";
import { initialDictationLang, setSpeechOwner, speechOwner } from "./dictation";
import { useRogerStatus } from "./roger";
import { useApp } from "./state";

const KEY = "heyRoger";
export const heyRogerOn = () => {
  try {
    return Storage.getItemSync(KEY) === "1";
  } catch {
    return false;
  }
};
const listeners = new Set<(on: boolean) => void>();
export function setHeyRoger(on: boolean) {
  try {
    Storage.setItemSync(KEY, on ? "1" : "0");
  } catch {
    /* not kept */
  }
  listeners.forEach((l) => l(on));
}
export function useHeyRogerSetting(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(heyRogerOn);
  useEffect(() => {
    listeners.add(setOn);
    return () => void listeners.delete(setOn);
  }, []);
  return [on, setHeyRoger];
}


/**
 * "Hey Roger": while Geardown is open on screen and the pilot turned it on, the phone listens for the wake phrase
 * (on the device when it can, nothing sent), then opens Roger with what followed, or listening for the question.
 * Off on the Roger screen (its own dictation runs there), in the background and when Roger is not on the account.
 */
export function HeyRoger() {
  const { session } = useApp();
  const [status] = useRogerStatus(session?.access_token);
  const [on] = useHeyRogerSetting();
  const pathname = usePathname();
  const [active, setActive] = useState(AppState.currentState === "active");
  const want = on && !!status?.enabled && active && pathname !== "/roger";
  const wantRef = useRef(want);
  wantRef.current = want;
  const restart = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fired = useRef(false);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setActive(s === "active"));
    return () => sub.remove();
  }, []);

  const listen = async () => {
    if (!wantRef.current || speechOwner()) return;
    const perm = await ExpoSpeechRecognitionModule.getPermissionsAsync().catch(() => null);
    if (!perm?.granted) return; // asked the first time from the settings switch
    const onDevice = (() => {
      try {
        return ExpoSpeechRecognitionModule.supportsOnDeviceRecognition();
      } catch {
        return false;
      }
    })();
    fired.current = false;
    setSpeechOwner("wake");
    ExpoSpeechRecognitionModule.start({ lang: initialDictationLang(), interimResults: true, continuous: true, requiresOnDeviceRecognition: onDevice, contextualStrings: ["Hey Roger", "Hé Roger", "Roger"] });
  };
  const later = (ms: number) => {
    if (restart.current) clearTimeout(restart.current);
    restart.current = setTimeout(() => void listen(), ms);
  };

  useEffect(() => {
    if (want) later(400);
    else if (speechOwner() === "wake") {
      ExpoSpeechRecognitionModule.abort();
      setSpeechOwner(null);
    }
    return () => {
      if (restart.current) clearTimeout(restart.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want]);

  // after the wake phrase, the question is taken once the pilot pauses (1.2 s without new words)
  const pending = useRef<{ q: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const fire = (q: string) => {
    pending.current = null;
    fired.current = true;
    ExpoSpeechRecognitionModule.abort();
    setSpeechOwner(null);
    router.push({ pathname: "/roger" as never, params: q ? { q, voice: "1" } : { listen: "1", voice: "1" } } as never);
  };
  useSpeechRecognitionEvent("result", (e) => {
    if (speechOwner() !== "wake" || fired.current) return;
    const q = wakeQuestion(e.results[0]?.transcript ?? "");
    if (q === null) return;
    if (pending.current) clearTimeout(pending.current.timer);
    if (e.isFinal) return fire(q);
    pending.current = { q, timer: setTimeout(() => fire(q), 1200) };
  });
  // the recogniser stops by itself now and then: listen again while the switch is on
  useSpeechRecognitionEvent("end", () => {
    if (speechOwner() !== "wake") return;
    if (pending.current) {
      clearTimeout(pending.current.timer);
      return fire(pending.current.q);
    }
    setSpeechOwner(null);
    if (wantRef.current && !fired.current) later(500);
  });
  useSpeechRecognitionEvent("error", (e) => {
    if (speechOwner() !== "wake") return;
    setSpeechOwner(null);
    if (wantRef.current && e.error !== "not-allowed" && e.error !== "service-not-allowed") later(2000);
  });

  return null;
}
