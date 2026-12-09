// Pilot converter: units, fuel (volume ↔ mass with a density) and money (from a EUR-based rates table).
// Exact factors only: 1 ft = 0.3048 m, 1 NM = 1852 m, 1 SM = 1609.344 m, 1 lb = 0.45359237 kg,
// 1 USG = 3.785411784 L, 1 Imp gal = 4.54609 L, 1 inHg = 33.8639 hPa, 1 mmHg = 1.333224 hPa.

export type UnitQuantity = "altitude" | "distance" | "speed" | "vspeed" | "pressure" | "temperature" | "mass" | "volume";

/** each unit as a factor to the quantity's base unit (m, m, m/s, m/s, hPa, —, kg, L); temperature is handled apart */
export const UNITS: Record<UnitQuantity, Record<string, number>> = {
  altitude: { ft: 0.3048, m: 1 },
  distance: { NM: 1852, km: 1000, SM: 1609.344, m: 1, ft: 0.3048 },
  speed: { kt: 1852 / 3600, "km/h": 1000 / 3600, mph: 1609.344 / 3600, "m/s": 1 },
  vspeed: { "ft/min": 0.3048 / 60, "m/s": 1 },
  pressure: { hPa: 1, inHg: 33.8639, mmHg: 1.333224 },
  temperature: { "°C": 1, "°F": 1, K: 1 },
  mass: { kg: 1, lb: 0.45359237 },
  volume: { L: 1, USG: 3.785411784, "Imp gal": 4.54609 },
};

export const UNIT_QUANTITIES = Object.keys(UNITS) as UnitQuantity[];

function toCelsius(v: number, from: string): number {
  if (from === "°F") return ((v - 32) * 5) / 9;
  if (from === "K") return v - 273.15;
  return v;
}
function fromCelsius(c: number, to: string): number {
  if (to === "°F") return (c * 9) / 5 + 32;
  if (to === "K") return c + 273.15;
  return c;
}

/** converts a value between two units of the same quantity; NaN when a unit is unknown */
export function convertUnit(quantity: UnitQuantity, value: number, from: string, to: string): number {
  if (quantity === "temperature") {
    if (!(from in UNITS.temperature) || !(to in UNITS.temperature)) return NaN;
    return fromCelsius(toCelsius(value, from), to);
  }
  const f = UNITS[quantity]?.[from];
  const t = UNITS[quantity]?.[to];
  if (f === undefined || t === undefined) return NaN;
  return (value * f) / t;
}

// ------------------------------------------------------------------ fuel

export type FuelType = "jetA1" | "jetA" | "avgas" | "jp4" | "custom";
/** typical densities at 15 °C, kg/L (the real one is on the fuel docket and changes with temperature) */
export const FUEL_DENSITY: Record<Exclude<FuelType, "custom">, number> = { jetA1: 0.8, jetA: 0.8, avgas: 0.72, jp4: 0.76 };

export type FuelUnit = "L" | "USG" | "Imp gal" | "kg" | "lb";
export const FUEL_UNITS: FuelUnit[] = ["L", "USG", "Imp gal", "kg", "lb"];
const isMass = (u: FuelUnit) => u === "kg" || u === "lb";

/** a fuel quantity in litres */
function toLitres(v: number, unit: FuelUnit, density: number): number {
  if (isMass(unit)) return convertUnit("mass", v, unit, "kg") / density;
  return convertUnit("volume", v, unit, "L");
}
function fromLitres(l: number, unit: FuelUnit, density: number): number {
  if (isMass(unit)) return convertUnit("mass", l * density, "kg", unit);
  return convertUnit("volume", l, "L", unit);
}

/** any fuel unit to any other, volume or mass, with a density in kg/L; NaN for a density ≤ 0 */
export function convertFuel(value: number, from: FuelUnit, to: FuelUnit, density: number): number {
  if (!(density > 0) && (isMass(from) !== isMass(to))) return NaN;
  return fromLitres(toLitres(value, from, density), to, density);
}

/** the same quantity in every fuel unit */
export function fuelInAllUnits(value: number, from: FuelUnit, density: number): Record<FuelUnit, number> {
  return Object.fromEntries(FUEL_UNITS.map((u) => [u, convertFuel(value, from, u, density)])) as Record<FuelUnit, number>;
}

/** specific gravity (relative to water at 4 °C, 0.999972 kg/L) ↔ density in kg/L */
export const sgToDensity = (sg: number) => sg * 0.999972;
export const densityToSg = (d: number) => d / 0.999972;

/** fuel to load: required − on board (never negative), expressed in every unit */
export function fuelUplift(onBoard: number, onBoardUnit: FuelUnit, required: number, requiredUnit: FuelUnit, density: number): Record<FuelUnit, number> {
  const need = Math.max(0, toLitres(required, requiredUnit, density) - toLitres(onBoard, onBoardUnit, density));
  return Object.fromEntries(FUEL_UNITS.map((u) => [u, fromLitres(need, u, density)])) as Record<FuelUnit, number>;
}

// ------------------------------------------------------------------ money

/** reference rates: 1 EUR = rates[code] units of that currency (ECB style) */
export interface FxRates {
  date: string;
  base: "EUR";
  rates: Record<string, number>;
}

/** converts an amount between two currencies of the table; NaN when one is missing */
export function convertCurrency(amount: number, from: string, to: string, fx: Pick<FxRates, "rates">): number {
  const rate = (c: string) => (c === "EUR" ? 1 : fx.rates[c]);
  const f = rate(from), t = rate(to);
  if (!f || !t) return NaN;
  return (amount / f) * t;
}

/** reads the ECB daily reference rates XML (eurofxref-daily.xml) */
export function parseEcbRates(xml: string): FxRates | null {
  const date = /time=['"](\d{4}-\d{2}-\d{2})['"]/.exec(xml)?.[1];
  const rates: Record<string, number> = {};
  for (const m of xml.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) rates[m[1]!] = Number(m[2]);
  if (!date || Object.keys(rates).length === 0) return null;
  return { date, base: "EUR", rates };
}

/** a number for display: no trailing zeros, sensible precision */
export function roundForDisplay(v: number, digits = 2): number {
  if (!Number.isFinite(v)) return v;
  const a = Math.abs(v);
  const d = a >= 1000 ? Math.min(digits, 1) : a >= 1 ? digits : Math.max(digits, 3);
  const p = 10 ** d;
  return Math.round(v * p) / p;
}
