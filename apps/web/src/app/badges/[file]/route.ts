import { badgeEmblemSvg, DISCOVERY_SERIES, tierOfRank } from "@cielo/core";

/** The badges as images (/badges/airports100.svg), made at build time: the home page shows them without carrying their drawings. */
export const dynamic = "force-static";
export const dynamicParams = false;

const all = DISCOVERY_SERIES.flatMap((s) => s.steps.map((st, i) => ({ series: s.series, id: st.id, rank: i + 1, of: s.steps.length, tier: tierOfRank(i + 1, s.steps.length) })));

export const generateStaticParams = () => all.map((b) => ({ file: `${b.id}.svg` }));

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const b = all.find((x) => `${x.id}.svg` === file);
  if (!b) return new Response("badge", { status: 404 });
  return new Response(badgeEmblemSvg({ ...b, size: 220 }), { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=86400" } });
}
