"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeftRight } from "lucide-react";
import {
  FUEL_DENSITY,
  FUEL_UNITS,
  UNITS,
  UNIT_QUANTITIES,
  convertCurrency,
  convertUnit,
  densityToSg,
  fuelInAllUnits,
  fuelUplift,
  roundForDisplay,
  type FuelType,
  type FuelUnit,
  type FxRates,
  type UnitQuantity,
} from "@cielo/core";
import { Card, PageTitle, Segmented } from "@/components/app/ui";

type Tab = "units" | "fuel" | "money";
const KEY = "geardown-converter";
/** the currencies most pilots use, first in the lists */
const TOP = ["EUR", "USD", "GBP", "CHF", "CAD", "AUD", "JPY", "SEK", "NOK", "DKK", "PLN", "CZK", "HUF", "TRY", "CNY", "HKD", "SGD", "INR", "BRL", "MXN", "ZAR", "AED"];

interface Saved {
  tab: Tab;
  q: UnitQuantity;
  pair: Partial<Record<UnitQuantity, [string, string]>>;
  fuel: FuelType;
  density: number;
  fuelUnit: FuelUnit;
  obUnit: FuelUnit;
  reqUnit: FuelUnit;
  cur: [string, string];
}
const DEFAULTS: Saved = { tab: "units", q: "altitude", pair: {}, fuel: "jetA1", density: 0.8, fuelUnit: "L", obUnit: "kg", reqUnit: "kg", cur: ["EUR", "USD"] };
const DEFAULT_PAIR: Record<UnitQuantity, [string, string]> = {
  altitude: ["ft", "m"],
  distance: ["NM", "km"],
  speed: ["kt", "km/h"],
  vspeed: ["ft/min", "m/s"],
  pressure: ["inHg", "hPa"],
  temperature: ["°C", "°F"],
  mass: ["kg", "lb"],
  volume: ["USG", "L"],
};

/** reads a number typed with a comma or a dot; empty → NaN */
const num = (s: string) => (s.trim() === "" ? NaN : Number(s.replace(/\s/g, "").replace(",", ".")));

function useSaved(): [Saved, (p: Partial<Saved>) => void] {
  const [s, set] = useState<Saved>(DEFAULTS);
  useEffect(() => {
    try {
      const v = localStorage.getItem(KEY);
      if (v) set({ ...DEFAULTS, ...(JSON.parse(v) as Partial<Saved>) });
    } catch {}
  }, []);
  const update = (p: Partial<Saved>) =>
    set((old) => {
      const n = { ...old, ...p };
      try {
        localStorage.setItem(KEY, JSON.stringify(n));
      } catch {}
      return n;
    });
  return [s, update];
}

/** Pilot converter: units (altitude, speed, QNH…), fuel volume ↔ mass with the fuel's density, and money (ECB rates). */
export default function ConverterPage() {
  const t = useTranslations("app.converter");
  const [s, save] = useSaved();
  return (
    <div className="space-y-5">
      <PageTitle title={t("title")} subtitle={t("subtitle")} />
      <Segmented<Tab>
        value={s.tab}
        onChange={(tab) => save({ tab })}
        options={[
          { value: "units", label: t("tabs.units") },
          { value: "fuel", label: t("tabs.fuel") },
          { value: "money", label: t("tabs.money") },
        ]}
      />
      {s.tab === "units" && <Units s={s} save={save} />}
      {s.tab === "fuel" && <Fuel s={s} save={save} />}
      {s.tab === "money" && <Money s={s} save={save} />}
    </div>
  );
}

function useFmt() {
  const locale = useLocale();
  return (v: number, digits = 2) => (Number.isFinite(v) ? new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(roundForDisplay(v, digits)) : "—");
}

function Swap({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border bg-surface text-accent transition hover:bg-accent/10">
      <ArrowLeftRight size={18} />
    </button>
  );
}

