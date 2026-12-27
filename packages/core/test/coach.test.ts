import { describe, expect, it } from "vitest";
import { COACH_CHAPTERS, COACH_NEWS, coachNewsFor, newsText, type CoachNews, START_STEPS, coachDone, coachOn, coachStepAt, coachAfter, coachSteps, coachText, nextCoachChapter, type StartStep } from "../src";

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

describe("new features", () => {
  const n = (id: string, since: string, open: CoachNews["open"] = { app: "/a", web: "/w" }): CoachNews => ({ id, since, open, steps: [], name: ["", "", "", ""], text: ["", "", "", ""] });
  const all = [n("a", "2027-01-01T00:00:00Z"), n("b", "2027-01-10T00:00:00Z")];
  const now = Date.parse("2027-01-12T00:00:00Z");
  const p = { platform: "app" as const, seen: [] as string[], accountSince: "2026-06-01T00:00:00Z", now };
  it("shows the latest one not seen, one at a time", () => {
    expect(coachNewsFor(p, all)?.id).toBe("b");
    expect(coachNewsFor({ ...p, seen: ["b"] }, all)?.id).toBe("a");
    expect(coachNewsFor({ ...p, seen: ["b", "a"] }, all)).toBeNull();
  });
  it("is not news for a pilot who signed up after it, nor before it is out, nor two months later", () => {
    expect(coachNewsFor({ ...p, accountSince: "2027-01-05T00:00:00Z" }, all)?.id).toBe("b");
    expect(coachNewsFor({ ...p, accountSince: "2027-01-11T00:00:00Z" }, all)).toBeNull();
    expect(coachNewsFor({ ...p, accountSince: undefined }, all)).toBeNull();
    expect(coachNewsFor({ ...p, now: Date.parse("2027-01-05T00:00:00Z") }, all)?.id).toBe("a");
    expect(coachNewsFor({ ...p, now: Date.parse("2027-04-01T00:00:00Z") }, all)).toBeNull();
  });
  it("is announced only where it exists", () => {
    expect(coachNewsFor({ ...p, platform: "web" }, [n("a", "2027-01-01T00:00:00Z", { app: "/a" })])).toBeNull();
  });
  it("has its own id, its steps and its texts in the four languages", () => {
    expect(new Set(COACH_NEWS.map((x) => x.id)).size).toBe(COACH_NEWS.length);
    for (const x of COACH_NEWS)
      for (const l of ["en", "fr", "de", "es"]) {
        expect(newsText(x, "name", l) && newsText(x, "text", l)).toBeTruthy();
        expect(x.steps.length).toBeGreaterThan(0);
        for (const st of x.steps) expect(coachText(st.text ?? st.target, l), `${x.id} ${st.target} ${l}`).not.toBe("");
      }
  });
});
