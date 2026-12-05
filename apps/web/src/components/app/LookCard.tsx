"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { ACCENT_COLORS, ACCENT_IDS, DARK_GROUNDS, DARK_GROUND_IDS, DEFAULT_LOOK, LIGHT_GROUNDS, LIGHT_GROUND_IDS, lookName, toLocale, type Look } from "@cielo/core";
import { Card } from "@/components/app/ui";
import { applyLook, onLookChange, storedLook } from "@/lib/look";

/**
 * Settings › Appearance: light, dark or like the device; the accent colour; a background for each mode (choosing one
 * switches to its mode). The same choices as on the iPhone, kept on the account.
 */
export function LookCard() {
  const t = useTranslations("app.settings");
  const locale = toLocale(useLocale());
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  useEffect(() => {
    const read = () => setLook({ ...DEFAULT_LOOK, ...storedLook() });
    read();
    return onLookChange(read);
  }, []);
  const l = { ...DEFAULT_LOOK, ...look };
  const set = (patch: Look) => applyLook({ ...l, ...patch });
  const name = (id: string) => lookName(id, locale);

  return (
    <Card title={t("look")}>
      <p className="text-sm text-muted">{t("lookHint")}</p>
      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">{t("lookTheme")}</p>
      <div className="mt-2 inline-flex overflow-hidden rounded-xl border border-border" role="radiogroup" aria-label={t("lookTheme")}>
        {(["light", "dark", "system"] as const).map((th) => (
          <button key={th} type="button" role="radio" aria-checked={l.theme === th} onClick={() => set({ theme: th })} className={`px-3 py-1.5 text-sm ${l.theme === th ? "bg-accent font-semibold text-[var(--accent-contrast)]" : "hover:bg-surface-2"}`}>
            {name(th)}
          </button>
        ))}
      </div>

      <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">{t("lookAccent")}</p>
      <div className="mt-2 flex flex-wrap gap-2.5" role="radiogroup" aria-label={t("lookAccent")}>
        {ACCENT_IDS.map((id) => {
          const on = l.accent === id;
          return (
            <button key={id} type="button" role="radio" aria-checked={on} aria-label={name(id)} title={name(id)} onClick={() => set({ accent: id })}
              className={`grid h-9 w-9 place-items-center rounded-full ${on ? "ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]" : ""}`}
              style={{ background: `linear-gradient(135deg, ${ACCENT_COLORS[id].dark} 50%, ${ACCENT_COLORS[id].light} 50%)` }}>
              {on ? <Check size={16} className="text-white drop-shadow" /> : null}
            </button>
          );
        })}
      </div>

      {(["dark", "light"] as const).map((mode) => (
        <div key={mode}>
          <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-muted">{t(mode === "dark" ? "lookDark" : "lookLight")}</p>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={t(mode === "dark" ? "lookDark" : "lookLight")}>
            {(mode === "dark" ? DARK_GROUND_IDS : LIGHT_GROUND_IDS).map((id) => {
              const g = mode === "dark" ? DARK_GROUNDS[id as keyof typeof DARK_GROUNDS] : LIGHT_GROUNDS[id as keyof typeof LIGHT_GROUNDS];
              const on = mode === "dark" ? l.dark === id : l.light === id;
              return (
                <button key={id} type="button" role="radio" aria-checked={on}
                  onClick={() => set(mode === "dark" ? { dark: id as Look["dark"], ...(l.theme === "system" ? {} : { theme: "dark" }) } : { light: id as Look["light"], ...(l.theme === "system" ? {} : { theme: "light" }) })}
                  className={`relative h-14 overflow-hidden rounded-xl border-2 text-left ${on ? "border-accent" : "border-transparent"}`}
                  style={{ background: g.bg }}>
                  <span className="absolute inset-x-2 bottom-2 top-6 rounded-md" style={{ background: g.surface }} />
                  <span className="absolute left-2 top-1 text-[11px] font-semibold" style={{ color: mode === "dark" ? "#E8EEF5" : "#0A1626" }}>{name(id)}</span>
                  <span className="absolute bottom-3 right-3 h-2 w-8 rounded-full" style={{ background: ACCENT_COLORS[l.accent][mode] }} />
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </Card>
  );
}
