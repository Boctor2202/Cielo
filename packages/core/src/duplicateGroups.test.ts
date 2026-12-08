import { describe, expect, it } from "vitest";
import { auditLogbook } from "./audit";
import { findDuplicateGroups } from "./duplicates";
import type { Flight } from "./types";

const f = (over: Partial<Flight>): Flight => ({
  id: "a", createdAt: "2026-12-02T19:51:00.000Z", updatedAt: "", pilotId: "p", date: "2009-03-01", source: "import", depIcao: "LFPN", arrIcao: "LFPN", registration: "F-HAMP",
  totalMin: 60, airMin: 60, singlePilotSeMin: 60, singlePilotMeMin: 0, multiPilotMin: 0, function: "PIC", picMin: 60, picusMin: 0, copilotMin: 0,
  dualMin: 0, instructorMin: 0, examinerMin: 0, nightMin: 0, ifrMin: 0, actualImcMin: 0, xcMin: 0, nightCalc: "auto", takeoffsDay: 3, takeoffsNight: 0,
  landingsDay: 3, landingsNight: 0, pilotFlying: true, approaches: [], isFstd: false, fstdMin: 0, crew: [], locked: false, ...over,
}) as Flight;
const opts = { today: "2026-12-08", airports: () => undefined };

describe("entries written twice", () => {
  it("groups identical entries and keeps the signed one", () => {
    const g = findDuplicateGroups([f({ id: "a" }), f({ id: "b", signatureId: "s" }), f({ id: "c" })]);
    expect(g).toHaveLength(1);
    expect(g[0]!.keep.id).toBe("b");
    expect(g[0]!.extra.map((x) => x.id).sort()).toEqual(["a", "c"]);
  });
  it("leaves two different circuits sessions of the same day", () => {
    expect(findDuplicateGroups([f({ id: "a" }), f({ id: "b", totalMin: 45 }), f({ id: "c", landingsDay: 5 })])).toEqual([]);
  });
  it("never offers a signed copy for removal", () => {
    expect(findDuplicateGroups([f({ id: "a", signatureId: "s" }), f({ id: "b", locked: true })])).toEqual([]);
  });
  it("ignores deleted rows", () => {
    expect(findDuplicateGroups([f({ id: "a" }), f({ id: "b", deletedAt: "2026-12-01T00:00:00.000Z" })])).toEqual([]);
  });
  it("audit: same-day sessions without times are not duplicates, identical copies are", () => {
    const dup = (fs: Flight[]) => auditLogbook(fs, opts).filter((i) => i.code === "duplicate").length;
    expect(dup([f({ id: "a" }), f({ id: "b", totalMin: 45, airMin: 45, singlePilotSeMin: 45, picMin: 45 })])).toBe(0);
    expect(dup([f({ id: "a" }), f({ id: "b" })])).toBe(1);
  });
});
