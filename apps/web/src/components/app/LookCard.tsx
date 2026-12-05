"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronDown } from "lucide-react";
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

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Pick label={t("lookAccent")} value={l.accent} onPick={(id) => set({ accent: id as Look["accent"] })}
          options={ACCENT_IDS.map((id) => ({ id, name: name(id), swatch: <span className="h-5 w-5 shrink-0 rounded-full" style={{ background: `linear-gradient(135deg, ${ACCENT_COLORS[id].dark} 50%, ${ACCENT_COLORS[id].light} 50%)` }} /> }))} />
        <Pick label={t("lookDark")} value={l.dark} onPick={(id) => set({ dark: id as Look["dark"], ...(l.theme === "system" ? {} : { theme: "dark" }) })}
          options={DARK_GROUND_IDS.map((id) => ({ id, name: name(id), swatch: <Ground g={DARK_GROUNDS[id as keyof typeof DARK_GROUNDS]} accent={ACCENT_COLORS[l.accent].dark} /> }))} />
        <Pick label={t("lookLight")} value={l.light} onPick={(id) => set({ light: id as Look["light"], ...(l.theme === "system" ? {} : { theme: "light" }) })}
          options={LIGHT_GROUND_IDS.map((id) => ({ id, name: name(id), swatch: <Ground g={LIGHT_GROUNDS[id as keyof typeof LIGHT_GROUNDS]} accent={ACCENT_COLORS[l.accent].light} /> }))} />
      </div>
    </Card>
  );
}

/** A small picture of a background: its page, a card on it, the accent. */
function Ground({ g, accent }: { g: { bg: string; surface: string }; accent: string }) {
  return (
    <span className="relative h-6 w-9 shrink-0 overflow-hidden rounded-md border border-border" style={{ background: g.bg }}>
      <span className="absolute inset-x-1 bottom-1 top-2.5 rounded-sm" style={{ background: g.surface }} />
      <span className="absolute bottom-1.5 right-1.5 h-1 w-3 rounded-full" style={{ background: accent }} />
    </span>
  );
}

type Option = { id: string; name: string; swatch: React.ReactNode };

/** A pick list: the button shows the current choice; the list opens below it, one click picks and closes it. */
function Pick({ label, value, options, onPick }: { label: string; value: string; options: Option[]; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const current = options.find((o) => o.id === value) ?? options[0]!;
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    (list.current?.querySelector('[aria-selected="true"]') as HTMLElement | null)?.focus();
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", key); };
  }, [open]);
  const move = (e: React.KeyboardEvent<HTMLUListElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...(list.current?.querySelectorAll<HTMLElement>("[role=option]") ?? [])];
    const k = items.indexOf(document.activeElement as HTMLElement);
    items[Math.max(0, Math.min(items.length - 1, k + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  };
  return (
    <div ref={box} className="relative">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${current.name}`} onClick={() => setOpen((o) => !o)}
        className="mt-1.5 flex w-full items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2 text-left text-sm hover:bg-surface-2">
        {current.swatch}
        <span className="flex-1 truncate font-semibold">{current.name}</span>
        <ChevronDown size={16} className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <ul ref={list} role="listbox" aria-label={label} onKeyDown={move}
          className="absolute left-0 right-0 z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-xl">
          {options.map((o) => {
            const on = o.id === value;
            const pick = () => { onPick(o.id); setOpen(false); };
            return (
              <li key={o.id} role="option" aria-selected={on} tabIndex={0} onClick={pick}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }}
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm outline-none hover:bg-surface-2 focus:bg-surface-2 ${on ? "font-semibold" : ""}`}>
                {o.swatch}
                <span className="flex-1">{o.name}</span>
                {on ? <Check size={16} className="text-accent" /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
