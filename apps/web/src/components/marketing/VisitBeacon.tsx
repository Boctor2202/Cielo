"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { AD_PARAM, adSource } from "@/lib/ad-source";

/** Set on a browser where the admin opened the admin page: its visits are not counted. */
export const NO_COUNT_KEY = "gd-no-visit-count";

function counted() {
  try {
    if (localStorage.getItem(NO_COUNT_KEY)) return false;
  } catch {}
  const n = navigator as Navigator & { globalPrivacyControl?: boolean; doNotTrack?: string };
  return !(n.globalPrivacyControl || n.doNotTrack === "1" || n.webdriver);
}

/** The page's path, marked when the visit came from an ad, so the admin's figures tell the two apart. */
const marked = (path: string) => (adSource() ? `${path}?${AD_PARAM}` : path);

/** Which of the website's main buttons a link is: the App Store, the sign-up or the demo; null for any other. */
function targetOf(a: HTMLAnchorElement): "appstore" | "signup" | "demo" | null {
  const tag = a.dataset.track;
  if (tag === "appstore" || tag === "signup" || tag === "demo") return tag;
  const href = a.getAttribute("href") ?? "";
  if (/apps\.apple\.com|testflight\.apple\.com/.test(href)) return "appstore";
  if (/[?&]demo=1/.test(href)) return "demo";
  if (/\/(signup|inscription)(\b|$)/.test(href)) return "signup";
  return null;
}

/**
 * Counts the visitor of the website once per day and page view, and their clicks on the main buttons (App Store,
 * sign-up, demo) once per day and button. No cookie: see /api/visit and /api/click.
 */
export function VisitBeacon() {
  const path = usePathname();
  useEffect(() => {
    if (!counted()) return;
    try {
      void fetch("/api/visit", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: marked(path), ref: document.referrer }), keepalive: true });
    } catch {}
  }, [path]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a) return;
      const target = targetOf(a as HTMLAnchorElement);
      if (!target || !counted()) return;
      const body = JSON.stringify({ target, path: marked(location.pathname) });
      try {
        // sendBeacon survives the page being left for the App Store
        if (!navigator.sendBeacon?.("/api/click", new Blob([body], { type: "text/plain" }))) {
          void fetch("/api/click", { method: "POST", body, keepalive: true });
        }
      } catch {}
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
