import { describe, expect, it } from "vitest";
import { detectMapping, deriveFlightTimes, legsToRows, parseCsv, rowsToFlights, withPilotFlying } from "../src";

const pf = (csv: string) => {
  const [h, ...t] = parseCsv(csv);
  return rowsToFlights(t, detectMapping(h!, t), { dateOrder: "ymd" }).map((r) => r.input!.pilotFlying);
};
const line = (day: string, x: string) => `2026-03-${day},LFPB,08:00,EGGW,09:10,F-TEST,C68A,1:10,${x}`;
const HEAD = "Date,From,Out,To,In,Registration,Type,Total";

describe("PF / PM from the landings marked", () => {
  it("a file: one landing, pilot flying; none, pilot monitoring", () => {
    expect(pf([`${HEAD},Day Ldg,Night Ldg,PF`, line("01", "1,0,"), line("02", "0,0,x"), line("03", "0,1,"), line("04", ",,")].join("\n"))).toEqual([true, false, true, false]);
  });
  it("a file that records no landing: its own PF column", () => {
    expect(pf([`${HEAD},PF`, line("01", "x"), line("02", "")].join("\n"))).toEqual([true, false]);
  });
  it("a document read line by line", () => {
    const base = { date: "2026-03-01", dep: "LFPB", arr: "EGGW", totalMin: 70 };
    const role = (legs: object[]) => legsToRows(legs.map((l) => ({ ...base, ...l })), (c) => c, { function: "SIC", pilotFlying: false }).map((r) => r.input!.pilotFlying);
    expect(role([{ landingsDay: 1, pilotFlying: false }, { landingsDay: 0, takeoffsDay: 1, pilotFlying: true }, { landingsNight: 1 }])).toEqual([true, false, true]);
    expect(role([{ pilotFlying: true }, { pilotFlying: false }, {}])).toEqual([true, false, false]);
  });
  it("the flight form: takeoffs and landings follow the switch", () => {
    const logged = { pilotFlying: true, autoLandings: false, takeoffsDay: 1, takeoffsNight: 0, landingsDay: 0, landingsNight: 1 };
    const count = (f: object) => { const d = deriveFlightTimes({ date: "2026-03-01", depIcao: "LFPB", arrIcao: "EGGW", function: "SIC", ifr: true, isFstd: false, ...f } as never, { airports: () => undefined }); return [d.takeoffsDay + d.takeoffsNight, d.landingsDay + d.landingsNight]; };
    const pm = withPilotFlying(logged, false);
    expect(count(pm)).toEqual([0, 0]);
    expect(count(withPilotFlying(pm, true))).toEqual([1, 1]);
    // several landings already entered stay
    expect(withPilotFlying({ ...logged, pilotFlying: false, landingsDay: 5 }, true)).toMatchObject({ autoLandings: false, landingsDay: 5, pilotFlying: true });
  });
});
