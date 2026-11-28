"use client";

import { useCallback, useEffect, useState } from "react";

/** idle: three lights off · busy: in transit (red, blinking) · done: down and locked (three greens) · error: one red */
export type GearPhase = "idle" | "busy" | "done" | "error";

/** how long the three greens stay on before the page moves on */
export const GEAR_DONE_MS = 750;

/** The state of a gear button for one action: busy() while it runs, done() once it worked, fail() when it did not. */
export function useGear() {
  const [phase, setPhase] = useState<GearPhase>("idle");
  const [message, setMessage] = useState<string | undefined>();
  const busy = useCallback(() => (setMessage(undefined), setPhase("busy")), []);
  const fail = useCallback((m?: string) => (setMessage(m), setPhase("error")), []);
  const done = useCallback(() => new Promise<void>((r) => (setPhase("done"), setTimeout(r, GEAR_DONE_MS))), []);
  const reset = useCallback(() => (setMessage(undefined), setPhase("idle")), []);
  return { phase, message, busy, fail, done, reset };
}

const GREEN = "#22C55E";
const RED = "#EF4444";
const OFF = "#2A3A50";

/**
 * The validation button of Geardown: the three greens of a landing gear. Off at rest, red while the action runs
 * (gear in transit), green one after the other once it is done (down and locked), one red on an error.
 */
export function GearButton({
  phase,
  label,
  doneLabel,
  message,
  onClick,
  disabled,
  type = "button",
  size = 72,
}: {
  phase: GearPhase;
  label: string;
  doneLabel: string;
  message?: string;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  size?: number;
}) {
  const [lit, setLit] = useState(0);
  const [blink, setBlink] = useState(false);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    setBlink(false);
    if (phase === "idle") setLit(0);
    if (phase === "busy") {
      setLit(0);
      const id = setInterval(() => setBlink((b) => !b), 140);
      return () => clearInterval(id);
    }
    if (phase === "done") {
      const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      if (reduce) setLit(3);
      else {
        setLit(0);
        [1, 2, 3].forEach((n) => timers.push(setTimeout(() => setLit(n), n * 150)));
      }
    }
    if (phase === "error") setLit(2);
    return () => timers.forEach(clearTimeout);
  }, [phase]);

  const colour = (i: number) => (phase === "busy" ? (blink ? RED : OFF) : phase === "error" ? (i < 2 ? GREEN : RED) : i < lit ? GREEN : OFF);
  const u = size / 96;
  const dot = (i: number, left: number, top: number) => {
    const col = colour(i);
    return (
      <span
        key={i}
        aria-hidden
        className="absolute rounded-full transition-[background-color,box-shadow] duration-100"
        style={{ left: left * u, top: top * u, width: 24 * u, height: 24 * u, background: col, boxShadow: col === OFF ? "inset 0 2px 4px rgba(0,0,0,.4)" : `0 0 ${12 * u}px ${col}` }}
      />
    );
  };
  const text = phase === "done" ? doneLabel : phase === "error" && message ? message : label;
  const off = disabled || phase === "busy";

  return (
    <div className="flex flex-col items-center gap-2 py-1">
      <button
        type={type}
        onClick={onClick}
        disabled={off}
        aria-label={text}
        aria-busy={phase === "busy"}
        className="relative rounded-full transition-transform duration-100 enabled:hover:scale-[1.03] enabled:active:scale-[0.92] disabled:cursor-not-allowed"
        style={{ width: size, height: size, background: "#0F1B2D", boxShadow: `inset 0 0 0 ${3 * u}px #22324A, 0 8px 22px rgba(15,27,45,.35)`, opacity: disabled && phase === "idle" ? 0.45 : 1 }}
      >
        {dot(0, 33, 15)}
        {dot(1, 14, 49)}
        {dot(2, 52, 49)}
      </button>
      <span role="status" className={`text-sm font-semibold ${phase === "done" ? "text-[var(--success,#15803d)]" : phase === "error" ? "text-warning" : ""}`}>
        {text}
      </span>
    </div>
  );
}
