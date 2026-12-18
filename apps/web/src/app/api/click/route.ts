import { adminDb } from "@/lib/server/admin";
import { rateLimited } from "@/lib/places";
import { BOT, dailyVisitor } from "@/lib/server/visitor";

export const dynamic = "force-dynamic";

const TARGETS = new Set(["appstore", "signup", "demo"]);

/**
 * POST /api/click { target, path } — a visitor of the website pressed one of its main buttons (App Store, sign-up,
 * demo), for the admin's funnel. Counted once per visitor, day and button, with the same daily hash as /api/visit.
 */
export async function POST(req: Request) {
  const db = adminDb();
  const ua = req.headers.get("user-agent") ?? "";
  if (!db || !ua || BOT.test(ua)) return new Response(null, { status: 204 });
  const { day, ip, visitor } = dailyVisitor(req);
  if (rateLimited(`click:${ip}`, 60)) return new Response(null, { status: 204 });
  const raw = await req.text().catch(() => "");
  let body: { target?: unknown; path?: unknown } | null = null;
  try {
    body = JSON.parse(raw);
  } catch {}
  const target = typeof body?.target === "string" && TARGETS.has(body.target) ? body.target : null;
  if (!target) return new Response(null, { status: 204 });
  const path = typeof body?.path === "string" ? body.path.slice(0, 200) : null;
  await db
    .from("site_clicks")
    .upsert({ day, visitor, target, path }, { onConflict: "day,visitor,target", ignoreDuplicates: true })
    .then(() => undefined, () => undefined);
  if (Math.random() < 0.01) {
    const cut = new Date(Date.now() - 396 * 86_400_000).toISOString().slice(0, 10);
    await db.from("site_clicks").delete().lt("day", cut).then(() => undefined, () => undefined);
  }
  return new Response(null, { status: 204 });
}
