import React, { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Ionicons from "@expo/vector-icons/Ionicons";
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
import { Card, Chip, Field, Row, Screen, Segmented, Select, Txt, tap } from "../../src/components/ui";
import { API_URL } from "../../src/api";
import type { I18nKey } from "../../src/i18n";
import { useApp } from "../../src/state";
import { useTheme, font, mono, space, radius } from "../../src/theme";

type Tab = "units" | "fuel" | "money";
const KEY = "geardown-converter";
const TOP = ["EUR", "USD", "GBP", "CHF", "CAD", "AUD", "JPY", "SEK", "NOK", "DKK", "PLN", "CZK", "HUF", "TRY", "CNY", "HKD", "SGD", "INR", "BRL", "MXN", "ZAR", "AED"];
const FUELS: FuelType[] = ["jetA1", "jetA", "avgas", "jp4", "custom"];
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
const num = (s: string) => (s.trim() === "" ? NaN : Number(s.replace(/\s/g, "").replace(",", ".")));

function useSaved(): [Saved, (p: Partial<Saved>) => void] {
  const [s, set] = useState<Saved>(DEFAULTS);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => v && set({ ...DEFAULTS, ...(JSON.parse(v) as Partial<Saved>) }))
      .catch(() => undefined);
  }, []);
  const update = (p: Partial<Saved>) =>
    set((old) => {
      const n = { ...old, ...p };
      void AsyncStorage.setItem(KEY, JSON.stringify(n)).catch(() => undefined);
      return n;
    });
  return [s, update];
}

/** Pilot converter: units (altitude, speed, QNH…), fuel volume ↔ mass with the fuel's density, and money (ECB rates). */
export default function Converter() {
  const { t } = useApp();
  const [s, save] = useSaved();
  return (
    <Screen>
      <Segmented<Tab>
        value={s.tab}
        onChange={(tab) => save({ tab })}
        options={[
          { value: "units", label: t("conv.tabs.units") },
          { value: "fuel", label: t("conv.tabs.fuel") },
          { value: "money", label: t("conv.tabs.money") },
        ]}
      />
      {s.tab === "units" && <Units s={s} save={save} />}
      {s.tab === "fuel" && <Fuel s={s} save={save} />}
      {s.tab === "money" && <Money s={s} save={save} />}
    </Screen>
  );
}

function useFmt() {
  const { pilot } = useApp();
  return (v: number, digits = 2) => {
    if (!Number.isFinite(v)) return "—";
    try {
      return new Intl.NumberFormat(pilot.locale, { maximumFractionDigits: 6 }).format(roundForDisplay(v, digits));
    } catch {
      return String(roundForDisplay(v, digits));
    }
  };
}

function Big({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return <Field label={label} value={value} onChangeText={onChange} keyboardType="decimal-pad" monoValue style={{ flex: 1 }} />;
}

function Result({ text }: { text: string }) {
  const c = useTheme();
  return (
    <View style={{ borderRadius: radius.md, backgroundColor: c.scheme === "dark" ? "rgba(34,197,94,0.14)" : "rgba(21,128,61,0.1)", paddingHorizontal: space.md, paddingVertical: space.md }}>
      <Txt style={{ ...mono, ...font.bold, fontSize: 28, color: c.accent }}>{text}</Txt>
    </View>
  );
}

function SwapButton({ onPress, label }: { onPress: () => void; label: string }) {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => (tap(), onPress())} style={{ alignSelf: "center", padding: 10, borderRadius: 22, borderWidth: 1, borderColor: c.accent }}>
      <Ionicons name="swap-vertical" size={20} color={c.accent} />
    </Pressable>
  );
}

/** a grid of small value/unit tiles */
function Tiles({ items, highlight }: { items: { unit: string; value: string }[]; highlight?: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
      {items.map((x) => (
        <View key={x.unit} style={{ width: "48%", borderRadius: radius.md, borderWidth: 1, borderColor: x.unit === highlight ? c.accent : "rgba(127,127,127,0.25)", padding: space.sm }}>
          <Txt style={{ ...mono, ...font.semibold, fontSize: 18 }}>{x.value}</Txt>
          <Txt variant="small">{x.unit}</Txt>
        </View>
      ))}
    </View>
  );
}

// ------------------------------------------------------------------ units

