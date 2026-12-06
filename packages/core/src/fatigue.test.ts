import { describe, expect, it } from "vitest";
import { bodyClock, clockMinute, fatigueWeek, homeOf, layoverPlanFor, layoverSleepPlans, minuteLabel, readjustDays, recovery, sleepReminders, woclOverlapMin } from "./fatigue";
import type { RosterEvent } from "./types";

const ev = (id: string, o: Partial<RosterEvent>): RosterEvent =>
  ({ id, pilotId: "p", kind: "FLIGHT", startUtc: "", endUtc: "", createdAt: "", updatedAt: "", ...o }) as RosterEvent;
const tz: Record<string, string> = { LFPG: "Europe/Paris", CYUL: "America/Toronto", KJFK: "America/New_York", RJTT: "Asia/Tokyo", LSGG: "Europe/Zurich" };
const opts = { timezoneOf: (i: string) => tz[i], settings: { reportBeforeMin: 60, releaseAfterMin: 30, homeBaseIcao: "LFPG", homeTimezone: "Europe/Paris" } };

// Paris → Montréal, 26 h on the ground, back overnight
const montreal = [
  ev("out", { depIcao: "LFPG", arrIcao: "CYUL", startUtc: "2026-12-07T13:00:00Z", endUtc: "2026-12-07T21:00:00Z" }),
  ev("back", { depIcao: "CYUL", arrIcao: "LFPG", startUtc: "2026-12-09T00:00:00Z", endUtc: "2026-12-09T07:00:00Z" }),
];

describe("clock helpers", () => {
  it("reads minutes of the day and WOCL overlap", () => {
    expect(clockMinute("2026-12-07T22:46:00Z", -300)).toBe(17 * 60 + 46);
    expect(minuteLabel(23 * 60 + 46)).toBe("23:46");
    expect(woclOverlapMin("2026-12-09T00:00:00Z", "2026-12-09T07:00:00Z", 60)).toBe(240);
    expect(woclOverlapMin("2026-12-09T08:00:00Z", "2026-12-09T16:00:00Z", 60)).toBe(0);
    expect(readjustDays(30)).toBe(0);
    expect(readjustDays(6 * 60)).toBe(6);
    expect(readjustDays(-6 * 60)).toBe(4);
  });
});

describe("body clock", () => {
  it("stays on base time on a short layover", () => {
    const b = bodyClock(montreal, "2026-12-07T22:46:00Z", opts);
    expect(b.localOffsetMin).toBe(-300);
    expect(b.bodyOffsetMin).toBe(60);
    expect(b.shiftMin).toBe(-360);
    expect(b.onHomeTime).toBe(true);
    expect(b.airportIcao).toBe("CYUL");
  });

  it("moves toward local time after the first day: 1 h 30 a day westward", () => {
    const long = [ev("out", { depIcao: "LFPG", arrIcao: "CYUL", startUtc: "2026-12-01T13:00:00Z", endUtc: "2026-12-01T21:00:00Z" })];
    // 3 days on the ground: 2 days of adaptation = 3 h
    expect(bodyClock(long, "2026-12-04T21:00:00Z", opts).bodyOffsetMin).toBe(60 - 180);
    // never past local time
    expect(bodyClock(long, "2026-12-12T21:00:00Z", opts).bodyOffsetMin).toBe(-300);
  });

  it("moves 1 h a day eastward", () => {
    const east = [ev("out", { depIcao: "LFPG", arrIcao: "RJTT", startUtc: "2026-12-01T10:00:00Z", endUtc: "2026-12-01T22:00:00Z" })];
    expect(bodyClock(east, "2026-12-04T22:00:00Z", opts).bodyOffsetMin).toBe(60 + 120);
  });
});

describe("layover sleep plan", () => {
  it("keeps base time, sleeps in the body's night and naps before a duty in the WOCL", () => {
    const [p] = layoverSleepPlans(montreal, "2026-12-07T22:00:00Z", opts);
    expect(p).toBeDefined();
    expect(p!.airportIcao).toBe("CYUL");
    expect(p!.strategy).toBe("base");
    expect(p!.shiftMin).toBe(-360);
    // body night 23:00 → 07:00 Paris = 22:00Z → 06:00Z, in bed an hour after release (21:30Z)
    expect(p!.sleeps[0]).toEqual({ kind: "sleep", fromUtc: "2026-12-07T22:30:00.000Z", toUtc: "2026-12-08T06:00:00.000Z" });
    // report 23:00Z, wake up two hours before
    expect(p!.wakeByUtc).toBe("2026-12-08T21:00:00.000Z");
    expect(p!.nextDuty.inWocl).toBe(true);
    expect(p!.nap).toEqual({ kind: "nap", fromUtc: "2026-12-08T18:30:00.000Z", toUtc: "2026-12-08T20:00:00.000Z" });
    expect(p!.light).toBeDefined();
    // the saved layover finds its plan by airport and arrival
    expect(layoverPlanFor([p!], "CYUL", "2026-12-07T21:10:00Z")).toBe(p);
    expect(layoverPlanFor([p!], "CYUL", "2026-12-12T21:10:00Z")).toBeUndefined();
    expect(layoverPlanFor([p!], "KJFK", "2026-12-07T21:10:00Z")).toBeUndefined();
  });

  it("drops layovers whose next report is past, and plans reminders only ahead", () => {
    expect(layoverSleepPlans(montreal, "2026-12-09T00:00:00Z", opts)).toEqual([]);
    const plans = layoverSleepPlans(montreal, "2026-12-07T20:00:00Z", opts);
    const r = sleepReminders(plans, "2026-12-07T20:00:00Z");
    expect(r.map((x) => [x.kind, x.atUtc])).toEqual([
      ["sleep", "2026-12-07T22:00:00.000Z"],
      ["nap", "2026-12-08T18:15:00.000Z"],
    ]);
  });
});

