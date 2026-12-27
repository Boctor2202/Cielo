import { describe, expect, it } from "vitest";
import { usualFunction } from "../src";

const f = (date: string, fn: "PIC" | "SIC" | "DUAL", o = {}) => ({ date, function: fn, isFstd: false, deletedAt: null, outUtc: undefined, ...o });

describe("the function a new flight starts with", () => {
  it("is the one of the last flight, whatever the order of the list", () => {
    expect(usualFunction([f("2026-12-01", "DUAL"), f("2026-12-20", "SIC"), f("2026-11-01", "PIC")], "PIC")).toBe("SIC");
  });
  it("leaves out simulator sessions and deleted flights", () => {
    expect(usualFunction([f("2026-12-01", "SIC"), f("2026-12-20", "PIC", { isFstd: true }), f("2026-12-21", "PIC", { deletedAt: "2026-12-22" })], "PIC")).toBe("SIC");
  });
  it("compares the time within a day", () => {
    expect(usualFunction([f("2026-12-20", "SIC", { outUtc: "2026-12-20T15:00:00Z" }), f("2026-12-20", "PIC", { outUtc: "2026-12-20T08:00:00Z" })], "DUAL")).toBe("SIC");
  });
  it("is the pilot's setting while the logbook is empty", () => {
    expect(usualFunction([], "DUAL")).toBe("DUAL");
  });
});
