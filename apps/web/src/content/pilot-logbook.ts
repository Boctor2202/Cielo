import { postHref } from "@/lib/seo";
import { SITE } from "@/config/site";
import { TRIAL_DAYS } from "@/i18n/trial";

const p = SITE.pricing;
const vs = (slug: string) => ({ pathname: "/vs/[slug]" as const, params: { slug } });

/** What the English "pilot logbook app" page says on top of the shared landing page: for search engines and their readers. */
export const PILOT_LOGBOOK = {
  title: "Pilot logbook app for iPhone, iPad and web",
  description: "A pilot logbook app for airline, business and private pilots: import your old logbook, log on iPhone or in a browser, export in EASA or FAA layout.",
  faq: [
    { q: "What does a pilot logbook app do?", a: "It replaces the paper logbook: you enter each flight, or import it, and the app fills in the columns, adds up the totals and prints pages in your authority's layout. Geardown also works out night time from civil twilight along the route, and keeps PIC, SIC and PICUS apart." },
    { q: "Is an electronic pilot logbook allowed?", a: "EASA and the FAA both allow records kept electronically, as long as the required details are there. Under EASA, AMC1 FCL.050 lists them. Geardown's PDF follows those columns, with page totals and your certification. The pilot remains responsible for the accuracy of the logbook, and Geardown does not claim approval by any authority." },
    { q: "Can I bring over my existing logbook?", a: "Yes. Geardown reads exports from LogTen, ForeFlight, mccPILOTLOG, CrewLounge, MyFlightbook, Safelog, Logger and others, any CSV or Excel file, and, with the Max plan, photos of paper pages. You check the totals before anything is saved." },
    { q: "Does it work for airline pilots?", a: "Yes. With the Max plan, Geardown imports your roster from a calendar link, an .ics file or a PDF, offers the flown flights already filled in, and follows your flight and duty time against EASA ORO.FTL. It is an aid and does not replace your operator's monitoring." },
    { q: "Which devices does it run on?", a: "iPhone and iPad with the app, and any web browser, on a Mac, a PC or an Android phone. They share the same synced logbook and work offline. There is no Android app yet." },
    { q: "How much does it cost?", a: `The first ${TRIAL_DAYS} days are free, without a card. After that, Basic costs €${p.basic.yearly} a year and Max €${p.premium.yearly} a year. You can still read and export your logbook after cancelling.` },
  ],
  links: [
    { label: "The ten main logbook apps compared", href: postHref("meilleurs-carnets-de-vol-electroniques")("en") },
    { label: "Geardown vs LogTen Pro", href: vs("logten-pro") },
    { label: "Geardown vs ForeFlight Logbook", href: vs("foreflight") },
    { label: "Geardown vs CrewLounge PILOTLOG", href: vs("crewlounge-pilotlog") },
    { label: "Import from another logbook", href: "/importer" as const },
    { label: "Night time calculator", href: "/outils/heures-de-nuit" as const },
    { label: "What an EASA logbook must contain", href: postHref("easa-logbook-fcl-050")("en") },
  ],
};
