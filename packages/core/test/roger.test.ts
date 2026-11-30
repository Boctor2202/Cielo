import { describe, expect, it } from "vitest";
import { ROGER_CLIENT_TOOLS, ROGER_TOOLS, runRogerTool, type Flight, type RogerContext } from "../src";

let n = 0;
const fl = (date: string, type: string, totalMin: number, extra: Partial<Flight> = {}): Flight =>
  ({
    id: `f${n++}`, pilotId: "p", date, depIcao: "LFPO", arrIcao: "LPPT", aircraftTypeIcao: type, registration: "F-HGDX", isFstd: false,
    function: "PIC", takeoffsDay: 1, landingsDay: 1, takeoffsNight: 0, landingsNight: 0, totalMin, picMin: totalMin, nightMin: 0,
    approaches: [], createdAt: "", updatedAt: "", ...extra,
  }) as unknown as Flight;

const ctx = (flights: Flight[]): RogerContext => ({ today: "2026-11-30", locale: "en", framework: "EASA", flights, balances: [] });

describe("Roger tools", () => {
  const flights = [fl("2026-11-28", "A320", 150, { nightMin: 51, flightNumber: "SKY6323" }), fl("2026-10-01", "A320", 120), fl("2025-05-01", "C172", 60, { function: "DUAL", picMin: 0 }), fl("2026-11-20", "A320", 90, { deletedAt: "2026-11-21" })];

  it("totals a period with filters, from the app's own sums, in H:MM", () => {
    const all = JSON.parse(runRogerTool("logbook_totals", { period: "all" }, ctx(flights)));
    expect(all.totals.flights).toBe(3); // the deleted flight is left out
    expect(all.totals.block).toBe("5:30");
    const a320 = JSON.parse(runRogerTool("logbook_totals", { period: "all", aircraftType: "a320", role: "PIC" }, ctx(flights)));
    expect(a320.totals.pic).toBe("4:30");
    const d28 = JSON.parse(runRogerTool("logbook_totals", { period: "last28d" }, ctx(flights)));
    expect(d28.totals.block).toBe("2:30");
    expect(d28.totals.night).toBe("0:51");
  });

  it("finds flights by flight number and reports how many match", () => {
    const r = JSON.parse(runRogerTool("find_flights", { flightNumber: "sky 6323" }, ctx(flights)));
    expect(r.matching).toBe(1);
    expect(r.flights[0]).toMatchObject({ date: "2026-11-28", route: "LFPO-LPPT", block: "2:30", night: "0:51" });
  });

  it("groups by type and answers help topics", () => {
    const g = JSON.parse(runRogerTool("totals_by", { dimension: "aircraftType" }, ctx(flights)));
    expect(g[0]).toEqual({ key: "A320", block: "4:30", flights: 2 });
    expect(JSON.parse(runRogerTool("app_help", { topic: "export" }, ctx([]))).help).toMatch(/PDF/);
  });

  it("says when FTL or the audit are not on the device instead of inventing", () => {
    expect(JSON.parse(runRogerTool("ftl_status", {}, ctx(flights))).available).toBe(false);
    expect(JSON.parse(runRogerTool("audit_summary", {}, ctx(flights))).available).toBe(false);
  });

  it("declares every client tool, plus weather and answer, with strict-ready schemas", () => {
    const names = ROGER_TOOLS.map((t) => t.name);
    for (const t of ROGER_CLIENT_TOOLS) expect(names).toContain(t);
    expect(names).toEqual(expect.arrayContaining(["weather", "answer"]));
    for (const t of ROGER_TOOLS) expect(t.input_schema.additionalProperties).toBe(false);
  });
});

describe("askRoger (the app's side of a turn)", () => {
  it("runs the logbook tools Roger asks for on the device, posts the results back, and returns the answer", async () => {
    const { askRoger, emptyRogerSession } = await import("../src");
    const bodies: Record<string, unknown>[] = [];
    const post = async (body: Record<string, unknown>) => {
      bodies.push(body);
      if (body.question) return { history: [{ role: "user" as const, content: "q" }, { role: "assistant" as const, content: [{ type: "tool_use", id: "t1", name: "logbook_totals", input: { period: "all" } }] }], sig: "s1", toolCalls: [{ id: "t1", name: "logbook_totals", input: { period: "all" } }] };
      return { history: [], sig: "s2", answer: { category: "logbook" as const, text: "2:30 block." }, usage: { used: 1, limit: 50 } };
    };
    const { reply, session } = await askRoger("How many hours?", emptyRogerSession(), ctx([fl("2026-11-28", "A320", 150)]), post);
    expect(reply.answer?.text).toBe("2:30 block.");
    expect(bodies).toHaveLength(2);
    expect(bodies[1]!.sig).toBe("s1");
    const results = bodies[1]!.toolResults as { id: string; content: string }[];
    expect(results[0]!.id).toBe("t1");
    expect(JSON.parse(results[0]!.content).totals.block).toBe("2:30");
    expect(session.sig).toBe("s2");
  });
});
