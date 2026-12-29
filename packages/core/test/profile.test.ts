import { describe, expect, it } from "vitest";
import { pilotFirstName } from "../src/profile";

describe("pilotFirstName", () => {
  it("comes from the profile only", () => {
    expect(pilotFirstName({ fullName: "Camille Martin" })).toBe("Camille");
    expect(pilotFirstName({ displayName: "Cam", fullName: "Camille Martin" })).toBe("Cam");
    expect(pilotFirstName({ fullName: "" })).toBeUndefined();
  });
});

import { dayPart } from "../src/profile";
describe("dayPart", () => {
  it("follows the local hour", () => {
    expect(dayPart(new Date(2026, 10, 18, 7, 0))).toBe("morning");
    expect(dayPart(new Date(2026, 10, 18, 14, 0))).toBe("afternoon");
    expect(dayPart(new Date(2026, 10, 18, 20, 0))).toBe("evening");
    expect(dayPart(new Date(2026, 10, 18, 2, 0))).toBe("evening");
  });
});

import { rankStripes } from "../src/profile";
describe("rankStripes", () => {
  it("reads the rank", () => {
    expect(rankStripes("Captain")).toBe(4);
    expect(rankStripes("Commandant de bord")).toBe(4);
    expect(rankStripes("First Officer")).toBe(3);
    expect(rankStripes("Senior First Officer")).toBe(3);
    expect(rankStripes("Officier pilote de ligne")).toBe(3);
    expect(rankStripes("Student Pilot")).toBe(2);
    expect(rankStripes("Élève pilote")).toBe(2);
    expect(rankStripes("Private Pilot")).toBeUndefined();
  });
});

import { ageOn, flagEmoji, pilotCredentials, suggestedCurrentTypes } from "../src";

describe("pilot details", () => {
  it("age, flag", () => {
    expect(ageOn("1990-11-20", "2026-11-19")).toBe(35);
    expect(ageOn("1990-11-19", "2026-11-19")).toBe(36);
    expect(flagEmoji("fr")).toBe("🇫🇷");
  });
  it("credentials and current types", () => {
    const docs = [
      { kind: "licence", code: "CPL(A)", validUntil: null },
      { kind: "licence", code: "ATPL(A)", validUntil: null, number: "X1" },
      { kind: "medical", code: "CLASS1", validUntil: "2026-01-01" },
      { kind: "medical", code: "CLASS1", validUntil: "2027-05-01" },
      { kind: "type_rating", code: "TR C68A", validUntil: "2027-03-01" },
      { kind: "type_rating", code: "TR A320", validUntil: "2020-03-01" },
    ];
    const c = pilotCredentials(docs, "2026-11-19");
    expect(c.licence?.code).toBe("ATPL(A)");
    expect(c.medical?.validUntil).toBe("2027-05-01");
    expect(suggestedCurrentTypes(docs, [{ date: "2026-11-15", aircraftTypeIcao: "c68a" }, { date: "2026-01-01", aircraftTypeIcao: "PC12" }], "2026-11-19")).toEqual(["C68A"]);
  });
});

describe("Christophe's feedback", () => {
  it("shows the English proficiency first, with the others kept", async () => {
    const { pilotCredentials } = await import("../src");
    const docs = [
      { id: "f", kind: "language", code: "LPE French 6", validUntil: null },
      { id: "e", kind: "language", code: "LPE English 5", validUntil: "2031-01-01" },
    ];
    const c = pilotCredentials(docs as never, "2026-12-05");
    expect(c.language?.code).toBe("LPE English 5");
    expect(c.languages).toHaveLength(2);
  });
  it("shows the Citation Latitude as C68A, not as the C680 of its type rating (a Sovereign)", async () => {
    const { suggestedCurrentTypes } = await import("../src");
    const types = suggestedCurrentTypes([{ kind: "type_rating", code: "TR C680", validUntil: "2027-06-30" }] as never, [{ date: "2026-12-01", aircraftTypeIcao: "C68A" }], "2026-12-05");
    expect(types).toEqual(["C68A"]);
    const rated = (code: string) => suggestedCurrentTypes([{ kind: "type_rating", code, validUntil: "2027-06-30" }] as never, [], "2026-12-05");
    expect(rated("TR C680A")).toEqual(["C68A"]);
    expect(rated("TR C680")).toEqual(["C680"]);
  });
});
