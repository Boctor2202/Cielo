import { describe, expect, it } from "vitest";
import { pickRogerVoice, rogerVoices, voiceRegion, voiceTier, ROGER_CLIENT_TOOLS, ROGER_TOOLS, runRogerTool, type Flight, type RogerContext } from "../src";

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

describe("flight drafts", () => {
  it("keeps only well-formed fields and reads the roster", async () => {
    const { cleanFlightDraft } = await import("../src");
    expect(cleanFlightDraft({ date: "2026-11-29", depIcao: "lfpo", arrIcao: "LPPT", out: "16:34", in: "25:00", registration: "f-hgdx", flightNumber: "sky6323", extra: 1 })).toEqual({
      date: "2026-11-29", depIcao: "LFPO", arrIcao: "LPPT", out: "16:34", off: undefined, on: undefined, in: undefined, registration: "F-HGDX", aircraftType: undefined, flightNumber: "SKY6323", rosterEventId: undefined,
    });
    expect(cleanFlightDraft({ date: "yesterday" })).toBeUndefined();
    const c = { ...ctx([]), roster: [{ id: "r1", kind: "FLIGHT", startUtc: "2026-11-29T16:30:00Z", endUtc: "2026-11-29T19:00:00Z", depIcao: "LFPO", arrIcao: "LPPT", registration: "F-HGDX", flightNumber: "SKY6323", logged: false }] };
    const r = JSON.parse(runRogerTool("roster_duties", { from: "2026-11-29", to: "2026-11-29" }, c));
    expect(r.duties[0]).toMatchObject({ id: "r1", route: "LFPO-LPPT", startUtc: "16:30Z", registration: "F-HGDX" });
  });

  it("looks a flight up through the app's lookup", async () => {
    const { runRogerToolAsync } = await import("../src");
    const c = { ...ctx([]), lookupFlights: async (reg: string, date: string) => ({ flights: [{ registration: reg, dep: "LFPO", out: `${date}T16:34:00Z` }] }) };
    expect(JSON.parse(await runRogerToolAsync("flight_lookup", { registration: "f-hgdx", date: "2026-11-29" }, c)).flights[0].registration).toBe("F-HGDX");
  });
});

describe("proposals", () => {
  it("keeps only allowed settings and widgets, describes and applies them", async () => {
    const { cleanProposal, describeProposal, applyProposal } = await import("../src");
    expect(cleanProposal({ kind: "settings", settings: { timeDisplay: "decimal", regulatoryFramework: "FAA", locale: "xx", homeBaseIcao: "lfpg" } })).toEqual({ kind: "settings", settings: { timeDisplay: "decimal", homeBaseIcao: "LFPG" } });
    expect(cleanProposal({ kind: "settings", settings: { email: "x@y" } })).toBeUndefined();
    const w = cleanProposal({ kind: "widgets", widgets: [{ id: "ftl" }, { id: "nope" }, { id: "ftl" }, { id: "recency", size: "s" }] });
    expect(w).toEqual({ kind: "widgets", widgets: [{ id: "ftl", size: "l" }, { id: "recency", size: "s" }] });
    const pilot = { locale: "fr", timeDisplay: "hhmm", homeBaseIcao: "LFPO" } as never;
    const rows = describeProposal({ kind: "settings", settings: { timeDisplay: "decimal", homeBaseIcao: "LFPG" } }, pilot, "fr");
    expect(rows).toEqual([{ label: "Affichage des heures", before: "H:MM", after: "décimal" }, { label: "Base", before: "LFPO", after: "LFPG" }]);
    expect(applyProposal(w!, pilot)).toEqual({ dashboard: { widgets: [{ id: "ftl", size: "l" }, { id: "recency", size: "s" }] } });
    expect(applyProposal({ kind: "export", exportFormat: "pdf", exportScope: "all" }, pilot)).toBeNull();
  });

  it("opens the export with the layout or file format and the part of the logbook the pilot asked for", async () => {
    const { cleanProposal, describeProposal } = await import("../src");
    expect(cleanProposal({ kind: "export", exportFormat: "FAA", exportScope: "lastPages" })).toEqual({ kind: "export", exportFormat: "FAA", exportScope: "lastPages" });
    expect(cleanProposal({ kind: "export", exportFormat: "Excel", exportScope: "last12Months" })).toEqual({ kind: "export", exportFormat: "xlsx", exportScope: "last12Months" });
    expect(cleanProposal({ kind: "export", exportFormat: "easa" })).toEqual({ kind: "export", exportFormat: "EASA", exportScope: "all" });
    expect(cleanProposal({ kind: "export", exportFormat: "csv", exportScope: "last2Years" })).toEqual({ kind: "export", exportFormat: "csv", exportScope: "all" });
    expect(cleanProposal({ kind: "export", exportFormat: "docx" })).toBeUndefined();
    const rows = describeProposal({ kind: "export", exportFormat: "FAA", exportScope: "lastPages" }, { locale: "fr" } as never, "fr");
    expect(rows).toEqual([{ label: "Format", before: "PDF · FAA", after: "" }, { label: "Partie du carnet", before: "Les 3 dernières pages", after: "" }]);
    const tool = ROGER_TOOLS.find((x) => x.name === "answer")!;
    const props = (tool.input_schema as any).properties.proposal.properties;
    expect(props.exportFormat.enum).toEqual(expect.arrayContaining(["EASA", "FAA", "csv", "xlsx"]));
    expect(props.exportScope.enum).toEqual(["all", "lastPages", "last12Months"]);
  });
});

