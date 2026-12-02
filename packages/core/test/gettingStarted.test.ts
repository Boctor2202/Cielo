import { describe, expect, it } from "vitest";
import { gettingStarted } from "../src";

describe("getting started", () => {
  it("ticks each step from what the pilot has done", () => {
    const steps = gettingStarted({ pilot: { fullName: "Thomas Mercier", homeBaseIcao: "LFPG", authority: "EASA" }, flights: 0, balances: 1, licences: 0, rosterLink: true, askedRoger: false, toured: false });
    expect(Object.fromEntries(steps.map((s) => [s.id, s.done]))).toEqual({ profile: true, licences: false, import: true, roster: true, signature: false, roger: false, tour: false });
    expect(gettingStarted({ pilot: { fullName: "T", homeBaseIcao: undefined }, flights: 0, balances: 0, licences: 0, rosterLink: false, askedRoger: false, toured: false })[0]!.done).toBe(false);
  });
});
