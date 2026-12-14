import { POSTS } from "@/content/blog";
import { VS_PAGES } from "@/content/vs";
import { SITE } from "@/config/site";
import { absolute, SITE_URL } from "@/lib/seo";
import en from "../../../messages/en.json";

export const dynamic = "force-static";

/**
 * /llms-full.txt — the long version of /llms.txt: the FAQ, the comparison pages and every article in full, in
 * English, so an assistant can answer from Geardown's own words and cite the right page.
 */
const plain = (t: string) => t.replace(/\[([^\]]+)\]\((\/[^)]*)\)/g, "$1").replace(/\[([^\]]+)\]\((https:[^)]*)\)/g, "$1 ($2)");

export function GET() {
  const p = SITE.pricing;
  const out: string[] = [
    "# Geardown — full text",
    "",
    `> Geardown is an electronic pilot logbook for airline, business and general aviation pilots: web (${SITE_URL}) and iPhone app (${SITE.stores.appStoreUrl}). Exports in EASA, FAA and CASA layouts; night time, FTL limits, licences, medical and recency worked out from the logbook. Basic €${p.basic.yearly} a year, Max €${p.premium.yearly} a year, ${p.trialDays}-day free trial without a card. Contact: ${SITE.contactEmail}.`,
    "",
    "## Frequently asked questions",
    "",
    ...en.faq.items.flatMap((i) => [`### ${i.q}`, "", i.a, ""]),
  ];
  for (const v of VS_PAGES) {
    out.push(`## ${v.en.title}`, "", `Source: ${absolute({ pathname: "/vs/[slug]", params: { slug: v.slug } }, "en")}`, "", v.en.intro, "");
    for (const r of v.en.rows) out.push(`- ${r.topic}: Geardown — ${r.geardown} ${v.competitor} — ${r.them}`);
    out.push("", ...v.en.faq.flatMap((i) => [`### ${i.q}`, "", i.a, ""]), v.en.note, "");
  }
  for (const post of POSTS) {
    out.push(`## ${post.en.title}`, "", `Source: ${absolute({ pathname: "/blog/[slug]", params: { slug: post.slug } }, "en")} (published ${post.date}${post.updated ? `, updated ${post.updated}` : ""})`, "");
    for (const para of post.en.body) out.push(para.startsWith("## ") ? `#${para}` : plain(para), "");
  }
  return new Response(out.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
