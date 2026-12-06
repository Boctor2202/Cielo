"use client";

import { ExternalLink, Headphones, Loader2, Radio } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Card } from "./ui";

export type Frequency = { type: string; description: string; mhz: string };
type RadioData = { icao: string; frequencies: Frequency[]; liveatc: string };
const cache = new Map<string, Promise<RadioData | null>>();
/** Frequency types with a name in the pilot's language (the rest show as written). */
const NAMED = new Set(["ACC", "AFIS", "APP", "ARR", "ASOS", "ATF", "ATIS", "AWOS", "A_D", "A_G", "CLD", "CNTR", "CTAF", "DEL", "DEP", "DIR", "FSS", "GND", "INFO", "MISC", "OPS", "PFLT", "PTD", "RADIO", "RDO", "RDR", "TWR", "UNIC"]);
/** What a line says: the station's own name when the file gives one, else the type in words. */
export const radioLabel = (f: Frequency, typeName: (k: string) => string) => {
  const k = f.type.replace("/", "_");
  const d = f.description.trim();
  if (d && d.toUpperCase() !== f.type && d.toUpperCase() !== k) return d;
  return NAMED.has(k) ? typeName(k) : d || f.type;
};

function fetchRadio(icao: string): Promise<RadioData | null> {
  let p = cache.get(icao);
  if (!p) {
    p = fetch(`/api/radio?icao=${encodeURIComponent(icao)}`)
      .then((r) => (r.ok ? (r.json() as Promise<RadioData>) : null))
      .catch(() => null);
    cache.set(icao, p);
  }
  return p;
}

/** The aerodrome's frequencies (ATIS first) and a button to listen on LiveATC. Bare (radar panel) or in a card (layover). */
export function RadioBody({ icao, compact }: { icao: string; compact?: boolean }) {
  const t = useTranslations("app.radio");
  const [d, setD] = useState<RadioData | null | undefined>(undefined);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let alive = true;
    setD(undefined);
    setAll(false);
    void fetchRadio(icao).then((x) => alive && setD(x));
    return () => {
      alive = false;
    };
  }, [icao]);
  if (d === undefined) return <p className="flex items-center gap-2 text-sm text-muted"><Loader2 size={14} className="animate-spin" /> {t("loading")}</p>;
  const list = d?.frequencies ?? [];
  const max = compact ? 5 : 8;
  const shown = all ? list : list.slice(0, max);
  const listen = (
    <a
      href={d?.liveatc ?? `https://www.liveatc.net/search/?icao=${icao}`}
      target="_blank"
      rel="noopener noreferrer"
      className="btn btn-secondary btn-sm"
    >
      <Headphones size={14} /> {t("listen")} <ExternalLink size={12} className="opacity-60" />
    </a>
  );
  return (
    <div className="space-y-3 text-sm">
      {list.length ? (
        <ul className="divide-y divide-border/60 rounded-lg border border-border">
          {shown.map((f, i) => (
            <li key={`${f.type}-${f.mhz}-${i}`} className="flex items-center gap-3 px-3 py-1.5">
              <span className="num w-12 shrink-0 text-[11px] font-bold text-muted">{f.type}</span>
              <span className="min-w-0 flex-1 truncate">{radioLabel(f, (k) => t(`types.${k}` as "types.TWR"))}</span>
              <b className="num shrink-0">{f.mhz}</b>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">{t("none", { icao })}</p>
      )}
      {list.length > max && !all && (
        <button type="button" className="text-xs font-semibold text-accent" onClick={() => setAll(true)}>{t("more", { n: list.length - max })}</button>
      )}
      <div className="flex flex-wrap items-center gap-2">{listen}</div>
      <p className="text-[11px] text-muted">{t("note")}</p>
    </div>
  );
}

export function AirportRadio({ icao, className }: { icao: string; className?: string }) {
  const t = useTranslations("app.radio");
  return (
    <Card title={<span className="flex items-center gap-2"><Radio size={16} /> {t("title", { icao })}</span>} className={className}>
      <RadioBody icao={icao} />
    </Card>
  );
}
