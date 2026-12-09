import { describe, expect, it } from "vitest";
import { convertCurrency, convertFuel, convertUnit, fuelUplift, parseEcbRates, roundForDisplay } from "./convert";

describe("convertUnit", () => {
  it("altitude and distance", () => {
    expect(convertUnit("altitude", 1000, "ft", "m")).toBeCloseTo(304.8, 6);
    expect(convertUnit("distance", 1, "NM", "km")).toBeCloseTo(1.852, 9);
    expect(convertUnit("distance", 100, "SM", "NM")).toBeCloseTo(86.8976, 3);
  });
  it("speed and vertical speed", () => {
    expect(convertUnit("speed", 100, "kt", "km/h")).toBeCloseTo(185.2, 6);
    expect(convertUnit("vspeed", 1000, "ft/min", "m/s")).toBeCloseTo(5.08, 6);
  });
  it("pressure", () => {
    expect(convertUnit("pressure", 29.92, "inHg", "hPa")).toBeCloseTo(1013.2, 1);
    expect(convertUnit("pressure", 1013.25, "hPa", "mmHg")).toBeCloseTo(760, 0);
  });
  it("temperature", () => {
    expect(convertUnit("temperature", 15, "°C", "°F")).toBeCloseTo(59, 9);
    expect(convertUnit("temperature", -40, "°F", "°C")).toBeCloseTo(-40, 9);
    expect(convertUnit("temperature", 0, "°C", "K")).toBeCloseTo(273.15, 9);
  });
  it("mass and volume", () => {
    expect(convertUnit("mass", 1, "lb", "kg")).toBe(0.45359237);
    expect(convertUnit("volume", 1, "USG", "L")).toBe(3.785411784);
  });
  it("unknown unit gives NaN", () => {
    expect(convertUnit("mass", 1, "st", "kg")).toBeNaN();
  });
});

describe("fuel", () => {
  it("volume to mass with Jet A-1", () => {
    expect(convertFuel(1000, "L", "kg", 0.8)).toBeCloseTo(800, 9);
    expect(convertFuel(1000, "USG", "lb", 0.8)).toBeCloseTo(6676.3, 1);
  });
  it("mass to volume and back", () => {
    const l = convertFuel(5000, "kg", "L", 0.8);
    expect(l).toBeCloseTo(6250, 9);
    expect(convertFuel(l, "L", "kg", 0.8)).toBeCloseTo(5000, 9);
  });
  it("same family needs no density", () => {
    expect(convertFuel(10, "USG", "L", 0)).toBeCloseTo(37.854, 3);
    expect(convertFuel(10, "kg", "L", 0)).toBeNaN();
  });
  it("uplift", () => {
    const u = fuelUplift(2000, "kg", 5000, "kg", 0.8);
    expect(u.kg).toBeCloseTo(3000, 9);
    expect(u.L).toBeCloseTo(3750, 9);
    expect(fuelUplift(6000, "kg", 5000, "kg", 0.8).kg).toBe(0);
  });
});

describe("currency", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><gesmes:Envelope><Cube><Cube time='2026-12-09'>
    <Cube currency='USD' rate='1.0850'/><Cube currency='GBP' rate='0.8420'/><Cube currency='CHF' rate='0.9400'/></Cube></Cube></gesmes:Envelope>`;
  it("parses the ECB file", () => {
    const fx = parseEcbRates(xml)!;
    expect(fx.date).toBe("2026-12-09");
    expect(fx.rates.USD).toBe(1.085);
    expect(Object.keys(fx.rates)).toHaveLength(3);
  });
  it("converts through EUR", () => {
    const fx = parseEcbRates(xml)!;
    expect(convertCurrency(100, "EUR", "USD", fx)).toBeCloseTo(108.5, 9);
    expect(convertCurrency(108.5, "USD", "EUR", fx)).toBeCloseTo(100, 9);
    expect(convertCurrency(100, "GBP", "CHF", fx)).toBeCloseTo((100 / 0.842) * 0.94, 9);
    expect(convertCurrency(1, "XXX", "EUR", fx)).toBeNaN();
  });
  it("rejects garbage", () => {
    expect(parseEcbRates("<html/>")).toBeNull();
  });
});

it("roundForDisplay", () => {
  expect(roundForDisplay(1234.567)).toBe(1234.6);
  expect(roundForDisplay(12.3456)).toBe(12.35);
  expect(roundForDisplay(0.123456)).toBe(0.123);
});