describe("next flights from the roster", () => {
  it("lists what has not ended yet, in time order, with local times, flights only on request", () => {
    const future = (h: number) => new Date(Date.now() + h * 3600_000).toISOString().slice(0, 16) + ":00Z";
    const today = new Date().toISOString().slice(0, 10);
    const c = {
      ...ctx([]),
      today,
      airports: (icao: string) => ({ LFPO: { timezone: "Europe/Paris" }, LPPT: { timezone: "Europe/Lisbon" } } as Record<string, { timezone: string }>)[icao] as never,
      roster: [
        { id: "late", kind: "FLIGHT", startUtc: future(50), endUtc: future(52), depIcao: "LPPT", arrIcao: "LFPO", flightNumber: "SKY6324", logged: false },
        { id: "past", kind: "FLIGHT", startUtc: future(-30), endUtc: future(-28), depIcao: "LFPO", arrIcao: "LPPT", logged: true },
        { id: "sby", kind: "STANDBY", startUtc: future(20), endUtc: future(28), depIcao: "LFPO", logged: false },
        { id: "next", kind: "FLIGHT", startUtc: future(3), endUtc: future(5), depIcao: "LFPO", arrIcao: "LPPT", flightNumber: "SKY6323", logged: false },
      ],
    };
    const all = JSON.parse(runRogerTool("roster_duties", {}, c));
    expect(all.duties.map((d: { id: string }) => d.id)).toEqual(["next", "sby", "late"]);
    expect(all.duties[0].startLocal).toMatch(/\(Europe\/Paris\)$/);
    expect(all.duties[0].endLocal).toMatch(/\(Europe\/Lisbon\)$/);
    const flights = JSON.parse(runRogerTool("roster_duties", { onlyFlights: true, limit: 1 }, c));
    expect(flights.duties.map((d: { id: string }) => d.id)).toEqual(["next"]);
  });
});

describe("Roger's voice", () => {
  it("says airports by name, routes, UTC times, and skips raw reports", async () => {
    const { speakable } = await import("../src");
    const names: Record<string, string> = { LFPG: "Paris – Charles de Gaulle", LFPO: "Paris – Orly", LPPT: "Lisbon" };
    const s = (t: string, locale = "fr") => speakable(t, { locale, name: (c) => names[c] });
    expect(s("Votre vol part de LFPG à 14:05Z.")).toBe("Votre vol part de Paris Charles de Gaulle à 14:05 UTC.");
    expect(s("Prochain vol : LFPO-LPPT, SKY6323.")).toBe("Prochain vol : Paris Orly vers Lisbon, SKY6323.");
    expect(s("LFPO → LPPT", "en")).toBe("Paris Orly to Lisbon");
    expect(s("METAR LFPG 301030Z 24010KT 9999 FEW020 08/03 Q1012\nVent du 240 à 10 nœuds, visibilité supérieure à 10 km.")).toBe("Vent du 240 à 10 nœuds, visibilité supérieure à 10 km.");
    // a code that is not an airport stays as it is
    expect(s("Votre IFR et votre PICUS : rien à signaler, ABCD.")).toBe("Votre IFR et votre PICUS : rien à signaler, ABCD.");
  });
});

