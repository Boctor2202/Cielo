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
    if (!wantRef.current) return;
    // outside the Roger screen nothing else dictates: an owner left behind there (screen closed mid-dictation) is stale
    if (speechOwner() === "dictation") setSpeechOwner(null);
    if (speechOwner()) return;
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
    goTo.current = null;
    setSpeechOwner("wake");
    ExpoSpeechRecognitionModule.start({ lang: initialDictationLang(), interimResults: true, continuous: true, maxAlternatives: 3, requiresOnDeviceRecognition: onDevice, contextualStrings: ["Hey Roger", "Hé Roger", "Hallo Roger", "Oye Roger", "Roger"] });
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

  // after the wake phrase, the question is taken once the pilot pauses (1.2 s without new words); Roger opens only
  // once this recogniser has really stopped, so its own dictation can take the microphone (else it starts deaf)
  const pending = useRef<{ q: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  const goTo = useRef<string | null>(null);
  const open = () => {
    const q = goTo.current;
    if (q === null) return;
    goTo.current = null;
    setSpeechOwner(null);
    router.push({ pathname: "/roger" as never, params: q ? { q, voice: "1" } : { listen: "1", voice: "1" } } as never);
  };
  const fire = (q: string) => {
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
    fired.current = true;
    goTo.current = q;
    ExpoSpeechRecognitionModule.abort();
    setTimeout(open, 900); // in case the recogniser never says it ended
  };
  useSpeechRecognitionEvent("result", (e) => {
    if (speechOwner() !== "wake" || fired.current) return;
    // every alternative the recogniser offers: the wake phrase may only be in the second or third one
    let q: string | null = null;
    for (const r of e.results ?? []) {
      q = wakeQuestion(r?.transcript ?? "");
      if (q !== null) break;
    }
    if (q === null) return;
    if (pending.current) clearTimeout(pending.current.timer);
    if (e.isFinal) return fire(q);
    const heard = q;
    pending.current = { q: heard, timer: setTimeout(() => fire(heard), 1200) };
  });
  // the recogniser stops by itself now and then: listen again while the switch is on
  useSpeechRecognitionEvent("end", () => {
    if (speechOwner() !== "wake") return;
    if (goTo.current !== null) return open();
    if (pending.current) return fire(pending.current.q);
    setSpeechOwner(null);
    if (wantRef.current && !fired.current) later(250);
  });
  useSpeechRecognitionEvent("error", (e) => {
    if (speechOwner() !== "wake") return;
    if (goTo.current !== null) return open();
    setSpeechOwner(null);
    if (!wantRef.current || e.error === "not-allowed" || e.error === "service-not-allowed") return;
    // silence ("no-speech") is normal: listen again at once; other errors after a short pause
    later(e.error === "no-speech" || e.error === "speech-timeout" || e.error === "aborted" ? 250 : 1500);
  });

  return null;
}
