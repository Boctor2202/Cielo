import { describe, expect, it } from "vitest";
import { dueEmail, trialDaysLeft, type PilotFacts } from "./plan.ts";

const DAY = 86_400_000;
const start = Date.parse("2026-12-01T10:00:00Z");
const facts = (over: Partial<PilotFacts> = {}): PilotFacts => ({ startedAt: new Date(start).toISOString(), flights: 0, hasRoster: false, subscribed: false, sent: new Set(), ...over });
const at = (days: number) => start + days * DAY;

describe("getting-started e-mails", () => {
  it("welcomes a new pilot once, within two days", () => {
    expect(dueEmail(facts(), at(0.01))).toBe("welcome");
    expect(dueEmail(facts({ sent: new Set(["welcome"]) }), at(1))).toBeNull();
    expect(dueEmail(facts(), at(2.5))).toBe("import_d2");
  });
  it("nudges an empty logbook on days 2, 10 and 18, and stops once a flight is in", () => {
    const sent = new Set(["welcome"] as const);
    expect(dueEmail(facts({ sent }), at(2.1))).toBe("import_d2");
    expect(dueEmail(facts({ sent, flights: 3 }), at(2.1))).toBeNull();
    expect(dueEmail(facts({ sent }), at(10.5))).toBe("import_d10");
    expect(dueEmail(facts({ sent }), at(18.2))).toBe("import_d18");
    expect(dueEmail(facts({ sent, flights: 1 }), at(18.2))).toBeNull();
    expect(dueEmail(facts({ sent }), at(14))).toBeNull();
  });
  it("keeps the last import nudge open until the end of the trial, once", () => {
    const sent = new Set(["welcome", "import_d2", "import_d10"] as const);
    expect(dueEmail(facts({ sent }), at(24))).toBe("import_d18");
    expect(dueEmail(facts({ sent }), at(28.5))).toBe("import_d18");
    expect(dueEmail(facts({ sent: new Set([...sent, "import_d18"]) }), at(28.5))).toBeNull();
    expect(dueEmail(facts({ sent, flights: 2 }), at(28.5))).toBeNull();
    expect(dueEmail(facts({ sent }), at(30.5))).toBeNull();
  });
  it("suggests the roster on day 5 to a pilot without one", () => {
    expect(dueEmail(facts({ flights: 4 }), at(5.5))).toBe("roster_d5");
    expect(dueEmail(facts({ flights: 4, hasRoster: true }), at(5.5))).toBeNull();
  });
  it("never sends an early e-mail late, nor one twice", () => {
    expect(dueEmail(facts(), at(40))).toBeNull();
    expect(dueEmail(facts({ sent: new Set(["import_d10"]) }), at(11))).toBeNull();
    expect(dueEmail(facts({ startedAt: "nonsense" }), at(1))).toBeNull();
  });
  it("counts the trial's days left, none for a subscriber", () => {
    expect(trialDaysLeft(facts(), at(18.2))).toBe(12);
    expect(trialDaysLeft(facts(), at(35))).toBe(0);
    expect(trialDaysLeft(facts({ subscribed: true }), at(18))).toBeNull();
  });
});
