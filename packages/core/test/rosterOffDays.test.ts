import { describe, expect, it } from "vitest";
import { icalToRosterEvent } from "../src";

const ev = (summary: string, startUtc: string, endUtc: string) => icalToRosterEvent({ uid: summary, summary, startUtc, endUtc } as never, "p", () => undefined);

describe("days off in a roster", () => {
  it("reads a scheduled break and paid leave as days off", () => {
    expect(ev("(SB) Scheduled Break", "2026-12-04T00:00:00Z", "2026-12-07T00:00:00Z").kind).toBe("OFF");
    expect(ev("Scheduled break", "2026-12-04T23:00:00Z", "2026-12-05T22:59:00Z").kind).toBe("OFF");
    expect(ev("(PL) Paid Leave", "2026-12-10T00:00:00Z", "2026-12-12T00:00:00Z").kind).toBe("OFF");
    expect(ev("Annual leave", "2026-12-10T00:00:00Z", "2026-12-12T00:00:00Z").kind).toBe("LEAVE");
    expect(ev("(AJD214K) Flight LFPB - EGMC", "2026-12-10T08:00:00Z", "2026-12-10T09:10:00Z").kind).toBe("FLIGHT");
  });
});