describe("Hey Roger", () => {
  it("wakes on the phrase in each language, never on Roger alone", async () => {
    const { wakeQuestion } = await import("../src");
    expect(wakeQuestion("Hey Roger, quels sont mes prochains vols")).toBe("quels sont mes prochains vols");
    expect(wakeQuestion("hé Roger")).toBe("");
    expect(wakeQuestion("Oye Roger ¿cuántas horas tengo?")).toBe("¿cuántas horas tengo?");
    expect(wakeQuestion("Hallo Roger wie viele Stunden")).toBe("wie viele Stunden");
    expect(wakeQuestion("Roger, cleared to land runway 26")).toBeNull();
    expect(wakeQuestion("Wilco, roger that")).toBeNull();
    expect(wakeQuestion("they roger")).toBeNull();
    expect(wakeQuestion("Eh Rodger, mes prochains vols")).toBe("mes prochains vols");
    expect(wakeQuestion("Ey Rogers")).toBe("");
    expect(wakeQuestion("bonjour. Hé, Roger ? quelle heure")).toBe("quelle heure");
    expect(wakeQuestion("Ay Roger")).toBe("");
  });
});

describe("Roger's voice", () => {
  const all = [
    { id: "com.apple.voice.compact.fr-FR.Thomas", name: "Thomas", language: "fr-FR", quality: "Default" },
    { id: "com.apple.voice.premium.fr-FR.Audrey", name: "Audrey", language: "fr-FR", quality: "Default" },
    { id: "com.apple.voice.enhanced.fr-CA.Amelie", name: "Amélie", language: "fr-CA", quality: "Enhanced" },
    { id: "com.apple.eloquence.fr-FR.Eddy", name: "Eddy", language: "fr-FR" },
    { id: "com.apple.speech.synthesis.voice.Bells", name: "Bells", language: "fr-FR" },
    { id: "com.apple.voice.compact.en-GB.Daniel", name: "Daniel", language: "en_GB" },
  ];
  it("tiers, filters and sorts the voices of a language", () => {
    const v = rogerVoices(all, "fr");
    expect(v.map((x) => [x.name, x.tier])).toEqual([
      ["Audrey", "premium"],
      ["Amélie", "enhanced"],
      ["Thomas", "standard"],
    ]);
    expect(rogerVoices(all, "en")[0]).toMatchObject({ name: "Daniel", language: "en-GB" });
    expect(voiceTier({ id: "x", name: "Microsoft Denise Online (Natural) - French" })).toBe("enhanced");
  });
  it("keeps the pilot's choice while installed, else the best one", () => {
    const v = rogerVoices(all, "fr");
    expect(pickRogerVoice(v, "com.apple.voice.compact.fr-FR.Thomas")?.name).toBe("Thomas");
    expect(pickRogerVoice(v, "gone")?.name).toBe("Audrey");
    expect(pickRogerVoice(v, "")?.name).toBe("Audrey");
    expect(pickRogerVoice([], "")).toBeUndefined();
    expect(voiceRegion("fr-CA", "fr")).toBe("Canada");
  });
});

describe("Roger's days off", () => {
  it("counts the days with no duty in a published month as days off, and none in a month not published yet", () => {
    const sby = (d: string) => ({ id: d, kind: "STANDBY", startUtc: `${d}T23:00:00Z`, endUtc: `${d.slice(0, 8)}${String(+d.slice(8) + 1).padStart(2, "0")}T22:59:00Z`, logged: false });
    const roster = ["2026-12-02", "2026-12-03", "2026-12-18"].map(sby);
    const c = { ...ctx([]), today: "2026-12-02", roster };
    const r = JSON.parse(runRogerTool("roster_duties", { from: "2026-12-15", to: "2027-01-05" }, c));
    expect(r.daysOff).toEqual([
      { from: "2026-12-15", to: "2026-12-18", days: 4, why: "no duty" },
      { from: "2026-12-20", to: "2026-12-31", days: 12, why: "no duty" },
    ]);
  });
});

