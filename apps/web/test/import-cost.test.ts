import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown> & { pilot_id: string; part: string; created_at: string; result?: unknown };
const table = new Map<string, Row>();
const broken = { on: false };
vi.mock("@/lib/server/admin", () => {
  const query = (kind: string, values?: Record<string, unknown>) => {
    const where: [string, unknown][] = [];
    const hits = () => [...table.entries()].filter(([, r]) => where.every(([k, v]) => (r[k] ?? null) === v));
    const run = async () => {
      if (broken.on) return { data: null, error: { code: "42P01" } };
      if (kind === "insert") {
        const r = values as Row;
        if (table.has(r.pilot_id + r.part)) return { data: null, error: { code: "23505" } };
        table.set(r.pilot_id + r.part, { ...r });
      }
      if (kind === "update") for (const [, r] of hits()) Object.assign(r, values);
      if (kind === "delete") for (const [k] of hits()) table.delete(k);
      return { data: null, error: null };
    };
    const api: Record<string, unknown> = {
      eq: (k: string, v: unknown) => (where.push([k, v]), api),
      is: (k: string, v: unknown) => (where.push([k, v]), api),
      match: (o: Record<string, unknown>) => (where.push(...Object.entries(o)), api),
      maybeSingle: async () => ({ data: hits()[0]?.[1] ?? null, error: null }),
      then: (ok: (v: unknown) => void, no: (e: unknown) => void) => run().then(ok, no),
    };
    return api;
  };
  return { adminDb: () => ({ from: () => ({ insert: (v: Row) => query("insert", v), update: (v: Row) => query("update", v), delete: () => query("delete"), select: () => query("select") }) }) };
});
const { readOnce } = await import("../src/lib/server/importCache");
const { readRows, RowsError } = await import("../src/lib/server/importRows");

/** A one-page PDF, its width telling one document from another. */
const pdf = async (w: number) => new TextEncoder().encode(`%PDF-1.4
1 0 obj
<</Type/Catalog/Pages 2 0 R>>
endobj
2 0 obj
<</Type/Pages/Kids[3 0 R]/Count 1>>
endobj
3 0 obj
<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} 300]/Resources<<>>>>
endobj
trailer
<</Root 1 0 R>>
`);
const reading = (n = 1) => ({ source: "x", timeBasis: "UTC", legs: Array.from({ length: n }, () => ({ date: "2026-01-01", dep: "LFPG", arr: "LEMD" })), usage: { format: "rows" as const, input: 1, output: 2, thinking: 0 } });

describe("a part of a PDF is paid once", () => {
  beforeEach(() => { table.clear(); broken.on = false; });
  it("gives the first reading to the same pages, for the same pilot only", async () => {
    const read = vi.fn(async () => reading());
    await readOnce("p1", await pdf(400), read);
    expect((await readOnce("p1", await pdf(400), read)).legs).toHaveLength(1);
    expect(read).toHaveBeenCalledTimes(1);
    await readOnce("p2", await pdf(400), read);
    await readOnce("p1", await pdf(401), read);
    expect(read).toHaveBeenCalledTimes(3);
  });
  it("waits for a reading under way instead of starting a second one", async () => {
    const read = vi.fn(async () => { await new Promise((r) => setTimeout(r, 300)); return reading(2); });
    const a = readOnce("p1", await pdf(400), read);
    await new Promise((r) => setTimeout(r, 50));
    const b = readOnce("p1", await pdf(400), read);
    expect((await a).legs).toHaveLength(2);
    expect((await b).legs).toHaveLength(2);
    expect(read).toHaveBeenCalledTimes(1);
  });
  it("starts again after a failure, an empty answer or a reading cut short", async () => {
    await expect(readOnce("p1", await pdf(400), async () => { throw new Error("down"); })).rejects.toThrow("down");
    await readOnce("p1", await pdf(400), async () => reading(0));
    expect(table.size).toBe(0);
    await readOnce("p1", await pdf(400), async () => reading());
    for (const r of table.values()) Object.assign(r, { result: null, created_at: new Date(Date.now() - 400_000).toISOString() });
    const read = vi.fn(async () => reading(3));
    expect((await readOnce("p1", await pdf(400), read)).legs).toHaveLength(3);
  });
  it("reads without the table", async () => {
    broken.on = true;
    expect((await readOnce("p1", await pdf(400), async () => reading())).legs).toHaveLength(1);
  });
});

describe("the short form of a reading", () => {
  const cols = ["date", "dep", "arr", "out", "in", "totalMin", "pilotFlying", "function"];
  it("gives the fields of each flight, absent ones left out", () => {
    expect(readRows(cols, ["2026-05-12|LFPG|LEMD|6:10|08:15|125|PF|SIC", "2026-05-13|LEMD||||60||"])).toEqual([
      { date: "2026-05-12", dep: "LFPG", arr: "LEMD", out: "06:10", in: "08:15", totalMin: 125, pilotFlying: "PF", function: "SIC" },
      { date: "2026-05-13", dep: "LEMD", totalMin: 60 },
    ]);
    expect(readRows([], [])).toEqual([]);
  });
  it("refuses a line that does not fit rather than shifting its cells", () => {
    for (const bad of ["2026-05-12|LFPG|LEMD|06:10|08:15|125|PF", "2026-05-12|LFPG|LEMD|06:10|08:15|2:05|PF|SIC", "2026-05-12|LFPG|LEMD|25:10|08:15|125|PF|SIC", "12/05/2026|LFPG|LEMD|06:10|08:15|125|PF|SIC", "2026-05-12|LFPG|LEMD|06:10|08:15|125|SIC|PF"]) expect(() => readRows(cols, [bad]), bad).toThrow(RowsError);
    expect(() => readRows(["dep", "date"], ["LFPG|2026-05-12"])).toThrow(RowsError);
  });
});