function Select({ value, options, onChange, label }: { value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="input h-12 w-full text-base font-semibold">
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function BigInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return <input aria-label={label} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className="input num h-14 w-full text-2xl font-semibold" />;
}

// ------------------------------------------------------------------ units

function Units({ s, save }: { s: Saved; save: (p: Partial<Saved>) => void }) {
  const t = useTranslations("app.converter");
  const fmt = useFmt();
  const [raw, setRaw] = useState("1000");
  const q = s.q;
  const [from, to] = s.pair[q] ?? DEFAULT_PAIR[q];
  const setPair = (p: [string, string]) => save({ pair: { ...s.pair, [q]: p } });
  const units = Object.keys(UNITS[q]);
  const v = num(raw);
  const out = convertUnit(q, v, from, to);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {UNIT_QUANTITIES.map((k) => (
          <button key={k} type="button" onClick={() => save({ q: k })} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${k === q ? "border-accent bg-accent/10 text-accent" : "border-border text-muted hover:text-ink"}`}>
            {t(`q.${k}`)}
          </button>
        ))}
      </div>
      <Card>
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div className="space-y-2">
            <BigInput label={t("value")} value={raw} onChange={setRaw} />
            <Select label={t("from")} value={from} onChange={(u) => setPair([u, to])} options={units.map((u) => ({ value: u, label: u }))} />
          </div>
          <div className="flex justify-center pb-0.5">
            <Swap label={t("swap")} onClick={() => (setPair([to, from]), Number.isFinite(out) && setRaw(String(roundForDisplay(out, 4))))} />
          </div>
          <div className="space-y-2">
            <p className="num flex h-14 items-center rounded-xl bg-accent/10 px-4 text-2xl font-bold text-accent">{fmt(out)}</p>
            <Select label={t("to")} value={to} onChange={(u) => setPair([from, u])} options={units.map((u) => ({ value: u, label: u }))} />
          </div>
        </div>
      </Card>
      <Card title={t("allUnits")}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {units.map((u) => (
            <div key={u} className="rounded-xl border border-border px-3 py-2">
              <p className="num text-lg font-semibold">{fmt(convertUnit(q, v, from, u))}</p>
              <p className="text-xs text-muted">{u}</p>
            </div>
          ))}
        </div>
        {q === "pressure" && <p className="mt-3 text-xs text-muted">{t("qnhHint")}</p>}
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ fuel

const FUELS: FuelType[] = ["jetA1", "jetA", "avgas", "jp4", "custom"];

function Fuel({ s, save }: { s: Saved; save: (p: Partial<Saved>) => void }) {
  const t = useTranslations("app.converter");
  const fmt = useFmt();
  const [raw, setRaw] = useState("1000");
  const [densRaw, setDensRaw] = useState(String(s.density));
  const [ob, setOb] = useState("2000");
  const [req, setReq] = useState("5000");
  useEffect(() => setDensRaw(String(s.density)), [s.density]);
  const d = num(densRaw);
  const setFuel = (f: FuelType) => save(f === "custom" ? { fuel: f } : { fuel: f, density: FUEL_DENSITY[f] });
  const all = useMemo(() => fuelInAllUnits(num(raw), s.fuelUnit, d), [raw, s.fuelUnit, d]);
  const up = useMemo(() => fuelUplift(num(ob), s.obUnit, num(req), s.reqUnit, d), [ob, req, s.obUnit, s.reqUnit, d]);
  const unitOpts = FUEL_UNITS.map((u) => ({ value: u, label: u }));
  return (
    <div className="space-y-4">
      <Card title={t("fuelType")}>
        <div className="flex flex-wrap items-end gap-3">
          <Segmented<FuelType> value={s.fuel} onChange={setFuel} options={FUELS.map((f) => ({ value: f, label: t(`fuels.${f}`) }))} />
          <label className="text-xs font-semibold text-muted">
            {t("density")}
            <input
              inputMode="decimal"
              value={densRaw}
              onChange={(e) => {
                setDensRaw(e.target.value);
                const v = num(e.target.value);
                if (v > 0.5 && v < 1.1) save({ density: v, fuel: "custom" });
              }}
              className="input num mt-1 block w-28 font-semibold"
            />
          </label>
          <p className="pb-2 text-xs text-muted">{Number.isFinite(d) ? t("sg", { v: fmt(densityToSg(d), 3) }) : null}</p>
        </div>
        <p className="mt-3 text-xs text-muted">{t("densityHint")}</p>
      </Card>

      <Card title={t("quantity")}>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px]">
          <BigInput label={t("value")} value={raw} onChange={setRaw} />
          <Select label={t("unit")} value={s.fuelUnit} onChange={(u) => save({ fuelUnit: u as FuelUnit })} options={unitOpts} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {FUEL_UNITS.map((u) => (
            <div key={u} className={`rounded-xl border px-3 py-2 ${u === s.fuelUnit ? "border-accent/50 bg-accent/10" : "border-border"}`}>
              <p className="num text-lg font-semibold">{fmt(all[u], 1)}</p>
              <p className="text-xs text-muted">{u}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card title={t("uplift")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-xs font-semibold text-muted">{t("onBoard")}</p>
            <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-2">
              <input aria-label={t("onBoard")} inputMode="decimal" value={ob} onChange={(e) => setOb(e.target.value)} className="input num h-12 text-xl font-semibold" />
              <Select label={t("unit")} value={s.obUnit} onChange={(u) => save({ obUnit: u as FuelUnit })} options={unitOpts} />
            </div>
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold text-muted">{t("required")}</p>
            <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-2">
              <input aria-label={t("required")} inputMode="decimal" value={req} onChange={(e) => setReq(e.target.value)} className="input num h-12 text-xl font-semibold" />
              <Select label={t("unit")} value={s.reqUnit} onChange={(u) => save({ reqUnit: u as FuelUnit })} options={unitOpts} />
            </div>
          </div>
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">{t("toLoad")}</p>
        <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {FUEL_UNITS.map((u) => (
            <div key={u} className="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2">
              <p className="num text-lg font-bold text-accent">{fmt(up[u], 0)}</p>
              <p className="text-xs text-muted">{u}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">{t("upliftHint")}</p>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------------ money

function Money({ s, save }: { s: Saved; save: (p: Partial<Saved>) => void }) {
  const t = useTranslations("app.converter");
  const locale = useLocale();
  const fmt = useFmt();
  const [fx, setFx] = useState<FxRates | null | undefined>(undefined);
  const [raw, setRaw] = useState("100");
  useEffect(() => {
    fetch("/api/fx")
      .then((r) => (r.ok ? (r.json() as Promise<FxRates>) : null))
      .then((x) => setFx(x && x.rates ? x : null))
      .catch(() => setFx(null));
  }, []);
  const codes = useMemo(() => {
    const all = fx ? ["EUR", ...Object.keys(fx.rates)] : TOP;
    return [...TOP.filter((c) => all.includes(c)), ...all.filter((c) => !TOP.includes(c)).sort()];
  }, [fx]);
  const name = useMemo(() => {
    try {
      const dn = new Intl.DisplayNames([locale], { type: "currency" });
      return (c: string) => `${c} · ${dn.of(c) ?? c}`;
    } catch {
      return (c: string) => c;
    }
  }, [locale]);
  const [from, to] = s.cur;
  const out = fx ? convertCurrency(num(raw), from, to, fx) : NaN;
  const money = (v: number, c: string) => (Number.isFinite(v) ? new Intl.NumberFormat(locale, { style: "currency", currency: c, maximumFractionDigits: 2 }).format(v) : "—");
  const opts = codes.map((c) => ({ value: c, label: name(c) }));
  return (
    <div className="space-y-4">
      <Card>
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div className="space-y-2">
            <BigInput label={t("amount")} value={raw} onChange={setRaw} />
            <Select label={t("from")} value={from} onChange={(c) => save({ cur: [c, to] })} options={opts} />
          </div>
          <div className="flex justify-center pb-0.5">
            <Swap label={t("swap")} onClick={() => save({ cur: [to, from] })} />
          </div>
          <div className="space-y-2">
            <p className="num flex h-14 items-center rounded-xl bg-accent/10 px-4 text-2xl font-bold text-accent">{fx === undefined ? "…" : money(out, to)}</p>
            <Select label={t("to")} value={to} onChange={(c) => save({ cur: [from, c] })} options={opts} />
          </div>
        </div>
        {fx && Number.isFinite(out) && (
          <p className="num mt-3 text-sm text-muted">
            1 {from} = {fmt(convertCurrency(1, from, to, fx), 4)} {to} · 1 {to} = {fmt(convertCurrency(1, to, from, fx), 4)} {from}
          </p>
        )}
      </Card>
      <p className="text-xs text-muted">
        {fx === null
          ? t("fxUnavailable")
          : fx
            ? t("fxSource", { date: new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${fx.date}T12:00:00Z`)) })
            : t("fxLoading")}
      </p>
    </div>
  );
}