describe("textLocale", () => {
  it("reads the language of the answer, not the app's", async () => {
    const { textLocale } = await import("../src/roger");
    expect(textLocale("Vous avez 10 jours OFF à partir du 21 décembre.", "en")).toBe("fr");
    expect(textLocale("You have 10 days off from 21 December.", "fr")).toBe("en");
    expect(textLocale("Tiene 3 vuelos con el F-HGDN esta semana.", "fr")).toBe("es");
    expect(textLocale("Sie haben 12 Stunden auf dem A320 und 3 Flüge.", "en")).toBe("de");
    expect(textLocale("OK", "fr")).toBe("fr");
  });
});

describe("Roger changes the app's look", () => {
  it("keeps only the themes, accents and backdrops the app has, shown before/after", async () => {
    const { cleanProposal, describeProposal } = await import("../src/roger");
    expect(cleanProposal({ kind: "appearance", appearance: { theme: "light", accent: "azure", backdrop: "pink", font: "Comic" } })).toEqual({ kind: "appearance", appearance: { theme: "light", accent: "azure" } });
    expect(cleanProposal({ kind: "appearance", appearance: { accent: "rainbow" } })).toBeUndefined();
    const rows = describeProposal({ kind: "appearance", appearance: { theme: "light", accent: "azure" } }, {} as never, "fr", { theme: "dark", accent: "emerald" });
    expect(rows).toEqual([
      { label: "Thème", before: "sombre", after: "clair" },
      { label: "Couleur d'accent", before: "émeraude", after: "azur" },
    ]);
  });
});

describe("Roger deletes flights", () => {
  const fl = (id: string, o: Record<string, unknown> = {}) => ({ id, date: "2016-05-02", depIcao: "LFPB", arrIcao: "LFPB", registration: "EU-A0055", aircraftTypeIcao: "C525", isFstd: false, locked: false, nightMin: 0, totalMin: 120, ...o }) as never;
  it("keeps only criteria it understands, and 'all' only alone", async () => {
    const { cleanProposal } = await import("../src/roger");
    expect(cleanProposal({ kind: "deleteFlights", deleteFlights: { registration: "eu-a0055", from: "2016-04-28", bogus: 1 } })).toEqual({ kind: "deleteFlights", deleteFlights: { registration: "EU-A0055", from: "2016-04-28" } });
    expect(cleanProposal({ kind: "deleteFlights", deleteFlights: { all: true } })).toEqual({ kind: "deleteFlights", deleteFlights: { all: true } });
    expect(cleanProposal({ kind: "deleteFlights", deleteFlights: { all: true, registration: "F-HGDN" } })).toEqual({ kind: "deleteFlights", deleteFlights: { registration: "F-HGDN" } });
    expect(cleanProposal({ kind: "deleteFlights", deleteFlights: {} })).toBeUndefined();
    expect(cleanProposal({ kind: "deleteFlights", deleteFlights: { ids: ["x"] } })).toBeUndefined();
  });
  it("works the flights out on the device, keeping locked ones, and says so", async () => {
    const { flightsToDelete, describeProposal } = await import("../src/roger");
    const flights = [fl("a"), fl("b", { locked: true }), fl("c", { registration: "F-HBTV" }), fl("d", { deletedAt: "2026-01-01" })];
    const r = flightsToDelete({ registration: "EUA0055" }, flights);
    expect(r.remove.map((f: { id: string }) => f.id)).toEqual(["a"]);
    expect(r.locked).toHaveLength(1);
    expect(flightsToDelete({ all: true }, flights).remove).toHaveLength(2);
    const rows = describeProposal({ kind: "deleteFlights", deleteFlights: { registration: "EU-A0055" } }, {} as never, "fr", undefined, flights);
    expect(rows[0]).toEqual({ label: "Vols à supprimer", before: "1", after: "0" });
    expect(rows.find((x) => x.label === "Verrouillés, conservés")?.before).toBe("1");
  });
});
