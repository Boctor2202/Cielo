import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AircraftType, Flight, Pilot, TableName } from "@cielo/core";
import { createSupabaseSync, lastPullKey, lastPushKey, unsyncedCount } from "../src/index";
import { markPilotFields } from "@cielo/core";
import { FakeSupabase, MemoryStore } from "./fakes";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function flight(id: string, updatedAt: string, extra: Partial<Flight> = {}): Flight {
  return {
    id, createdAt: updatedAt, updatedAt, deletedAt: null, pilotId: ME, date: "2026-11-10", source: "manual",
    depIcao: "LFPG", arrIcao: "LFML", totalMin: 80, airMin: 70, singlePilotSeMin: 0, singlePilotMeMin: 0, multiPilotMin: 80,
    function: "SIC", picMin: 0, picusMin: 0, copilotMin: 80, dualMin: 0, instructorMin: 0, examinerMin: 0,
    nightMin: 0, ifrMin: 80, actualImcMin: 0, xcMin: 80, nightCalc: "auto", takeoffsDay: 1, takeoffsNight: 0,
    landingsDay: 1, landingsNight: 0, pilotFlying: true, approaches: [{ type: "ILS", runway: "31R", count: 1 }],
    isFstd: false, fstdMin: 0, crew: [{ name: "J. Dupont", role: "CDB" }], locked: false, ...extra,
  };
}

function setup(tables: TableName[] = ["flights"]) {
  const store = new MemoryStore();
  const fake = new FakeSupabase(ME);
  const sync = createSupabaseSync({ supabase: fake as unknown as SupabaseClient, store, pilotId: ME, tables, pullPageSize: 2, pushBatchSize: 2 });
  return { store, fake, sync };
}

describe("push", () => {
  it("upserts local changes as snake_case rows and advances lastPush", async () => {
    const { store, fake, sync } = setup();
    await store.bulkPut("flights", [flight("f1", "2026-11-10T08:00:00.000Z"), flight("f2", "2026-11-10T09:00:00.000Z", { picName: undefined }), flight("f3", "2026-11-10T10:00:00.000Z")]);

    const res = await sync.syncNow();
    expect(res.ok).toBe(true);
    expect(res.pushed.flights).toBe(3);
    const row = fake.table("flights").get("f2")!;
    expect(row.pilot_id).toBe(ME);
    expect(row.dep_icao).toBe("LFPG");
    expect(row.copilot_min).toBe(80);
    expect(row.approaches).toEqual([{ type: "ILS", runway: "31R", count: 1 }]);
    expect(row.pic_name).toBeNull(); // undefined -> null
    expect(store.meta.get(lastPushKey("flights"))).toBe("2026-11-10T10:00:00.000Z");
    expect(fake.requests.filter((r) => r.op === "upsert")).toHaveLength(2); // batches of 2

    // nothing new: no upsert at all
    fake.requests = [];
    const again = await sync.syncNow();
    expect(again.pushed.flights).toBe(0);
    expect(fake.requests.some((r) => r.op === "upsert")).toBe(false);
  });

  it("skips public aircraft types and rows of other pilots", async () => {
    const { store, fake, sync } = setup(["aircraft_types"]);
    const base = { createdAt: "2026-11-10T08:00:00.000Z", updatedAt: "2026-11-10T08:00:00.000Z", icao: "C172", manufacturer: "Cessna", model: "172", category: "airplane", engineType: "piston", engineCount: 1, multiPilot: false } as const;
    await store.bulkPut("aircraft_types", [
      { ...base, id: "ref-C172", ownerPilotId: null } as AircraftType,
      { ...base, id: "t-mine", ownerPilotId: ME } as AircraftType,
      { ...base, id: "t-other", ownerPilotId: OTHER } as AircraftType,
    ]);
    const res = await sync.syncNow();
    expect(res.errors).toEqual([]);
    expect(res.pushed.aircraft_types).toBe(1);
    expect([...fake.table("aircraft_types").keys()]).toEqual(["t-mine"]);
  });

  it("only pushes the pilot's own profile row", async () => {
    const { store, fake, sync } = setup(["pilots"]);
    const p = (id: string) => ({ id, createdAt: "2026-11-10T08:00:00.000Z", updatedAt: "2026-11-10T08:00:00.000Z", email: "a@b.c", fullName: "A", locale: "fr", regulatoryFramework: "EASA", defaultFunction: "PIC", defaultIfr: "ask", defaultPilotFlying: "always", timeDisplay: "hhmm", subscriptionTier: "free", subscriptionSource: null }) as Pilot;
    await store.bulkPut("pilots", [p(ME), p(OTHER)]);
    const res = await sync.syncNow();
    expect(res.ok).toBe(true);
    expect([...fake.table("pilots").keys()]).toEqual([ME]);
  });
});

