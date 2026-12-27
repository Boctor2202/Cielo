import { describe, expect, it } from "vitest";
import { COACH_CHAPTERS, START_STEPS, coachDone, coachOn, coachStepAt, coachAfter, coachSteps, coachText, nextCoachChapter, type StartStep } from "../src";

const steps = (...done: StartStep[]) => START_STEPS.map((id) => ({ id, done: done.includes(id) }));
const on = (...t: string[]) => (x: string) => t.includes(x);

describe("tutorial mode", () => {
  it("has a text in the four languages for every step", () => {
    for (const c of COACH_CHAPTERS)
      for (const p of ["app", "web"] as const)
        for (const s of coachSteps(c, p)) for (const l of ["en", "fr", "de", "es"]) expect(coachText(s.text ?? s.target, l), `${s.target} ${l}`).not.toBe("");
  });
  it("covers every step of Getting started", () => {
    for (const id of START_STEPS) expect(COACH_CHAPTERS).toContain(id);
  });
  it("starts by itself on an empty logbook only, and obeys the pilot's choice", () => {
    expect(coachOn(null, { steps: steps(), flights: 0 })).toBe(true);
    expect(coachOn(null, { steps: steps("profile"), flights: 0 })).toBe(false);
    expect(coachOn(null, { steps: steps(), flights: 3 })).toBe(false);
    expect(coachOn(false, { steps: steps(), flights: 0 })).toBe(false);
    expect(coachOn(true, { steps: steps("profile", "import"), flights: 900 })).toBe(true);
  });
  it("goes to the first chapter neither done nor skipped", () => {
    expect(nextCoachChapter({ steps: steps(), manualFlight: false, skipped: [] })).toBe("profile");
    expect(nextCoachChapter({ steps: steps("profile", "licences"), manualFlight: false, skipped: ["import"] })).toBe("roster");
    expect(nextCoachChapter({ steps: steps(...START_STEPS), manualFlight: true, skipped: [] })).toBeNull();
  });
  it("never vanishes after a skipped chapter: the tour comes last, then the end", () => {
    const all = { steps: steps(...START_STEPS), manualFlight: false, skipped: ["flight" as const] };
    expect(coachAfter("flight", all)).toBe("tour");
    expect(coachAfter("tour", all)).toBeNull();
  });
  it("leaves Roger out for an account without it", () => {
    expect(coachDone("roger", { steps: steps().filter((s) => s.id !== "roger"), manualFlight: false })).toBe(true);
  });
  it("shows the current step, the nearest ahead, else the last one behind", () => {
    const s = coachSteps("licences", "app");
    expect(coachStepAt(s, 1, on("docs.add"))).toBe(1);
    expect(coachStepAt(s, 1, on("doc.kind", "doc.dates", "doc.save"))).toBe(2);
    // the form closed without saving: back to the add button
    expect(coachStepAt(s, 4, on("docs.add"))).toBe(1);
    expect(coachStepAt(s, 9, on("doc.save"))).toBe(4);
    expect(coachStepAt(s, 2, on())).toBeNull();
  });
});
