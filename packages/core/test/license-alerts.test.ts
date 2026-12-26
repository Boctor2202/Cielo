import { describe, expect, it } from "vitest";
import * as core from "../src/licenses";
import * as edge from "../../../supabase/functions/_shared/licenses";

const doc = (kind: string, code: string, validUntil: string, alertDays: number[] | null = [90, 30, 7]) => ({ id: "x", kind: kind as "medical", code, validUntil, alertDays });

it("reads the medical class of French titles", () => {
  expect(["Classe 1", "Class 2", "Classe 2", "CLASS II", "LAPL medical", ""].map(core.medicalClassOf)).toEqual(["Class 1", "Class 2", "Class 2", "Class 2", "LAPL medical", "Class 1"]);
  expect(core.previousMedicalExpiry("Class 2", "2027-05-16", [doc("medical", "Classe 2", "2027-06-30")])).toBe("2027-06-30");
});

describe("revalidation without shortening the validity", () => {
  it("opens 45 days before a medical and 3 months before a rating", () => {
    expect(core.revalidationOpensOn(doc("medical", "Class 1", "2027-06-30"))).toBe("2027-05-16");
    expect(core.revalidationOpensOn(doc("type_rating", "A320", "2027-06-30"))).toBe("2027-03-30");
    expect(core.revalidationOpensOn(doc("class_rating", "MEP(land)", "2027-05-31"))).toBe("2027-02-28");
    expect(core.revalidationOpensOn(doc("skill_rating", "IR(A) ME", "2027-06-30"))).toBe("2027-03-30");
    for (const [k, c] of [["skill_rating", "FI(A)"], ["language", "LPE English 5"], ["insurance", "Loss of licence"], ["other", "Passport"], ["rating", "FI(A)"]] as const)
      expect(core.revalidationOpensOn(doc(k, c, "2027-06-30"))).toBeNull();
  });
  it("applies to Part-FCL pilots only", () => {
    const d = doc("medical", "Class 1", "2027-06-30");
    expect(core.revalidationOpensOn(d, { regulatoryFramework: "FAA" })).toBeNull();
    expect(core.revalidationOpensOn(d, { regulatoryFramework: "EASA", authority: "TCCA" })).toBeNull();
    expect(core.revalidationOpensOn(d, { regulatoryFramework: "EASA", authority: "UKCAA" })).toBe("2027-05-16");
    expect(core.revalidationOpensOn({ ...d, authority: "FAA" })).toBeNull();
  });
  it("agrees with the validity computed after the examination", () => {
    const until = "2027-06-30", opens = core.revalidationOpensOn(doc("medical", "Class 1", until))!;
    expect(core.medicalValidUntil("Class 1", opens, "u40", false, until)).toBe("2028-06-30");
    expect(core.medicalValidUntil("Class 1", "2027-05-15", "u40", false, until)! < "2028-06-30").toBe(true);
  });
  it("sends one message that day, and one rather than two around it", () => {
    expect(core.documentAlerts(doc("medical", "Class 1", "2027-06-30"))).toEqual([
      { daysLeft: 90, opensOn: "2027-05-16" }, { daysLeft: 45, opens: true }, { daysLeft: 30 }, { daysLeft: 7 }, { daysLeft: 0 },
    ]);
    expect(core.documentAlerts(doc("type_rating", "A320", "2027-06-30")).map((a) => a.daysLeft)).toEqual([92, 30, 7, 0]);
    expect(core.documentAlerts(doc("insurance", "LOL", "2027-06-30")).map((a) => a.daysLeft)).toEqual([90, 30, 7, 0]);
    expect(core.alertsDueToday([doc("medical", "Class 1", "2027-06-30")], "2027-05-16")[0]).toMatchObject({ daysLeft: 45, opens: true });
    expect(core.alertsDueToday([doc("medical", "Class 1", "2027-06-30")], "2027-05-17")).toEqual([]);
  });
  it("tells whether the window is open", () => {
    const d = doc("medical", "Class 1", "2027-06-30");
    expect(core.revalidationWindow(d, "2027-05-15")).toEqual({ opensOn: "2027-05-16", open: false });
    expect(core.revalidationWindow(d, "2027-06-30")).toEqual({ opensOn: "2027-05-16", open: true });
    expect(core.revalidationWindow(d, "2027-07-01")).toBeNull();
  });
  it("is the same in the e-mail function", () => {
    for (const d of [doc("medical", "Class 1", "2027-06-30"), doc("type_rating", "A320", "2027-05-31", null), doc("rating", "SEP(land)", "2028-02-29", [60]), doc("skill_rating", "IR(A)", "2027-01-15"), doc("language", "LPE", "2027-06-30")])
      for (const p of [null, { regulatoryFramework: "FAA" }, { regulatoryFramework: "EASA", authority: "UKCAA" }])
        expect(edge.documentAlerts(d, p)).toEqual(core.documentAlerts(d, p));
  });
});