describe("pull", () => {
  it("pulls server rows page by page, maps them to camelCase and normalizes timestamps", async () => {
    const { store, fake, sync } = setup();
    for (let i = 1; i <= 5; i++) {
      fake.seed("flights", { id: `s${i}`, pilot_id: ME, date: "2026-11-01", dep_icao: "LFBO", arr_icao: "LFPO", updated_at: `2026-11-0${i}T12:00:00.000Z`, created_at: "2026-11-01T00:00:00.000Z", deleted_at: null, out_utc: "2026-11-01T06:00:00.000Z", total_min: 75 }, "123");
    }
    fake.seed("flights", { id: "x", pilot_id: OTHER, updated_at: "2026-11-09T00:00:00.000Z" }); // hidden by RLS

    const res = await sync.syncNow();
    expect(res.errors).toEqual([]);
    expect(res.pulled.flights).toBe(5);
    const local = (await store.get("flights", "s3"))!;
    expect(local.depIcao).toBe("LFBO");
    expect(local.totalMin).toBe(75);
    expect(local.updatedAt).toBe("2026-11-03T12:00:00.000Z");
    expect(local.outUtc).toBe("2026-11-01T06:00:00.000Z");
    expect("deletedAt" in local).toBe(false); // nulls are dropped by rowFromDb
    expect(await store.get("flights", "x")).toBeUndefined();
    // watermark keeps the raw server value (microsecond precision)
    expect(store.meta.get(lastPullKey("flights"))).toBe("2026-11-05T12:00:00.000123+00:00");

    // second run: only the watermark row is re-read, and it is not newer -> nothing written
    const again = await sync.syncNow();
    expect(again.pulled.flights).toBe(0);
  });

  it("does not loop or skip when many rows share the same updated_at", async () => {
    const { store, fake, sync } = setup();
    for (let i = 0; i < 7; i++) fake.seed("flights", { id: `same-${i}`, pilot_id: ME, updated_at: "2026-11-10T00:00:00.000Z" }, "456");
    const res = await sync.syncNow();
    expect(res.errors).toEqual([]);
    expect(res.pulled.flights).toBe(7);
    expect(await store.all("flights")).toHaveLength(7);
  });

  it("last write wins: keeps the newer local copy, takes the newer server copy", async () => {
    const { store, fake, sync } = setup();
    // local newer than server for f1, older for f2
    await store.bulkPut("flights", [flight("f1", "2026-11-10T10:00:00.000Z", { remarks: "local" }), flight("f2", "2026-11-10T08:00:00.000Z", { remarks: "local" })]);
    await store.setMeta(lastPushKey("flights"), "2026-11-10T12:00:00.000Z"); // pretend already pushed
    fake.seed("flights", { id: "f1", pilot_id: ME, remarks: "server", updated_at: "2026-11-10T09:00:00.000Z" });
    fake.seed("flights", { id: "f2", pilot_id: ME, remarks: "server", updated_at: "2026-11-10T09:00:00.000Z" });

    await sync.syncNow();
    expect((await store.get("flights", "f1"))!.remarks).toBe("local");
    expect((await store.get("flights", "f2"))!.remarks).toBe("server");
  });

  it("does not let a stale push overwrite a newer server row", async () => {
    const { store, fake, sync } = setup();
    fake.seed("flights", { id: "f1", pilot_id: ME, remarks: "server", updated_at: "2026-11-10T11:00:00.000Z" });
    await store.bulkPut("flights", [flight("f1", "2026-11-10T10:00:00.000Z", { remarks: "local" })]);
    await sync.syncNow();
    expect(fake.table("flights").get("f1")!.remarks).toBe("server");
    expect((await store.get("flights", "f1"))!.remarks).toBe("server");
  });

  it("pulls public reference aircraft types", async () => {
    const { store, fake, sync } = setup(["aircraft_types"]);
    fake.seed("aircraft_types", { id: "ref-A320", icao: "A320", owner_pilot_id: null, multi_pilot: true, updated_at: "2026-11-01T00:00:00.000Z" });
    fake.seed("aircraft_types", { id: "t-other", icao: "XX", owner_pilot_id: OTHER, updated_at: "2026-11-01T00:00:00.000Z" });
    await sync.syncNow();
    expect((await store.get("aircraft_types", "ref-A320"))!.multiPilot).toBe(true);
    expect(await store.get("aircraft_types", "t-other")).toBeUndefined();
  });
});

