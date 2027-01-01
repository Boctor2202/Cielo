"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { apiFetch } from "@/lib/report";
import type { AdminPilot } from "@/lib/server/adminPilots";

export type Stage = AdminPilot["stage"];
/** The filters of the pilots' list: what they may need, or where they stand. */
export type PilotFilter = "all" | AdminPilot["flags"][number] | Stage | "unsubscribed";

export function useApi<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const load = useCallback(() => {
    setError(false);
    apiFetch(path)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setData)
      .catch(() => setError(true));
  }, [path]);
  useEffect(load, [load]);
  return { data, error, reload: load };
}

export function useDates() {
  const locale = useLocale();
  const t = useTranslations("app.admin.users");
  const date = (s?: string | null) => (s ? new Date(s).toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric" }) : "—");
  /** "today", "3 d ago", "in 5 d" */
  const ago = (s?: string | null) => {
    if (!s) return "—";
    const d = Math.floor((Date.now() - Date.parse(s)) / 86400_000);
    if (d === 0) return t("today");
    return d > 0 ? t("daysAgo", { n: d }) : t("inDays", { n: -d });
  };
  return { date, ago };
}

/** A row of choices that scrolls sideways on a phone instead of wrapping, with thumb-sized targets. */
export function Chips<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode; n?: number; alert?: boolean }[]; onChange: (v: T) => void; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  // the choice made is brought into view
  useEffect(() => {
    const on = box.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (on && box.current) box.current.scrollTo({ left: on.offsetLeft - 16, behavior: "smooth" });
  }, [value]);
  return (
    <div ref={box} role="group" aria-label={label} className="relative -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-[13px] font-semibold transition-colors sm:min-h-9 sm:px-3 ${o.value === value ? "border-accent/50 bg-accent/15 text-accent" : "border-border bg-surface/60 text-muted hover:text-text"}`}
        >
          {o.label}
          {o.n !== undefined && <span className={`num rounded-full px-1.5 text-[11px] ${o.alert && o.n ? "bg-warning/15 text-warning" : "bg-surface-2 text-muted"}`}>{o.n}</span>}
        </button>
      ))}
    </div>
  );
}

/** One figure per day, as bars: the day under the finger, the mouse or the arrow keys is read above. */
export function DayBars({ data, label, total }: { data: { date: string; n: number; extra?: string }[]; label: string; total: string }) {
  const locale = useLocale();
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const max = Math.max(1, ...data.map((d) => d.n));
  const day = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString(locale, { day: "numeric", month: "short" });
  const pick = (x: number) => {
    const r = box.current?.getBoundingClientRect();
    if (r) setAt(Math.min(data.length - 1, Math.max(0, Math.floor(((x - r.left) / r.width) * data.length))));
  };
  const sel = at === null ? null : data[at];
  return (
    <div>
      <p className="text-sm" aria-live="polite">
        {sel ? (
          <>
            <span className="num font-semibold">{sel.n.toLocaleString(locale)}</span> <span className="text-muted">· {day(sel.date)}{sel.extra ? ` · ${sel.extra}` : ""}</span>
          </>
        ) : (
          <span className="text-muted">{total}</span>
        )}
      </p>
      <div
        ref={box}
        tabIndex={0}
        role="group"
        aria-label={label}
        className="mt-3 flex h-28 touch-pan-y items-end gap-[2px] rounded border-b border-border sm:h-36"
        onPointerDown={(e) => pick(e.clientX)}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
          if (!step) return;
          e.preventDefault();
          setAt((i) => Math.min(data.length - 1, Math.max(0, (i ?? data.length) + step)));
        }}
      >
        {data.map((d, i) => (
          <div key={d.date} className="flex h-full min-w-0 flex-1 items-end">
            <div className={`mx-auto w-full max-w-6 rounded-t bg-accent transition-opacity ${at === null || at === i ? "" : "opacity-40"}`} style={{ height: d.n ? `max(3px, ${(d.n / max) * 100}%)` : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted">
        <span>{data[0] ? day(data[0].date) : ""}</span>
        <span>{data.length ? day(data.at(-1)!.date) : ""}</span>
      </div>
    </div>
  );
}

/** Ranked figures: the name, the value and a bar of its share. */
export function BarList({ items, max, empty = "—" }: { items: { key: string; label: ReactNode; n: number; value?: ReactNode; hint?: ReactNode }[]; max?: number; empty?: string }) {
  const locale = useLocale();
  const top = max ?? Math.max(1, ...items.map((i) => i.n));
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{i.label}</span>
            <span className="num shrink-0 font-semibold">{i.value ?? i.n.toLocaleString(locale)}</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-accent" style={{ width: `${top ? Math.min(100, (i.n / top) * 100) : 0}%` }} />
          </div>
          {i.hint && <p className="mt-1 text-xs text-muted">{i.hint}</p>}
        </li>
      ))}
    </ul>
  );
}
