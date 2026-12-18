import { createHash } from "node:crypto";

/** Robots and scripts, left out of the website's counts. */
export const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|node-fetch|axios/i;

/**
 * The visitor of the day: a hash of the day, the network address and the browser with a server secret. It changes
 * every day and never holds the address itself; nothing is set on the visitor's device.
 */
export function dailyVisitor(req: Request, day = new Date().toISOString().slice(0, 10)) {
  const ua = req.headers.get("user-agent") ?? "";
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const secret = process.env.VISIT_SALT ?? process.env.SUPABASE_SECRET_KEY ?? "";
  return { day, ip, ua, visitor: createHash("sha256").update(`${secret}|${day}|${ip}|${ua}`).digest("hex").slice(0, 20) };
}
