import { overDailyCap } from "@/lib/server/usage";
import { userFrom } from "@/lib/server/admin";
import { findHotel, hotelById, hotelsNear, PlacesError, rateLimited } from "@/lib/places";

export const dynamic = "force-dynamic";

/** GET /api/escale/hotel?q=Hilton&lat=&lng=  (search) · ?near=1&lat=&lng=  (around the airport) · ?id=ChIJ…  (saved hotel) */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const lang = u.searchParams.get("lang") === "en" ? "en" : "fr";
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) return Response.json({ error: "rate_limited" }, { status: 429 });
  // paid per call: the demo (no account) gets a tighter limit; everyone stays within the day's ceiling
  if (!(await userFrom(req).catch(() => null)) && rateLimited(`anon:${ip}`, 10)) return Response.json({ error: "rate_limited" }, { status: 429 });
  if (await overDailyCap("google")) return Response.json({ error: "busy" }, { status: 429 });
  try {
    const id = u.searchParams.get("id");
    if (id) return Response.json({ hotel: await hotelById(id, lang) }, { headers: { "Cache-Control": "no-store" } });
    const lat = Number(u.searchParams.get("lat"));
    const lng = Number(u.searchParams.get("lng"));
    const near = Number.isFinite(lat) && Number.isFinite(lng) && u.searchParams.has("lat") ? { lat, lng } : null;
    // no query: the hotels around the airport
    if (u.searchParams.get("near") === "1") {
      if (!near) return Response.json({ error: "bad_request" }, { status: 400 });
      return Response.json({ hotels: await hotelsNear(near, lang) }, { headers: { "Cache-Control": "no-store" } });
    }
    const q = (u.searchParams.get("q") ?? "").trim().slice(0, 120);
    if (q.length < 2) return Response.json({ error: "bad_request" }, { status: 400 });
    return Response.json({ hotels: await findHotel(q, near, lang) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof PlacesError) return Response.json({ error: e.code }, { status: e.status });
    return Response.json({ error: "upstream" }, { status: 502 });
  }
}