function Units({ s, save }: { s: Saved; save: (p: Partial<Saved>) => void }) {
  const { t } = useApp();
  const fmt = useFmt();
  const [raw, setRaw] = useState("1000");
  const q = s.q;
  const [from, to] = s.pair[q] ?? DEFAULT_PAIR[q];
  const setPair = (p: [string, string]) => save({ pair: { ...s.pair, [q]: p } });
  const units = Object.keys(UNITS[q]);
  const v = num(raw);
  const out = convertUnit(q, v, from, to);
  const opts = units.map((u) => ({ value: u, label: u }));
  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {UNIT_QUANTITIES.map((k) => (
          <Chip key={k} label={t(`conv.q.${k}` as I18nKey)} selected={k === q} onPress={() => save({ q: k })} />
        ))}
      </View>
      <Card>
        <View style={{ gap: space.sm }}>
          <Row>
            <Big label={t("conv.value")} value={raw} onChange={setRaw} />
            <View style={{ width: 120 }}>
              <Select label={t("conv.from")} value={from} options={opts} onChange={(u) => setPair([u, to])} />
            </View>
          </Row>
          <SwapButton label={t("conv.swap")} onPress={() => (setPair([to, from]), Number.isFinite(out) && setRaw(String(roundForDisplay(out, 4))))} />
          <Row style={{ alignItems: "flex-end" }}>
            <View style={{ flex: 1 }}>
              <Result text={fmt(out)} />
            </View>
            <View style={{ width: 120 }}>
              <Select label={t("conv.to")} value={to} options={opts} onChange={(u) => setPair([from, u])} />
            </View>
          </Row>
        </View>
      </Card>
      <Card>
        <View style={{ gap: space.sm }}>
          <Txt variant="h2">{t("conv.allUnits")}</Txt>
          <Tiles items={units.map((u) => ({ unit: u, value: fmt(convertUnit(q, v, from, u)) }))} />
          {q === "pressure" ? <Txt variant="small">{t("conv.qnhHint")}</Txt> : null}
        </View>
      </Card>
    </>
  );
}

// ------------------------------------------------------------------ fuel

function Fuel({ s, save }: { s: Saved; save: (p: Partial<Saved>) => void }) {
  const { t } = useApp();
  const fmt = useFmt();
  const [raw, setRaw] = useState("1000");
  const [densRaw, setDensRaw] = useState(String(s.density));
  const [ob, setOb] = useState("2000");
  const [req, setReq] = useState("5000");
  useEffect(() => setDensRaw(String(s.density)), [s.density]);
  const d = num(densRaw);
  const all = useMemo(() => fuelInAllUnits(num(raw), s.fuelUnit, d), [raw, s.fuelUnit, d]);
  const up = useMemo(() => fuelUplift(num(ob), s.obUnit, num(req), s.reqUnit, d), [ob, req, s.obUnit, s.reqUnit, d]);
  const opts = FUEL_UNITS.map((u) => ({ value: u, label: u }));
  return (
    <>
      <Card>
        <View style={{ gap: space.sm }}>
          <Txt variant="h2">{t("conv.fuelType")}</Txt>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {FUELS.map((f) => (
              <Chip key={f} label={t(`conv.fuels.${f}` as I18nKey)} selected={f === s.fuel} onPress={() => save(f === "custom" ? { fuel: f } : { fuel: f, density: FUEL_DENSITY[f] })} />
            ))}
          </View>
          <Field
            label={t("conv.density")}
            value={densRaw}
            keyboardType="decimal-pad"
            monoValue
            onChangeText={(x) => {
              setDensRaw(x);
              const v = num(x);
              if (v > 0.5 && v < 1.1) save({ density: v, fuel: "custom" });
            }}
            hint={Number.isFinite(d) ? `${t("conv.sg", { v: fmt(densityToSg(d), 3) })} · ${t("conv.densityHint")}` : t("conv.densityHint")}
          />
        </View>
      </Card>
      <Card>
        <View style={{ gap: space.sm }}>
          <Txt variant="h2">{t("conv.quantity")}</Txt>
          <Row style={{ alignItems: "flex-end" }}>
            <Big label={t("conv.value")} value={raw} onChange={setRaw} />
            <View style={{ width: 120 }}>
              <Select label={t("conv.unit")} value={s.fuelUnit} options={opts} onChange={(u) => save({ fuelUnit: u })} />
            </View>
          </Row>
          <Tiles highlight={s.fuelUnit} items={FUEL_UNITS.map((u) => ({ unit: u, value: fmt(all[u], 1) }))} />
        </View>
      </Card>
      <Card>
        <View style={{ gap: space.sm }}>
          <Txt variant="h2">{t("conv.uplift")}</Txt>
          <Row style={{ alignItems: "flex-end" }}>
            <Big label={t("conv.onBoard")} value={ob} onChange={setOb} />
            <View style={{ width: 120 }}>
              <Select label={t("conv.unit")} value={s.obUnit} options={opts} onChange={(u) => save({ obUnit: u })} />
            </View>
          </Row>
          <Row style={{ alignItems: "flex-end" }}>
            <Big label={t("conv.required")} value={req} onChange={setReq} />
            <View style={{ width: 120 }}>
              <Select label={t("conv.unit")} value={s.reqUnit} options={opts} onChange={(u) => save({ reqUnit: u })} />
            </View>
          </Row>
          <Txt variant="label">{t("conv.toLoad")}</Txt>
          <Tiles items={FUEL_UNITS.map((u) => ({ unit: u, value: fmt(up[u], 0) }))} />
          <Txt variant="small">{t("conv.upliftHint")}</Txt>
        </View>
      </Card>
    </>
  );
}