describe("failures", () => {
  it("never throws when offline and keeps watermarks so the next run catches up", async () => {
    for (const throwWhenOffline of [false, true]) {
      const { store, fake, sync } = setup(["flights", "licenses"]);
      await store.bulkPut("flights", [flight("f1", "2026-11-10T08:00:00.000Z")]);
      fake.offline = true;
      fake.throwWhenOffline = throwWhenOffline;

      const res = await sync.syncNow();
      expect(res.ok).toBe(false);
      expect(res.errors.map((e) => `${e.table}:${e.phase}`)).toEqual(["flights:push", "flights:pull", "licenses:pull"]); // nothing to push for licenses
      expect(res.errors[0]!.message).toMatch(/Failed to fetch/);
      expect(store.meta.get(lastPushKey("flights"))).toBeUndefined();

      fake.offline = false;
      const back = await sync.syncNow();
      expect(back.ok).toBe(true);
      expect(back.pushed.flights).toBe(1);
      expect(fake.table("flights").has("f1")).toBe(true);
    }
  });

  it("an error on one table does not stop the others, and partial pushes advance the watermark", async () => {
    const { store, fake, sync } = setup(["flights", "licenses"]);
    await store.bulkPut("flights", [flight("f1", "2026-11-10T08:00:00.000Z")]);
    await store.bulkPut("licenses", [{ id: "l1", createdAt: "2026-11-10T08:00:00.000Z", updatedAt: "2026-11-10T08:00:00.000Z", pilotId: ME, kind: "medical", code: "Class 1", alertDays: [90, 30] }]);
    fake.failUpsertFor.add("flights");
    const res = await sync.syncNow();
    expect(res.errors).toEqual([{ table: "flights", phase: "push", message: "boom flights (row f1)" }]);
    expect(res.pushed.licenses).toBe(1);
    expect(fake.table("licenses").get("l1")!.alert_days).toEqual([90, 30]);
  });
});

describe("large imports", () => {
  it("a batch the server cannot take is sent row by row, and the run succeeds when every row went through", async () => {
    const { store, fake, sync } = setup(["flights"]);
    await store.bulkPut("flights", Array.from({ length: 250 }, (_, i) => flight(`f${i}`, new Date(Date.UTC(2026, 10, 10, 8, 0, i)).toISOString())));
    fake.failBatchFor.add("flights");
    const res = await sync.syncNow();
    expect(res.errors).toEqual([]);
    expect(res.ok).toBe(true);
    expect(fake.table("flights").size).toBe(250);
    // nothing left to send on the next run
    fake.failBatchFor.clear();
    const again = await sync.syncNow();
    expect(again.pushed.flights).toBe(0);
  });
});

