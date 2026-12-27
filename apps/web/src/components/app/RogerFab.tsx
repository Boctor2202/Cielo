"use client";

import { useEffect, useRef, useState } from "react";
import { ringLetters } from "@cielo/core";

const NAVY = "#0B1A2E";
const GREEN = "#22C55E";
const WHITE = "#E2E8F0";
const SIZE = 48;
const KEY = "rogerFab";

/** Roger's face: a robot head, two eyes and a mouth (the three lights of the Geardown logo). */
export function RogerIcon({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <line x1="20" y1="3.5" x2="20" y2="8" stroke={WHITE} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="20" cy="3" r="2" fill={GREEN} />
      <rect x="5" y="8" width="30" height="27" rx="9" fill="none" stroke={WHITE} strokeWidth="2.4" />
      <rect x="1.5" y="17" width="3" height="9" rx="1.5" fill={WHITE} />
      <rect x="35.5" y="17" width="3" height="9" rx="1.5" fill={WHITE} />
      <circle cx="13.5" cy="17.5" r="3.4" fill={GREEN} />
      <circle cx="26.5" cy="17.5" r="3.4" fill={GREEN} />
      <circle cx="20" cy="27.5" r="3.4" fill={GREEN} />
    </svg>
  );
}

/**
 * The floating "Ask Roger" button: round, dragged with the mouse or a finger, it settles against the nearest side
 * and keeps its place (in this browser). A click without moving opens Roger.
 */
export function RogerFab({ label, onOpen }: { label: string; onOpen: () => void }) {
  const [pos, setPos] = useState<{ right: boolean; y: number } | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);

  // "ASK ROGER" is written around the button for a few seconds, then only the face stays; the button steps aside
  // while the page scrolls, so nothing is read through it
  const [labelled, setLabelled] = useState(true);
  const [aside, setAside] = useState(false);
  useEffect(() => {
    const hide = setTimeout(() => setLabelled(false), 5000);
    let back: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      setAside(true);
      clearTimeout(back);
      back = setTimeout(() => setAside(false), 500);
    };
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    return () => {
      clearTimeout(hide);
      clearTimeout(back);
      window.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, []);

  const clampY = (y: number) => Math.max(72, Math.min(window.innerHeight - SIZE - (window.innerWidth < 1024 ? 104 : 24), y));
  const sideX = (right: boolean) => (right ? window.innerWidth - SIZE - 16 : 16);

  useEffect(() => {
    const read = (): { right: boolean; y: number } | null => {
      try {
        return JSON.parse(localStorage.getItem(KEY) ?? "null") as { right: boolean; y: number } | null;
      } catch {
        return null;
      }
    };
    const saved = read();
    setPos({ right: saved?.right ?? true, y: clampY(saved?.y ?? window.innerHeight - SIZE - (window.innerWidth < 1024 ? 112 : 28)) });
    const onResize = () => setPos((p) => (p ? { ...p, y: clampY(p.y) } : p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  if (!pos) return null;
  const x = drag?.x ?? sideX(pos.right);
  const y = drag?.y ?? pos.y;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="roger-fab fixed z-40 grid touch-none select-none place-items-center rounded-full transition-[left,top,opacity] duration-200 ease-out data-[drag=true]:transition-none"
      data-drag={!!drag}
      style={{ left: x, top: y, width: SIZE, height: SIZE, background: NAVY, border: `2.5px solid ${GREEN}`, cursor: drag ? "grabbing" : "grab", opacity: aside && !drag ? 0 : 1, pointerEvents: aside && !drag ? "none" : undefined }}
      onPointerDown={(e) => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        start.current = { px: e.clientX, py: e.clientY, x, y, moved: false };
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (!s) return;
        const dx = e.clientX - s.px;
        const dy = e.clientY - s.py;
        if (!s.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
        s.moved = true;
        setDrag({ x: s.x + dx, y: s.y + dy });
      }}
      onPointerUp={() => {
        const s = start.current;
        start.current = null;
        if (!s?.moved || !drag) {
          setDrag(null);
          return onOpen();
        }
        const next = { right: drag.x + SIZE / 2 > window.innerWidth / 2, y: clampY(drag.y) };
        setDrag(null);
        setPos(next);
        try {
          localStorage.setItem(KEY, JSON.stringify(next));
        } catch {
          /* the place is not kept */
        }
      }}
    >
      {/* "ASK ROGER" along the rim, no backing; a navy halo keeps it legible */}
      <svg aria-hidden width={SIZE + 36} height={SIZE + 36} className="pointer-events-none absolute" style={{ left: -20.5, top: -20.5, overflow: "visible", opacity: labelled ? 1 : 0, transition: "opacity .4s" }}>
        {ringLetters("ASK ROGER", { cx: 18 + SIZE / 2, cy: 18 + SIZE / 2, r: SIZE / 2 + 6, fontSize: 10.5, letterSpacing: 1.6 }).map((l, i) => (
          <text key={i} x={l.x} y={l.y} transform={`rotate(${l.deg} ${l.x} ${l.y})`} fontSize={10.5} fontWeight={800} fill={GREEN} stroke={NAVY} strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" textAnchor="middle">
            {l.ch}
          </text>
        ))}
      </svg>
      <RogerIcon size={31} />
      {/* the glowing rim: a soft green halo that breathes (still when the pilot prefers less motion) */}
      <style>{`
        .roger-fab { box-shadow: 0 0 10px 2px rgba(34,197,94,.55), 0 0 22px 4px rgba(34,197,94,.25), 0 8px 18px rgba(0,0,0,.35); animation: roger-glow 2.6s ease-in-out infinite; }
        @keyframes roger-glow { 50% { box-shadow: 0 0 14px 4px rgba(34,197,94,.75), 0 0 30px 8px rgba(34,197,94,.32), 0 8px 18px rgba(0,0,0,.35); } }
        @media (prefers-reduced-motion: reduce) { .roger-fab { animation: none; } }
      `}</style>
    </button>
  );
}
