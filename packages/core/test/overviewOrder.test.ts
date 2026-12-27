import { describe, expect, it } from "vitest";
import { COACH_NEWS, coachNewsFor, dashboardWidgets, ftlMargins, widgetsFirst } from "../src";

const today = "2026-12-27";
const ok = { valid: true, validUntil: "2027-03-01" };
const base = { hasDuty: false, hasFlights: true, passengers: ok, expiryStates: ["valid"], today };
const ids = (first: ReturnType<typeof widgetsFirst>, pilot?: Parameters<typeof dashboardWidgets>[0], hud = false) => dashboardWidgets(pilot, { first, hud }).map((w) => w.id);

describe("the Overview's order", () => {
  it("starts with the hours when nothing asks for attention", () => {
    expect(ids(widgetsFirst(base))[0]).toBe("hero");
  });
  it("puts the next duty, then what asks for action, before the hours, and loses no widget", () => {
    const list = ids(widgetsFirst({ ...base, hasDuty: true, passengers: { valid: false }, expiryStates: ["valid", "expiring"] }));
    expect(list.slice(0, 4)).toEqual(["nextDuty", "recency", "expiries", "hero"]);
    expect([...list].sort()).toEqual(dashboardWidgets(undefined).map((w) => w.id).sort());
  });
  it("shows a recency about to lapse, not one with months left, nor an empty logbook's", () => {
    expect(widgetsFirst({ ...base, passengers: { valid: true, validUntil: "2027-01-05" } })).toEqual(["recency"]);
    expect(widgetsFirst(base)).toEqual([]);
    expect(widgetsFirst({ ...base, hasFlights: false, passengers: { valid: false } })).toEqual([]);
  });
  it("completes an odd row on the website", () => {
    expect(widgetsFirst({ ...base, hasDuty: true, pairs: true })).toEqual(["nextDuty", "lastFlight"]);
    expect(widgetsFirst({ ...base, hasDuty: true, expiryStates: ["expired"], pairs: true })).toEqual(["nextDuty", "expiries"]);
  });
  it("never moves the widgets of a pilot who arranged them", () => {
    const pilot = { dashboard: { widgets: [{ id: "hero", size: "l" }, { id: "nextDuty", size: "s" }] } } as never;
    expect(ids(["nextDuty"], pilot)).toEqual(["hero", "nextDuty"]);
  });
  it("keeps the HUD counter right after the total time", () => {
    expect(ids(["nextDuty"], undefined, true).slice(0, 3)).toEqual(["nextDuty", "hero", "hud"]);
    expect(ids([], { dashboard: { widgets: [{ id: "periods", size: "l" }, { id: "ftl", size: "l" }] } } as never, true)).toEqual(["periods", "hud", "ftl"]);
  });
});

describe("what is left under the duty limits", () => {
  const now = "2026-12-27T12:00:00.000Z";
  const h = 60;
  const c = { duty7d: 30 * h, duty14d: 50 * h, duty28d: 80 * h, flight28d: 41 * h + 20, flightYear: 880 * h, flight12m: 890 * h };
  it("gives the time left and the limit closest to being reached", () => {
    const { rows, nearest } = ftlMargins(c, "oro", now);
    expect(rows).toHaveLength(6);
    expect(rows.find((r) => r.key === "flight28d")!.left).toBe(58 * h + 40);
    expect(nearest).toMatchObject({ key: "flightYear", left: 20 * h, level: "warning" });
  });
  it("forgets the calendar year when it ends before the hours left could be flown", () => {
    const y = { ...c, flightYear: 700 * h, flight12m: 710 * h };
    expect(ftlMargins(y, "oro", now).nearest!.key).toBe("flight12m");
    expect(ftlMargins(y, "oro", "2026-10-01T00:00:00.000Z").nearest!.key).toBe("flightYear");
  });
  it("is negative over the limit, and follows the scheme", () => {
    expect(ftlMargins({ ...c, duty7d: 61 * h }, "oro", now).nearest).toMatchObject({ key: "duty7d", left: -h, level: "error" });
    expect(ftlMargins(c, "subq", now).rows.map((r) => r.key)).toEqual(["duty7d", "duty28d", "flight28d", "flightYear"]);
    expect(ftlMargins(c, "none", now)).toEqual({ rows: [], nearest: undefined });
  });
});

describe("a new feature of the Max plan", () => {
  it("is announced only to a plan that has it", () => {
    const p = { platform: "app" as const, seen: ["tutorial"], accountSince: "2026-12-01T00:00:00Z", now: Date.parse("2026-12-30T00:00:00Z") };
    const news = COACH_NEWS.filter((n) => n.id === "ftl.margin");
    expect(coachNewsFor({ ...p, max: true }, news)?.id).toBe("ftl.margin");
    expect(coachNewsFor(p, news)).toBeNull();
    const form = COACH_NEWS.filter((n) => n.id === "flight.more");
    const later = { ...p, now: Date.parse("2027-01-05T00:00:00Z") };
    expect(coachNewsFor({ ...later, write: true }, form)?.id).toBe("flight.more");
    expect(coachNewsFor(later, form)).toBeNull();
  });
});
