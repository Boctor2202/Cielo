import { describe, expect, it } from "vitest";
import { inTrash, isPurged, purgedFlight, type Flight } from "../src";

describe("trash", () => {
  it("a flight deleted for good leaves the trash and loses its remarks and names", () => {
    const f = { id: "a", deletedAt: "2026-12-20T10:00:00.000Z", remarks: "note", picName: "Cdt X", crew: [{ name: "Y" }] } as unknown as Flight;
    expect(inTrash(f)).toBe(true);
    const p = purgedFlight(f, "2026-12-20T12:00:00.000Z");
    expect(isPurged(p)).toBe(true);
    expect(inTrash(p)).toBe(false);
    expect(p.remarks).toBeUndefined();
    expect(p.crew).toEqual([]);
    expect(p.updatedAt).toBe("2026-12-20T12:00:00.000Z");
  });
});

import { pilotCredentials } from "../src";
describe("pilotCredentials medicals", () => {
  it("shows every valid medical, Class 1 first", () => {
    const docs = [
      { id: "2", kind: "medical", code: "Class 2", validUntil: "2029-10-30" },
      { id: "l", kind: "medical", code: "LAPL medical", validUntil: "2029-10-30" },
      { id: "1", kind: "medical", code: "Class 1", validUntil: "2027-12-04" },
      { id: "x", kind: "medical", code: "Class 1", validUntil: "2025-01-01" },
    ];
    const c = pilotCredentials(docs, "2026-12-20");
    expect(c.medicals.map((m) => m.id)).toEqual(["1", "2", "l"]);
    expect(c.medical?.id).toBe("1");
  });
});
