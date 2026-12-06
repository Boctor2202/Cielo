import freqFile from "@cielo/reference-data/frequencies.json";
import { rateLimited } from "@/lib/places";

/**
 * GET /api/radio?icao=LFPB — the aerodrome's radio frequencies (OurAirports, public domain), in the order a crew uses
 * them, and where to listen live: LiveATC's page for the aerodrome (their streams are heard there, on their terms).
 */
const FREQ = (freqFile as unknown as { airports: Record<string, [string, string, string][]> }).airports;

export async function GET(req: Request) {
  const icao = (new URL(req.url).searchParams.get("icao") ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{3,4}$/.test(icao)) return Response.json({ error: "bad_request" }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(`radio:${ip}`, 120)) return Response.json({ error: "rate_limited" }, { status: 429 });
  const frequencies = (FREQ[icao] ?? []).map(([type, description, mhz]) => ({ type, description, mhz }));
  return Response.json(
    { icao, frequencies, liveatc: `https://www.liveatc.net/search/?icao=${icao}`, source: "OurAirports" },
    { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
  );
}
