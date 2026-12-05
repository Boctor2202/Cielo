import { useEffect, useRef } from "react";
import { cleanLook, sameLook } from "@cielo/core";
import { applyLook, currentLook, onLookChange } from "./appearance";
import { useApp } from "./state";

/**
 * The look follows the pilot's account: a look saved from another device (the website) is applied here, and a
 * change made here is saved on the account (a moment later, so a few taps in a row make one write). An account
 * with no look yet takes this iPhone's.
 */
export function useLookSync() {
  const { pilot, savePilot } = useApp();
  const saved = pilot?.appearance ? cleanLook(pilot.appearance) : null;
  const savedRef = useRef(saved);
  savedRef.current = saved;
  const saveRef = useRef(savePilot);
  saveRef.current = savePilot;
  const hasPilot = !!pilot?.id;

  // from the account to this iPhone
  const key = saved ? JSON.stringify(saved) : "";
  useEffect(() => {
    if (saved && !sameLook({ ...currentLook(), ...saved }, currentLook())) applyLook(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // from this iPhone to the account
  useEffect(() => {
    if (!hasPilot) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const push = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const now = currentLook();
        if (savedRef.current && sameLook(savedRef.current, now)) return;
        void saveRef.current({ appearance: now }).catch(() => undefined);
      }, 800);
    };
    // an account without a look yet takes this iPhone's
    if (!savedRef.current) push();
    const off = onLookChange(push);
    return () => {
      off();
      if (timer) clearTimeout(timer);
    };
  }, [hasPilot]);
}
