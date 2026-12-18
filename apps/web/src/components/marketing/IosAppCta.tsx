"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { SITE } from "@/config/site";

/** True on an iPhone or iPad (iPadOS reports itself as a Mac with a touch screen). */
function isIos() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * On an iPhone or iPad only: the App Store badge first, large, since most visitors come from Instagram on their
 * phone and the app is the best way in. Nothing elsewhere (the web sign-up stays the main button there).
 */
export function IosAppCta({ className = "", note = true }: { className?: string; note?: boolean }) {
  const t = useTranslations("hero");
  const lang = useLocale() === "fr" ? "fr" : "en";
  const [ios, setIos] = useState(false);
  useEffect(() => setIos(isIos()), []);
  if (!ios || !SITE.stores.appStoreUrl || SITE.stores.appStoreUrl === "#") return null;
  return (
    <div className={className}>
      <a href={SITE.stores.appStoreUrl} data-track="appstore" className="inline-block h-14 transition-opacity hover:opacity-90">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/badges/app-store-${lang}.svg`} alt={t("appStore")} width={lang === "fr" ? 159 : 150} height={50} className="h-full w-auto" />
      </a>
      {note && <p className="mt-2 text-sm text-white/75">{t("iosNote")}</p>}
    </div>
  );
}
