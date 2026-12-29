import { POSTS } from "@/content/blog";
import { VS_PAGES } from "@/content/vs";
import { IMPORT_PAGES } from "@/content/imports";
import { FEATURE_KEYS, FEATURE_SLUGS } from "@/content/features";
import en from "../../../messages/en.json";
import { absolute, postHref, SITE_URL } from "@/lib/seo";

const SITE_URL_TEXT = SITE_URL;
import { SITE } from "@/config/site";

export const dynamic = "force-static";

/**
 * /llms.txt — a plain summary of Geardown for AI assistants and search tools (llmstxt.org): what it is, what it
 * does, its prices, and the pages worth reading. Kept factual: no claim the app does not make elsewhere.
 */
export function GET() {
  const p = SITE.pricing;
  const lines = [
    "# Geardown",
    "",
    "> Geardown is an electronic pilot logbook for airline, business and general aviation pilots, on the web and as an iPhone and iPad app, in English, French, Spanish and German. It keeps the logbook right column by column (EASA, FAA and CASA formats), works out night time, tracks licences, medical and recency, flight time limitations (EASA ORO.FTL and EU-OPS Subpart Q) and builds a pilot CV.",
    "",
    `Where: ${SITE_URL_TEXT} in any browser (also on Android phones), and the iPhone and iPad app on the App Store (${SITE.stores.appStoreUrl}). Web and iPhone share the same logbook, synced, and work offline. No Android app yet.`,
    "",
    "Geardown is an aid: the pilot remains responsible for the accuracy of their logbook. It is not affiliated with any aviation authority.",
    "",
    "## Features",
    "- Import an existing logbook: Excel and CSV exports, ForeFlight, LogTen, mccPILOTLOG, Flylog, CrewLounge, MyFlightbook, Safelog, roster PDFs, or photos of paper logbook pages; the totals are checked before import.",
    "- Logbook columns filled for each flight: night time from civil twilight along the route, IFR, single-pilot or multi-pilot, PIC, PICUS, SIC, page totals and carry-forward.",
    "- Exports in EASA, FAA and CASA layouts, as PDF, CSV or Excel, at any time, including after the subscription ends.",
    "- Flight time limitations: flight and duty time over 7 days, 14 days, 28 days, the calendar year and 12 months, from the logbook and roster.",
    "- Licences, medical and ratings with expiry reminders; recent experience checked with each flight.",
    "- Signatures: a saved signature to sign flights, or a request to a captain or instructor to sign.",
    "- FAA endorsements: the 96 sample endorsements of AC 61-65K, signed by the instructor on screen or by link (CFI number, RE or expiration date), with solo and flight review deadlines; and the Record of Pilot Time of FAA Form 8710-1 worked out from the logbook, to copy into IACRA.",
    "- I'm flying now: off-block, take-off, landing and on-block stamped in one tap on the iPhone, airports from the phone's position.",
    "- Flightmap: routes, airports, nautical miles and countries visited, shareable as an image.",
    "- Fill a flight from its registration: airports and actual times found from ADS-B data or FlightAware.",
    "- Pilot CV and job offers sorted by the pilot's experience, type and licences.",
    "",
    "## Pricing",
    `- Free trial: ${p.trialDays} days, no card.`,
    `- Basic: €${p.basic.monthly ?? "—"} a month or €${p.basic.yearly} a year.`,
    `- Max (rosters, FTL, layovers, radar, tracks, audit, CV and jobs): €${p.premium.monthly ?? "—"} a month or €${p.premium.yearly} a year.`,
    "",
    "## Pages",
    `- [Home](${absolute("/", "en")})`,
    `- [Features](${absolute("/fonctionnalites", "en")})`,
    ...FEATURE_KEYS.map((k) => `  - [${en.features.items[k].title}](${absolute({ pathname: "/fonctionnalites/[slug]", params: { slug: FEATURE_SLUGS[k] } }, "en")}): ${en.features.items[k].text}`),
    `- [Pilot logbook app](${absolute("/pilot-logbook", "en")}): what it does, who it is for and what it costs`,
    `- [Pricing](${absolute("/tarifs", "en")})`,
    `- [For airlines](${absolute("/compagnies", "en")})`,
    `- [Your data](${absolute("/vos-donnees", "en")}): what is stored and how to export or delete it`,
    `- [About](${absolute("/a-propos", "en")}): who publishes Geardown`,
    `- [Full text for AI assistants](${SITE_URL_TEXT}/llms-full.txt): every article and the FAQ in one file`,
    "",
    "## Comparisons",
    ...VS_PAGES.map((v) => `- [${v.en.title}](${absolute({ pathname: "/vs/[slug]", params: { slug: v.slug } }, "en")}): ${v.en.description}`),
    "",
    "## Import from another logbook app",
    `- [Import your logbook from another app](${absolute("/importer", "en")}): ForeFlight, LogTen Pro, mccPILOTLOG, Flylog, CrewLounge, MyFlightbook, Safelog, Logbook Pro, APDL, or any CSV/Excel file`,
    ...IMPORT_PAGES.map((v) => `- [${v.en.title}](${absolute({ pathname: "/importer/[slug]", params: { slug: v.slug } }, "en")}): ${v.en.description}`),
    "",
    "## Free tools (no account)",
    `- [Logbook converter](${absolute("/outils/convertir-carnet", "en")}): turns a LogTen, ForeFlight, CSV or Excel logbook export into an EASA (AMC1 FCL.050) PDF, free, in the browser, without uploading the file`,
    `- [Night time calculator](${absolute("/outils/heures-de-nuit", "en")}): night time of a flight from the airports and block times, civil twilight along the route`,
    `- [Maximum FDP calculator](${absolute("/outils/fdp-maximum", "en")}): EASA ORO.FTL.205 and Subpart Q maximum flight duty period, with the full table`,
    `- [Recency calculator](${absolute("/outils/experience-recente", "en")}): until when you may carry passengers, from your recent takeoffs and landings (EASA FCL.060(b))`,
    "",
    "## Articles",
    ...POSTS.map((x) => `- [${x.en.title}](${absolute(postHref(x.slug), "en")}): ${x.en.excerpt}`),
    "",
    "## Contact",
    `- ${SITE.contactEmail}`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
