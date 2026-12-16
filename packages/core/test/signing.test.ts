import { describe, expect, it } from "vitest";
import { autoSignDue, signedLabel, unsignedByHand, selfSignedIds, type Flight } from "../src";

const f = (id: string, date: string, extra: Partial<Flight> = {}) => ({ id, date, ...extra }) as Flight;

describe("signing", () => {
  it("labels a signature, or says the flight changed", () => {
    const s = { signerName: "Julie Martin", signerRole: "captain" as const, signedAt: "2026-11-18T10:00:00.000Z", imageDataUrl: "", valid: true };
    expect(signedLabel(s)).toBe("Signed Julie Martin (CPT) 18/11/26");
    expect(signedLabel({ ...s, valid: false })).toContain("invalid");
  });
  it("signs own flights from the chosen day, the day after, once", () => {
    const flights = [f("a", "2026-11-01"), f("b", "2026-11-10"), f("c", "2026-11-21"), f("d", "2026-11-12", { signatureId: "s" }), f("e", "2026-11-13", { deletedAt: "x" })];
    const pilot = { autoSignFrom: "2026-11-05", signatureDataUrl: "data:image/png;base64,x" };
    expect(autoSignDue(flights, pilot, "2026-11-21").map((x) => x.id)).toEqual(["b"]);
    expect(autoSignDue(flights, { ...pilot, autoSignFrom: null }, "2026-11-21")).toEqual([]);
    expect(autoSignDue(flights, { ...pilot, signatureDataUrl: undefined }, "2026-11-21")).toEqual([]);
  });
  it("leaves a flight whose signature was removed alone until it is changed", () => {
    const pilot = { autoSignFrom: "2026-11-01", signatureDataUrl: "data:image/png;base64,x" };
    const removed = "2026-11-20T10:00:00.000Z";
    const flights = [f("a", "2026-11-10", { updatedAt: "2026-11-20T10:00:00.400Z" }), f("b", "2026-11-11", { updatedAt: "2026-11-20T12:00:00.000Z" }), f("c", "2026-11-12", { updatedAt: "2026-11-20T10:00:00.000Z" })];
    const sigs = [{ flightId: "a", deletedAt: removed }, { flightId: "b", deletedAt: removed }, { flightId: "c", deletedAt: null }];
    const skip = unsignedByHand(flights, sigs);
    expect([...skip]).toEqual(["a"]);
    expect(autoSignDue(flights, pilot, "2026-11-21", skip).map((x) => x.id)).toEqual(["b", "c"]);
  });
  it("tells the flights signed only with the pilot's own saved signature", () => {
    const flights = [f("a", "2026-11-10", { signatureId: "s1" }), f("b", "2026-11-11", { signatureId: "s2" }), f("c", "2026-11-12", { signatureId: "s3" }), f("d", "2026-11-13")];
    const sigs = [{ id: "s1", imageDataUrl: "mine", deletedAt: null }, { id: "s2", imageDataUrl: "captain", deletedAt: null }, { id: "s3", imageDataUrl: "mine", deletedAt: "x" }];
    expect([...selfSignedIds(flights, sigs, { signatureDataUrl: "mine" })]).toEqual(["a"]);
    expect(selfSignedIds(flights, sigs, { signatureDataUrl: undefined }).size).toBe(0);
  });
});
