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
