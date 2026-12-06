import { fromSofiaRoutePib, type NotamBulletin } from "@cielo/core";
import { rateLimited } from "@/lib/places";

/**
 * GET /api/notams?dep=LFPB&dest=LSGG&alt=LFLL,LFLS&from=2026-12-07T08:00:00Z&hours=4
 *
 * The NOTAM bulletin (PIB) for one leg, from SOFIA-Briefing, the French
 * aeronautical information service (SIA / DGAC). It covers departure,
 * destination, alternates, the FIRs along the way and navigation warnings,
 * worldwide (the SIA gets them from the European AIS database).
 *
 * Reuse is allowed under the Licence Ouverte Etalab 2.0 provided the data is
 * not altered and the source and its production time are cited: the NOTAM
 * text is passed through untouched and `source` / `issued` come with it.
 *
 * SOFIA has no public API: this replays what its "Préparation de vol" page
 * sends. When the SIA changes it, the route answers 502 and the Prébriefing
 * says NOTAMs are unavailable. Answers are kept 15 minutes per leg.
 */
export const maxDuration = 60;

const SOFIA = "https://sofia-briefing.aviation-civile.gouv.fr";
const UA = "Mozilla/5.0 (compatible; Geardown/1.0; +https://geardown.app)";
const TTL = 15 * 60_000;

type Answer = NotamBulletin & { source: string; fetchedAt: string };
const cache = new Map<string, { at: number; value: Answer }>();
const inflight = new Map<string, Promise<Answer>>();

const icao = (s: string | null) => (s ?? "").toUpperCase().trim();
const isIcao = (s: string) => /^[A-Z]{4}$/.test(s);

async function sessionCookie(): Promise<string> {
  const r = await fetch(`${SOFIA}/sofia/pages/prepavol.html`, { headers: { "User-Agent": UA }, cache: "no-store", redirect: "manual" });
  const raw = r.headers.getSetCookie?.() ?? [];
  const cookies = raw.map((c) => c.split(";")[0]).filter(Boolean);
  await r.arrayBuffer().catch(() => undefined);
  return cookies.join("; ");
}

const pad = (n: number) => String(n).padStart(2, "0");

async function fetchPib(dep: string, dest: string, alts: string[], from: Date, hours: number): Promise<Answer> {
  const cookie = await sessionCookie();
  const f = new URLSearchParams();
  f.append(":operation", "postNarrowRoutePibRequest");
  f.append("valid_from", from.toISOString().replace(/\.\d{3}Z$/, "Z"));
  f.append("duration", `${pad(hours)}00`);
  f.append("traffic", "VI");
  f.append("fl_lower", "0");
  f.append("fl_upper", "999");
  f.append("width", "15");
  f.append("radiusAD", "30");
  f.append("route[]", dep);
  f.append("route[]", dest);
  for (const a of alts) f.append("alt[]", a);
  f.append("uuid", crypto.randomUUID());
  f.append("isFromSofia", "true");
  f.append("operation", "postNarrowRoutePibRequest");
  f.append("typeVol", "N");
  f.append("departure_date", `${pad(from.getUTCDate())}-${pad(from.getUTCMonth() + 1)}-${from.getUTCFullYear()}`);
  f.append("departure_time", `${pad(from.getUTCHours())}${pad(from.getUTCMinutes())}`);
  f.append("lang", "fr");
  f.append("routeVal", "false");

  const r = await fetch(`${SOFIA}/sofia`, {
    method: "POST",
    headers: {
      "User-Agent": UA,
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "X-Requested-With": "XMLHttpRequest",
      Referer: `${SOFIA}/sofia/pages/notamform.html`,
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: f.toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(50_000),
  });
  if (!r.ok) throw new Error(`sofia ${r.status}`);
  const outer = (await r.json()) as Record<string, unknown>;
  const msg = outer["status.message"];
  if (typeof msg !== "string") throw new Error("sofia format");
  const d = JSON.parse(msg) as Record<string, unknown>;
  if (!d || typeof d !== "object" || !("listnotams" in d)) throw new Error("sofia format");
  const b = fromSofiaRoutePib(d);
  return { ...b, source: "SIA France – SOFIA-Briefing", fetchedAt: new Date().toISOString() };
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  const dep = icao(u.searchParams.get("dep"));
  const dest = icao(u.searchParams.get("dest"));
  const alts = [...new Set((u.searchParams.get("alt") ?? "").toUpperCase().split(",").map((s) => s.trim()).filter(isIcao))]
    .filter((a) => a !== dep && a !== dest)
    .slice(0, 4);
  if (!isIcao(dep) || !isIcao(dest)) return Response.json({ error: "bad_request" }, { status: 400 });

  // SOFIA refuses a start in the past: begin a few minutes from now at the earliest.
  const asked = Date.parse(u.searchParams.get("from") ?? "");
  const soonest = Date.now() + 3 * 60_000;
  const fromMs = Number.isFinite(asked) ? Math.max(asked, soonest) : soonest;
  if (fromMs - Date.now() > 7 * 24 * 3600_000) return Response.json({ error: "too_far" }, { status: 400 });
  const hours = Math.min(24, Math.max(1, Math.ceil(Number(u.searchParams.get("hours")) || 6)));
  // Round the start down to the quarter hour so viewers of the same leg share one answer.
  const from = new Date(Math.floor(fromMs / (15 * 60_000)) * 15 * 60_000);
  if (from.getTime() < soonest) from.setTime(Math.ceil(soonest / 60_000) * 60_000);

  const key = `${dep}-${dest}-${alts.join(".")}-${Math.floor(fromMs / (15 * 60_000))}-${hours}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return Response.json(hit.value, { headers: { "Cache-Control": "private, max-age=300" } });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(`notam:${ip}`, 12)) return Response.json({ error: "rate_limited" }, { status: 429 });

  try {
    let p = inflight.get(key);
    if (!p) {
      p = fetchPib(dep, dest, alts, from, hours).finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    const value = await p;
    cache.set(key, { at: Date.now(), value });
    if (cache.size > 300) for (const [k, v] of cache) if (Date.now() - v.at > TTL) cache.delete(k);
    return Response.json(value, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch {
    return Response.json({ error: "upstream" }, { status: 502 });
  }
}
