import { parseEcbRates } from "@cielo/core";

/**
 * GET /api/fx — the European Central Bank's daily euro reference rates (about 30 currencies, published around
 * 16:00 CET on working days), as { date, base: "EUR", rates }. Cached 6 hours so every viewer shares one
 * upstream call. Reference rates, for information: not the rate of an actual exchange.
 */
const ECB = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";

export async function GET() {
  try {
    const r = await fetch(ECB, { headers: { "User-Agent": "Geardown/1.0 (+https://geardown.app)" }, next: { revalidate: 21_600 } });
    if (!r.ok) throw new Error(`ecb ${r.status}`);
    const fx = parseEcbRates(await r.text());
    if (!fx) throw new Error("ecb parse");
    return Response.json(fx, { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" } });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
