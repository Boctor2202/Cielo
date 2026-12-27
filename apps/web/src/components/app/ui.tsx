"use client";

import { Roll } from "@/components/ui/Roll";
import { ChevronRight, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Renders overlays on <body>. The app's glass panes use backdrop-filter, which makes them the containing block
 * of position:fixed descendants: a dialog or toast rendered inside a pane would be placed relative to the pane
 * (often off screen on long pages) instead of the viewport.
 */
export function Overlay({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? createPortal(children, document.body) : null;
}
import { formatDuration, parseDuration } from "@cielo/core";

export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h1 className="text-[28px] font-normal tracking-[-0.035em] sm:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, action, children, className = "", pad = true }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={`card min-w-0 ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {action}
        </header>
      )}
      <div className={pad ? "p-5" : ""}>{children}</div>
    </section>
  );
}

export type Level = "ok" | "info" | "caution" | "warning" | "neutral";
const LEVEL: Record<Level, string> = {
  ok: "text-success",
  info: "text-accent",
  caution: "text-caution",
  warning: "text-warning",
  neutral: "text-muted",
};
const LEVEL_BG: Record<Level, string> = {
  ok: "bg-success",
  info: "bg-accent",
  caution: "bg-caution",
  warning: "bg-warning",
  neutral: "bg-muted",
};

/** Instrument-style readout: label in small caps, big tabular figure, status bar. */
export function Readout({ label, value, sub, level = "info", onClick }: { label: string; value: ReactNode; sub?: ReactNode; level?: Level; onClick?: () => void }) {
  const Box = onClick ? "button" : "div";
  return (
    <Box
      type={onClick ? "button" : undefined}
      onClick={onClick}
      style={{ "--readout": LEVEL_VAR[level] } as CSSProperties}
      className={`card readout relative flex flex-col justify-start overflow-hidden p-5 text-left ${onClick ? "group cursor-pointer transition hover:border-accent/50 hover:bg-accent/[0.04] focus-visible:outline-2 focus-visible:outline-accent" : ""}`}
    >
      {onClick ? <ChevronRight size={16} className="absolute right-4 top-5 text-muted opacity-60 transition group-hover:translate-x-0.5 group-hover:text-accent group-hover:opacity-100" aria-hidden /> : null}
      <p className="label-caps flex items-center gap-1.5 !text-[12.5px]">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${LEVEL_BG[level]}`} />
        {label}
      </p>
      <p className="num mt-3 text-[clamp(19px,6vw,28px)] font-normal leading-none tracking-[-0.03em] sm:text-[34px]"><Roll>{value}</Roll></p>
      {sub && <div className="mt-2 text-xs text-muted">{sub}</div>}
    </Box>
  );
}

export function Badge({ level = "neutral", children }: { level?: Level; children: ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-current/25 px-1.5 py-0.5 text-xs font-semibold ${LEVEL[level]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${LEVEL_BG[level]}`} />
      {children}
    </span>
  );
}

/** `coach`: the name by which the tutorial mode lights this field up. */
export function Field({ label, hint, children, className = "", coach }: { label: ReactNode; hint?: ReactNode; children: ReactNode; className?: string; coach?: string }) {
  return (
    <label className={`block ${className}`} data-coach={coach}>
      <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; disabled?: boolean }) {
  const id = useId();
  return (
    <label htmlFor={id} className={`flex cursor-pointer items-center gap-3 text-[15px] ${disabled ? "opacity-50" : ""}`}>
      <span className="relative inline-flex">
        <input id={id} type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-6 w-10 rounded-full bg-surface-2 ring-1 ring-border transition-colors peer-checked:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent" />
        <span className="absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-4" />
      </span>
      {label}
    </label>
  );
}

/** Duration input accepting 1:35, 1h35, 135, 1.6 — stores minutes. */
export function DurationInput({ value, onChange, placeholder = "0:00", className = "", disabled }: { value: number | undefined; onChange: (min: number | undefined) => void; placeholder?: string; className?: string; disabled?: boolean }) {
  const [text, setText] = useState(value !== undefined ? formatDuration(value) : "");
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value !== undefined ? formatDuration(value) : "");
  }, [value]);
  return (
    <input
      className={`input num ${className}`}
      inputMode="numeric"
      value={text}
      placeholder={placeholder}
      disabled={disabled}
      onFocus={() => (focused.current = true)}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        focused.current = false;
        const m = parseDuration(text);
        onChange(m ?? undefined);
        setText(m !== null ? formatDuration(m) : "");
      }}
    />
  );
}

/** HH:MM UTC clock input; accepts 0835, 8:35, 8h35. */
export function ClockInput({ value, onChange, className = "", ...rest }: { value?: string; onChange: (v: string | undefined) => void; className?: string; "aria-label"?: string; placeholder?: string }) {
  const [text, setText] = useState(value ?? "");
  useEffect(() => setText(value ?? ""), [value]);
  return (
    <input
      className={`input num text-center ${className}`}
      inputMode="numeric"
      maxLength={5}
      placeholder={rest.placeholder ?? "--:--"}
      aria-label={rest["aria-label"]}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const m = text.trim().match(/^(\d{1,2})\s*[:h.]?\s*(\d{2})$/);
        if (!text.trim()) return onChange(undefined);
        if (m && +m[1]! < 24 && +m[2]! < 60) {
          const v = `${m[1]!.padStart(2, "0")}:${m[2]}`;
          setText(v);
          onChange(v);
        } else setText(value ?? "");
      }}
    />
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <Overlay>
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0a1626]/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border border-border bg-bg shadow-2xl sm:rounded-2xl ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-bg px-5 py-3.5">
          <h2 className="font-semibold">{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm !px-1.5" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className="p-5">{children}</div>
      </div>
    </div>
    </Overlay>
  );
}

export function Empty({ icon, text, action }: { icon?: ReactNode; text: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      {icon && <div className="text-muted/60">{icon}</div>}
      <p className="max-w-sm text-muted">{text}</p>
      {action}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex max-w-full flex-wrap rounded-lg border border-border bg-surface p-0.5" role="group">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors ${o.value === value ? "bg-accent/15 text-accent shadow-sm ring-1 ring-accent/50" : "text-muted hover:text-text"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** The colour of a level, as a CSS value (for gradients and glows). */
const LEVEL_VAR: Record<Level, string> = { ok: "var(--success)", info: "var(--accent)", caution: "var(--caution)", warning: "var(--warning)", neutral: "var(--muted)" };

/** A progress bar: a glowing gradient that fills in when it appears, with a sheen and a bright tip. */
export function Meter({ value, max, level }: { value: number; max: number; level?: Level }) {
  const pct = Math.min(100, max > 0 ? (value / max) * 100 : 0);
  const l: Level = level ?? (value > max ? "warning" : value >= max * 0.9 ? "caution" : "ok");
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="meter" role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} style={{ "--meter": LEVEL_VAR[l] } as CSSProperties}>
      <div className="meter-fill" style={{ width: `${shown ? Math.max(pct, pct > 0 ? 3 : 0) : 0}%` }} />
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  const node = msg ? (
    <Overlay>
      <div role="status" className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-text px-4 py-2.5 text-sm font-medium text-bg shadow-lg lg:bottom-6">
        {msg}
      </div>
    </Overlay>
  ) : null;
  return { toast: setMsg, toastNode: node };
}
