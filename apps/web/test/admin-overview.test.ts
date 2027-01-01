import { describe, expect, it } from "vitest";
import { pilotFigures } from "../src/lib/server/adminOverview";
import { flagsOf, type AdminPilot } from "../src/lib/server/adminPilots";

const NOW = Date.parse("2026-12-27T12:00:00Z");
const d = (n: number) => new Date(NOW - n * 86_400_000).toISOString();
const pilot = (x: Partial<AdminPilot>): AdminPilot => {
  const p: AdminPilot = { id: "x", email: null, full_name: null, locale: "en", created_at: d(3), subscription_tier: "free", subscription_expires_at: null, subscription: null, stage: "trial", since: d(3), trialEndsAt: d(-27), test: false, confirmed: true, flights: 0, lastActivity: d(1), channel: { signup: "app", app: d(1), web: null }, imports: null, roster: false, documents: 0, push: false, roger: 0, mails: [], unsubscribed: null, flags: [], ...x };
  return { ...p, flags: flagsOf(p, NOW) };
};
const failed = { tries: 1, last: { step: "error" as const, file_type: "pdf" as const, error: "upstream", platform: "ios", created_at: d(2) } };

describe("admin overview", () => {
  it("flags the pilots to look at", () => {
    expect(pilot({}).flags).toEqual(["empty"]);
    expect(pilot({ imports: failed }).flags).toEqual(["import_failed", "empty"]);
    expect(pilot({ imports: failed, flights: 4 }).flags).toEqual([]);
    expect(pilot({ flights: 4, trialEndsAt: d(-3) }).flags).toEqual(["trial_ending"]);
    expect(pilot({ confirmed: false, trialEndsAt: d(-3) }).flags).toEqual(["unconfirmed"]);
  });
  it("counts a yearly plan for a twelfth, and the trials that converted", () => {
    const sub = (tier: string, yearly: boolean) => ({ source: "stripe", tier, status: "active", yearly });
    const f = pilotFigures([pilot({ stage: "paying", subscription: sub("premium", true), flights: 9 }), pilot({ stage: "paying", subscription: sub("basic", false), flights: 9 }), pilot({ stage: "ended", created_at: d(40) }), pilot({ confirmed: false })], NOW);
    expect(f.mrr).toBe(11.49);
    expect(f.conversion).toEqual({ over: 3, paid: 2 });
    expect(f.funnel).toEqual({ signups: 3, confirmed: 2, flights: 2, paying: 2 });
    expect(f.signups7).toBe(3);
    expect(f.adoption.of).toBe(3);
  });
  it("lists who unsubscribed, the latest first", () => {
    const f = pilotFigures([pilot({}), pilot({ id: "a", email: "a@x.test", unsubscribed: { tips: true, documents: false, at: d(5) } }), pilot({ id: "b", full_name: "B", unsubscribed: { tips: true, documents: true, at: d(1) } })], NOW);
    expect(f.unsubscribed.map((u) => [u.who, u.tips, u.documents])).toEqual([["B", true, true], ["a@x.test", true, false]]);
  });
});