describe("scheduling", () => {
  it("coalesces concurrent syncNow calls and runs on an interval", async () => {
    vi.useFakeTimers();
    try {
      const { fake, sync } = setup();
      const [a, b] = [sync.syncNow(), sync.syncNow()];
      expect(a).toBe(b);
      await a;
      const selectsAfterFirst = fake.requests.filter((r) => r.op === "select").length;

      sync.start(1000);
      await vi.advanceTimersByTimeAsync(2500); // immediate run + 2 ticks
      sync.stop();
      const selects = fake.requests.filter((r) => r.op === "select").length - selectsAfterFirst;
      expect(selects).toBe(3);
      await vi.advanceTimersByTimeAsync(5000);
      expect(fake.requests.filter((r) => r.op === "select").length - selectsAfterFirst).toBe(3);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("server-owned fields", () => {
  it("brings the subscription back from the server even when the local profile is newer", async () => {
    const { store, fake, sync } = setup(["pilots"]);
    const local = { id: ME, createdAt: "2026-11-10T08:00:00.000Z", updatedAt: "2026-11-16T09:59:04.940Z", email: "a@b.c", fullName: "A", locale: "fr", regulatoryFramework: "EASA", defaultFunction: "PIC", defaultIfr: "ask", defaultPilotFlying: "always", timeDisplay: "hhmm", subscriptionTier: "free", subscriptionSource: null } as Pilot;
    await store.bulkPut("pilots", [local]);
    // the database granted Max; the client copy is newer and says free (the DB trigger refuses client tier changes)
    fake.seed("pilots", { id: ME, created_at: "2026-11-10T08:00:00.000Z", updated_at: "2026-11-15T10:00:00.000Z", subscription_tier: "premium", subscription_source: null, subscription_expires_at: null });
    const res = await sync.syncNow();
    expect(res.errors).toEqual([]);
    const after = (await store.get("pilots", ME)) as Pilot;
    expect(after.subscriptionTier).toBe("premium");
    // local edit time untouched: no endless push loop
    expect(after.updatedAt).toBe("2026-11-16T09:59:04.940Z");
  });
});

describe("profile from several devices", () => {
  it("does not let a device with an old copy wipe a name saved elsewhere", async () => {
    const fake = new FakeSupabase(ME);
    const mk = () => {
      const store = new MemoryStore();
      return { store, sync: createSupabaseSync({ supabase: fake as unknown as SupabaseClient, store, pilotId: ME, tables: ["pilots"] }) };
    };
    const base = { id: ME, email: "p@x.io", fullName: "", locale: "fr", regulatoryFramework: "EASA", defaultFunction: "PIC", defaultIfr: "ask", defaultPilotFlying: "always", timeDisplay: "hhmm", subscriptionTier: "free", subscriptionSource: null, createdAt: "2026-11-01T00:00:00.000Z", updatedAt: "2026-11-01T00:00:00.000Z" } as unknown as Pilot;
    const web = mk();
    const phone = mk();
    // both start from the same profile
    await web.store.bulkPut("pilots", [base]);
    await phone.store.bulkPut("pilots", [base]);
    await web.sync.syncNow();
    await phone.sync.syncNow();

    // the name is saved on the web
    await web.store.bulkPut("pilots", [{ ...base, fullName: "Cyrille Boctor", updatedAt: "2026-11-18T10:00:00.000Z" }]);
    await markPilotFields(web.store, ["fullName"]);
    await web.sync.syncNow();

    // the phone, still without the name, changes the rank
    await phone.store.bulkPut("pilots", [{ ...base, rank: "First Officer", updatedAt: "2026-11-18T10:05:00.000Z" }]);
    await markPilotFields(phone.store, ["rank"]);
    await phone.sync.syncNow();

    const row = fake.table("pilots").get(ME)!;
    expect(row.full_name).toBe("Cyrille Boctor");
    expect(row.rank).toBe("First Officer");
    // and the phone gets the name back
    expect((await phone.store.get("pilots", ME))?.fullName).toBe("Cyrille Boctor");
  });
});

describe("profile on a new device", () => {
  it("keeps the account's settings over the app's starting values, and fills in what the account lacks", async () => {
    const fake = new FakeSupabase(ME);
    fake.seed("pilots", { id: ME, full_name: "Pierre M", default_function: "SIC", default_pilot_flying: "alternate", licence_number: null, created_at: "2026-10-01T00:00:00.000Z", updated_at: "2026-11-01T00:00:00.000Z" });
    const store = new MemoryStore();
    const sync = createSupabaseSync({ supabase: fake as unknown as SupabaseClient, store, pilotId: ME, tables: ["pilots"] });
    // a fresh install: the starting profile, re-keyed to the account just now
    await store.bulkPut("pilots", [{ id: ME, email: "", fullName: "", locale: "fr", regulatoryFramework: "EASA", defaultFunction: "PIC", defaultIfr: "ask", defaultPilotFlying: "always", timeDisplay: "hhmm", licenceNumber: "FRA.FCL.123", createdAt: "2026-12-16T08:00:00.000Z", updatedAt: "2026-12-16T08:00:00.000Z" } as unknown as Pilot]);
    await sync.syncNow();
    const row = fake.table("pilots").get(ME)!;
    expect(row.default_function).toBe("SIC");
    expect(row.default_pilot_flying).toBe("alternate");
    expect(row.full_name).toBe("Pierre M");
    expect(row.licence_number).toBe("FRA.FCL.123");
    const local = (await store.get("pilots", ME)) as Pilot;
    expect(local.defaultFunction).toBe("SIC");
    expect(local.fullName).toBe("Pierre M");
  });
});

describe("full comparison with the server", () => {
  it("sends a row the watermark had already passed, and brings back one the device lacks", async () => {
    const { store, fake, sync } = setup();
    // the device believes everything up to noon was sent, yet this 10:00 row never reached the server
    await store.bulkPut("flights", [flight("lost", "2026-11-10T10:00:00.000Z")]);
    store.meta.set(lastPushKey("flights"), "2026-11-10T12:00:00.000Z");
    // and the pull watermark is past a server row the device never got
    fake.seed("flights", { id: "missing", pilot_id: ME, updated_at: "2026-11-09T08:00:00.000Z", date: "2026-11-09", dep_icao: "LFPG", arr_icao: "LFML", total_min: 60 });
    store.meta.set(lastPullKey("flights"), "2026-11-10T12:00:00.000Z");

    const res = await sync.syncNow();
    expect(res.ok).toBe(true);
    expect(fake.table("flights").has("lost")).toBe(true);
    expect(await store.get("flights", "missing")).toBeTruthy();

    // not again within 6 h
    fake.requests = [];
    await sync.syncNow();
    expect(fake.requests.filter((r) => r.op === "select").length).toBe(1);
  });

  it("one rejected row no longer keeps the rest of its batch on the device", async () => {
    const { store, fake, sync } = setup();
    await store.bulkPut("flights", [flight("a", "2026-11-10T08:00:00.000Z"), flight("bad", "2026-11-10T09:00:00.000Z", { pilotId: ME, depIcao: "BAD" })]);
    const orig = fake.from.bind(fake);
    fake.from = ((name: string) => {
      const b = orig(name);
      const up = b.upsert;
      return { ...b, upsert: (rows: Record<string, unknown>[], o?: { onConflict?: string }) => rows.some((r) => r.dep_icao === "BAD") ? Promise.resolve({ data: null, error: { message: "check violation" } }) : up(rows, o) };
    }) as typeof fake.from;
    const res = await sync.syncNow();
    expect(res.ok).toBe(false);
    expect(fake.table("flights").has("a")).toBe(true);
    expect(fake.table("flights").has("bad")).toBe(false);
  });

  it("a refused row in the first batch does not hold back the batches after it (a 948-flight import)", async () => {
    const { store, fake, sync } = setup(["flights"]);
    const rows = Array.from({ length: 948 }, (_, i) => flight(`f${String(i).padStart(3, "0")}`, new Date(Date.UTC(2026, 11, 20, 10, 37, 0, i)).toISOString(), i === 5 ? { pilotId: ME, depIcao: "BAD" } : {}));
    await store.bulkPut("flights", rows);
    const orig = fake.from.bind(fake);
    fake.from = ((name: string) => {
      const b = orig(name);
      const up = b.upsert;
      return { ...b, upsert: (r: Record<string, unknown>[], o?: { onConflict?: string }) => r.some((x) => x.dep_icao === "BAD") ? Promise.resolve({ data: null, error: { message: "date/time field value out of range" } }) : up(r, o) };
    }) as typeof fake.from;
    const res = await sync.syncNow();
    expect(res.ok).toBe(false);
    expect(res.errors[0]?.message).toContain("row f005");
    expect(fake.table("flights").size).toBe(947);
  });
});

describe("history entries written by the server", () => {
  const rev = (id: string, source: string, at: string) => ({ id, createdAt: at, updatedAt: at, deletedAt: null, pilotId: ME, flightId: "f1", at, action: "update", source, changes: [] });
  it("are brought to the device and never sent back, the pilot's own still are", async () => {
    const { store, fake, sync } = setup(["flight_revisions"]);
    fake.table("flight_revisions").set("srv", { id: "srv", created_at: "2026-11-10T10:00:00.000000+00:00", updated_at: "2026-11-10T10:00:00.000000+00:00", deleted_at: null, pilot_id: ME, flight_id: "f1", at: "2026-11-10T10:00:00.000000+00:00", action: "update", source: "server", changes: [] });
    expect((await sync.syncNow()).pulled.flight_revisions).toBe(1);
    await store.bulkPut("flight_revisions", [rev("mine", "ios", "2026-11-10T11:00:00.000Z")] as never);
    expect(await unsyncedCount(store, ME)).toBe(1);
    fake.requests = [];
    const again = await sync.syncNow();
    expect(again.ok).toBe(true);
    expect(again.pushed.flight_revisions).toBe(1);
    expect(fake.table("flight_revisions").has("mine")).toBe(true);
    expect(await unsyncedCount(store, ME)).toBe(0);
  });
});
