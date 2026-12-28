"use client";

import { UserRound } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { searchCrew, type CrewStat } from "@cielo/core";

/** A crew name, with the people already in the logbook suggested as it is typed. `list`: several names, separated by commas. */
export function CrewInput({ value, onChange, people, list, placeholder }: { value: string; onChange: (v: string) => void; people: CrewStat[]; list?: boolean; placeholder?: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const cut = list ? value.lastIndexOf(",") + 1 : 0;
  const typed = value.slice(cut);
  const hits = useMemo(() => (open ? searchCrew(typed, people).filter((n) => n !== typed.trim()) : []), [open, typed, people]);
  const pick = (name: string) => {
    onChange(cut ? `${value.slice(0, cut)} ${name}` : name);
    setOpen(false);
  };
  return (
    <div className="relative">
      <input
        className="input"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        maxLength={list ? 400 : 120}
        role="combobox"
        aria-expanded={hits.length > 0}
        aria-controls={`${id}-list`}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!hits.length) return;
          if (e.key === "ArrowDown") (e.preventDefault(), setActive((a) => Math.min(a + 1, hits.length - 1)));
          else if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => Math.max(a - 1, 0)));
          else if (e.key === "Enter") (e.preventDefault(), pick(hits[active] ?? hits[0]!));
          else if (e.key === "Escape") setOpen(false);
        }}
      />
      {hits.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className="absolute z-50 mt-1 w-full overflow-hidden rounded-xl border border-border bg-bg py-1 shadow-2xl">
          {hits.map((n, i) => (
            <li
              key={n}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => (e.preventDefault(), pick(n))}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm font-medium ${i === active ? "bg-accent/12" : ""}`}
            >
              <UserRound size={14} className="shrink-0 text-accent" aria-hidden />
              <span className="truncate">{n}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
