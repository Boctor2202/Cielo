import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);
const CANONICAL = "geardown.app";
/** Old and default hosts that must send visitors to the real domain (a sign-in started there would return there). */
const OLD_HOSTS = new Set(["cielo-ecru.vercel.app", "stratologbook.com", "www.stratologbook.com", "www.geardown.app"]);

export default function proxy(req: NextRequest) {
  const host = req.headers.get("host")?.toLowerCase().split(":")[0] ?? "";
  if (OLD_HOSTS.has(host)) {
    const url = new URL(req.nextUrl.pathname + req.nextUrl.search, `https://${CANONICAL}`);
    return NextResponse.redirect(url, 308);
  }
  const res = intl(req);
  // the bare domain only redirects to a language: say so with a 301 (one page, not a duplicate of /en), but never let a
  // browser or a cache keep it, since the target depends on the visitor's language
  if (req.nextUrl.pathname === "/" && res.status >= 300 && res.status < 400 && res.headers.get("location")) {
    const out = NextResponse.redirect(res.headers.get("location")!, 301);
    res.headers.forEach((v, k) => {
      if (k !== "location") out.headers.set(k, v);
    });
    res.cookies.getAll().forEach((c) => out.cookies.set(c));
    out.headers.set("Cache-Control", "private, no-store");
    out.headers.set("Vary", "Accept-Language, Cookie");
    return out;
  }
  return res;
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|data|.*\\..*).*)"],
};
