import { lookup as dnsLookup } from "node:dns";
import { lookup } from "node:dns/promises";
import { request as httpRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { feedUrl } from "@cielo/core";
import { rateLimited } from "@/lib/places";
import { userFrom } from "@/lib/server/admin";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Fetches a calendar the pilot subscribed to (iCloud, Google, Outlook, a crew portal's webcal link) for the web
 * and the app: those servers do not let a browser read them directly. Only public internet addresses are fetched
 * (no private or local network), at most 5 MB, and the response must be an iCal calendar.
 */

const MAX = 5 * 1024 * 1024;

function privateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number) as [number, number];
    const c = Number(ip.split(".")[2]);
    return (
      a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) ||
      (a === 198 && (b === 18 || b === 19)) || (a === 192 && b === 0 && c === 0) || a >= 224
    );
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return privateIp(v.slice(7));
  // NAT64: an IPv4 address inside an IPv6 one
  if (v.startsWith("64:ff9b:")) return true;
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe8") || v.startsWith("fe9") || v.startsWith("fea") || v.startsWith("feb");
}

async function publicHost(host: string): Promise<boolean> {
  if (isIP(host)) return !privateIp(host);
  if (/^(localhost|.*\.local|.*\.internal)$/i.test(host)) return false;
  const addrs = await lookup(host, { all: true }).catch(() => []);
  return addrs.length > 0 && addrs.every((a) => !privateIp(a.address));
}

/**
 * The address the connection is made to is the one checked: a name that answers a public address to the check and
 * a private one to the connection (DNS rebinding) cannot reach the local network.
 */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 0);
    const list = (addresses as unknown as { address: string; family: number }[]).filter((a) => !privateIp(a.address));
    if (!list.length) return callback(Object.assign(new Error("private address"), { code: "EPRIVATE" }), "", 0);
    if (options.all) return (callback as unknown as (e: null, a: { address: string; family: number }[]) => void)(null, list);
    callback(null, list[0]!.address, list[0]!.family);
  });
};

function get(url: string): Promise<IncomingMessage> {
  const u = new URL(url);
  const req = u.protocol === "https:" ? httpsRequest : u.protocol === "http:" ? httpRequest : null;
  if (!req) return Promise.reject(new Error("protocol"));
  return new Promise((resolve, reject) => {
    const r = req(u, { method: "GET", agent: false, lookup: safeLookup, timeout: 15_000, headers: { Accept: "text/calendar, text/plain;q=0.8, */*;q=0.5", "User-Agent": "Geardown calendar sync" } }, resolve);
    r.on("timeout", () => r.destroy(new Error("timeout")));
    r.on("error", reject);
    r.end();
  });
}

export async function GET(req: Request) {
  const user = await userFrom(req).catch(() => null);
  if (!user) return Response.json({ error: "signin" }, { status: 401 });
  if (rateLimited(`calfeed:${user.id}`, 120, 3_600_000)) return Response.json({ error: "rate_limited" }, { status: 429 });
  let url = feedUrl(new URL(req.url).searchParams.get("url") ?? "");
  if (!url) return Response.json({ error: "bad_url" }, { status: 400 });
  try {
    // redirects followed by hand, each address checked again
    for (let hop = 0; hop < 4; hop++) {
      const u = new URL(url);
      if (!(await publicHost(u.hostname))) return Response.json({ error: "bad_url" }, { status: 400 });
      const r = await get(url);
      const status = r.statusCode ?? 0;
      const location = r.headers.location;
      if (status >= 300 && status < 400 && location) {
        r.resume();
        url = new URL(location, url).toString();
        continue;
      }
      if (status === 401 || status === 403 || status === 404) return (r.resume(), Response.json({ error: "not_found" }, { status: 404 }));
      if (status < 200 || status >= 300) return (r.resume(), Response.json({ error: "upstream" }, { status: 502 }));
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const value of r as AsyncIterable<Buffer>) {
        size += value.byteLength;
        if (size > MAX) {
          r.destroy();
          return Response.json({ error: "too_big" }, { status: 413 });
        }
        chunks.push(value);
      }
      const text = new TextDecoder().decode(Buffer.concat(chunks));
      if (!text.includes("BEGIN:VCALENDAR")) return Response.json({ error: "not_calendar" }, { status: 422 });
      return new Response(text, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-store" } });
    }
    return Response.json({ error: "upstream" }, { status: 502 });
  } catch {
    return Response.json({ error: "upstream" }, { status: 502 });
  }
}