// ------------------------------------------------------------------ money

function Money({ s, save }: { s: Saved; save: (p: Partial<Saved>) => void }) {
  const { t, pilot } = useApp();
  const fmt = useFmt();
  const [fx, setFx] = useState<FxRates | null | undefined>(undefined);
  const [raw, setRaw] = useState("100");
  useEffect(() => {
    fetch(`${API_URL}/api/fx`)
      .then((r) => (r.ok ? (r.json() as Promise<FxRates>) : null))
      .then((x) => setFx(x && x.rates ? x : null))
      .catch(() => setFx(null));
  }, []);
  const codes = useMemo(() => {
    const all = fx ? ["EUR", ...Object.keys(fx.rates)] : TOP;
    return [...TOP.filter((c) => all.includes(c)), ...all.filter((c) => !TOP.includes(c)).sort()];
  }, [fx]);
  const [from, to] = s.cur;
  const out = fx ? convertCurrency(num(raw), from, to, fx) : NaN;
  const money = (v: number, cur: string) => {
    if (!Number.isFinite(v)) return "—";
    try {
      return new Intl.NumberFormat(pilot.locale, { style: "currency", currency: cur, maximumFractionDigits: 2 }).format(v);
    } catch {
      return `${roundForDisplay(v, 2)} ${cur}`;
    }
  };
  const opts = codes.map((c) => ({ value: c, label: c }));
  let date = "";
  if (fx) {
    try {
      date = new Intl.DateTimeFormat(pilot.locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${fx.date}T12:00:00Z`));
    } catch {
      date = fx.date;
    }
  }
  return (
    <>
      <Card>
        <View style={{ gap: space.sm }}>
          <Row style={{ alignItems: "flex-end" }}>
            <Big label={t("conv.amount")} value={raw} onChange={setRaw} />
            <View style={{ width: 120 }}>
              <Select label={t("conv.from")} value={from} options={opts} onChange={(c) => save({ cur: [c, to] })} />
            </View>
          </Row>
          <SwapButton label={t("conv.swap")} onPress={() => save({ cur: [to, from] })} />
          <Row style={{ alignItems: "flex-end" }}>
            <View style={{ flex: 1 }}>
              <Result text={fx === undefined ? "…" : money(out, to)} />
            </View>
            <View style={{ width: 120 }}>
              <Select label={t("conv.to")} value={to} options={opts} onChange={(c) => save({ cur: [from, c] })} />
            </View>
          </Row>
          {fx && Number.isFinite(out) ? (
            <Txt variant="small">
              1 {from} = {fmt(convertCurrency(1, from, to, fx), 4)} {to} · 1 {to} = {fmt(convertCurrency(1, to, from, fx), 4)} {from}
            </Txt>
          ) : null}
        </View>
      </Card>
      <Txt variant="small">{fx === null ? t("conv.fxUnavailable") : fx ? t("conv.fxSource", { date }) : t("conv.fxLoading")}</Txt>
    </>
  );
}