describe("recovery and the week", () => {
  it("needs no readjustment after a short layover", () => {
    const r = recovery(montreal, "2026-12-09T12:00:00Z", opts);
    expect(r.days).toBe(0);
    expect(r.backAtBaseUtc).toBe("2026-12-09T07:00:00Z");
  });

  it("counts the days back after a long stay", () => {
    const long = [
      ev("out", { depIcao: "LFPG", arrIcao: "CYUL", startUtc: "2026-12-01T13:00:00Z", endUtc: "2026-12-01T21:00:00Z" }),
      ev("back", { depIcao: "CYUL", arrIcao: "LFPG", startUtc: "2026-12-05T00:00:00Z", endUtc: "2026-12-05T07:00:00Z" }),
    ];
    const r = recovery(long, "2026-12-05T12:00:00Z", opts);
    // 2 days 3 h of adaptation in Montréal: 3 h 15 behind Paris, 1 h a day eastward
    expect(r.direction).toBe("east");
    expect(r.days).toBe(4);
    expect(r.tripShiftMin).toBeLessThan(0);
  });

  it("counts early starts, duties in the WOCL, time zones and the shortest rest", () => {
    const events = [
      ev("e1", { depIcao: "LFPG", arrIcao: "LSGG", startUtc: "2026-12-03T05:00:00Z", endUtc: "2026-12-03T06:00:00Z" }),
      ev("e2", { depIcao: "LSGG", arrIcao: "LFPG", startUtc: "2026-12-03T07:00:00Z", endUtc: "2026-12-03T08:00:00Z" }),
      ...montreal,
    ];
    const w = fatigueWeek(events, "2026-12-09T12:00:00Z", opts);
    // report 04:00Z = 05:00 Paris
    expect(w.earlyStarts).toBe(1);
    expect(w.woclDuties).toBe(1);
    expect(w.zonesCrossedH).toBe(12);
    expect(w.duties).toBe(3);
    expect(w.shortestRestMin).toBe(Math.round((Date.parse("2026-12-08T23:00:00Z") - Date.parse("2026-12-07T21:30:00Z")) / 60_000));
    expect(w.days).toHaveLength(7);
    expect(w.days.flatMap((d) => d.duties).length).toBeGreaterThanOrEqual(3);
  });
});

describe("the pilot's base", () => {
  // a Montréal-based pilot: Montréal → Paris, back two days later
  const paris = [
    ev("out", { depIcao: "CYUL", arrIcao: "LFPG", startUtc: "2026-12-07T23:00:00Z", endUtc: "2026-12-08T06:00:00Z" }),
    ev("back", { depIcao: "LFPG", arrIcao: "CYUL", startUtc: "2026-12-10T12:00:00Z", endUtc: "2026-12-10T20:00:00Z" }),
  ];
  const montrealBase = { ...opts, settings: { ...opts.settings, homeBaseIcao: "CYUL", homeTimezone: "Europe/Paris" } };

  it("takes the base's time zone, whatever the FTL reference zone", () => {
    expect(homeOf(paris, montrealBase)).toEqual({ base: "CYUL", zone: "America/Toronto" });
    // no base in the profile: the airport most duties leave from (here a tie, the first)
    expect(homeOf(paris, { ...opts, settings: { ...opts.settings, homeBaseIcao: undefined } }).base).toBe("CYUL");
  });

  it("starts the body on base time and plans the layover from there", () => {
    const b = bodyClock(paris, "2026-12-08T07:00:00Z", montrealBase);
    expect(b.bodyOffsetMin).toBe(-300);
    expect(b.onHomeTime).toBe(true);
    expect(b.shiftMin).toBe(360);
    const [p] = layoverSleepPlans(paris, "2026-12-08T07:00:00Z", montrealBase);
    expect(p!.airportIcao).toBe("LFPG");
    expect(p!.homeOffsetMin).toBe(-300);
  });

  it("keeps the body on base time when the three weeks start in the middle of a trip", () => {
    // the window opens while the pilot is still in Paris: 24 h there before flying home
    const trip = [ev("back", { depIcao: "LFPG", arrIcao: "CYUL", startUtc: "2026-12-22T00:00:00Z", endUtc: "2026-12-22T08:00:00Z" })];
    const b = bodyClock(trip, "2026-12-22T09:00:00Z", { ...montrealBase, settings: { ...montrealBase.settings } });
    // the trip out is unknown: 48 h in Paris, so one hour towards Paris (not three weeks' worth)
    expect(b.bodyOffsetMin).toBe(-240);
    expect(homeOf(trip, montrealBase).zone).toBe("America/Toronto");
  });
});

