/**
 * Marketing variables — fill in before launch. Prices in euros, VAT included.
 * Leave a stat at null to hide it from the proof band.
 */
export const SITE = {
  name: "Geardown",
  domain: "geardown.app",
  contactEmail: "contact@geardown.app",
  stats: {
    hoursLogged: null as number | null, // e.g. 2_500_000
    pilots: null as number | null, // e.g. 12_000
    airlinesSupported: null as number | null, // e.g. 140
  },
  pricing: {
    currency: "EUR",
    /** prices for new subscribers, VAT included; existing subscribers keep theirs. "premium" is the Max plan.
     * Mirrors PRICES_EUR / YEARLY_PRICES_EUR in core. */
    basic: { monthly: 3.99 as number | undefined, yearly: 39.99 },
    premium: { monthly: 8.99 as number | undefined, yearly: 89.99 },
    trialDays: 30,
  },
  /** the brand line, in English in every language */
  slogan: "From gear up to gear down.",
  /** public TestFlight link of the iPhone beta (null until created): replaces the store badges with « Join the beta » */
  betaUrl: null as string | null,
  stores: {
    /** no country in the link: Apple opens the store of the visitor's own country (geardown.app/ios redirects here) */
    appStoreUrl: "https://apps.apple.com/app/id6835045024",
    playStoreUrl: "#", // https://play.google.com/store/apps/details?id=app.geardown.logbook
  },
  social: {
    instagram: "https://www.instagram.com/geardown_app/",
    linkedin: "https://www.linkedin.com/company/geardown/",
    youtube: "#",
    x: "#",
  },
  /**
   * Real quotes from pilots, with their permission, in their own words. The section stays hidden while empty.
   * e.g. { quote: "…", name: "Marie L.", role: "A320 First Officer", since: "2026-11" }
   */
  testimonials: [
    {
      title: "Perfect !",
      quote:
        "Excellent Pilot Logbook App!\n\nA really great and user-friendly app for pilots! It makes logging flights simple, efficient, and well-organized. The interface is intuitive, the features are very useful, and it’s a pleasure to use. A reliable tool for keeping track of flight hours and managing your pilot logbook. Highly recommended for any pilot!",
      name: "Pierre M.",
      role: "First officer, Airbus A220 · Air France",
      photo: "/testimonials/pierre.webp",
      rating: 5,
    },
    {
      title: "The perfect digital logbook",
      quote:
        "Since I started using Geardown, keeping track of my flights has become much easier. The app allows me to import all my flights, either by taking a photo of my logbook or by uploading a PDF file.\n\nIt has also enabled me to get an accurate and reliable total of my flight hours.\n\nEasy to use, intuitive and very comprehensive, it offers many features that are genuinely useful in everyday flying. A real time-saver and an excellent tool for tracking your aviation experience!",
      name: "Alexandra G.",
      role: "First officer, Cessna Citation Mustang · Business aviation",
      photo: "/testimonials/alexandra.webp",
      rating: 5,
    },
    {
      title: "Best app for Logbook",
      quote:
        "Geardown is more than a logbook!\nIt calculates FTL and syncs with your roster.\nSupport is 100% responsive!\nI recommend it if you're looking for a good flight log app.",
      name: "Paul D.",
      role: "First officer, Cessna Citation Mustang · Business aviation",
      photo: "/testimonials/paul.webp",
      rating: 5,
    },
  ] as { title?: string; quote: string; name: string; role: string; since?: string; photo?: string; rating?: number }[],
  /**
   * Dated third-party proof (TO FILL): App Store rating once it exists, a press or pilot-forum mention, a school using it.
   * Hidden while empty. e.g. { label: "App Store", value: "4.8 / 5 (42 ratings)", date: "2027-01", url: "https://…" }
   */
  thirdParty: [] as { label: string; value: string; date: string; url?: string }[],
  /**
   * The founder block on the about page and the home page (TO FILL: photo in /public and a short bio in each language).
   * Hidden while photo or bio is missing. e.g. { photo: "/founder.webp", role: { fr: "Pilote de ligne…", en: "…" }, bio: { fr: "…", en: "…" } }
   */
  founder: null as { photo: string; role: Record<string, string>; bio: Record<string, string> } | null,
  /** profiles the company owns, for the Organization's sameAs (add X, YouTube, GitHub, Crunchbase… once they exist) */
  get sameAs(): string[] {
    return [this.social.linkedin, this.social.instagram, this.social.youtube, this.social.x, this.stores.appStoreUrl, this.stores.playStoreUrl].filter((u) => u && u !== "#");
  },
  /** where the account's data is hosted, said on the site only once confirmed (e.g. "eu"); null = not stated */
  dataRegion: null as "eu" | null,
  company: {
    legalName: "Geardown, nom commercial de Cyrille Boctor, entrepreneur individuel (EI)",
    legalNameEn: "Geardown, trade name of Cyrille Boctor, sole trader (entrepreneur individuel, EI)",
    address: "14 rue Maurice Bokanowski, 92600 Asnières-sur-Seine, France",
    registration: "RCS Nanterre 938 850 211",
    publisher: "Cyrille Boctor",
    /** site and server functions; the logbook database is a separate processor (see dataHost) */
    host: "Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA (vercel.com)",
    dataHost: "Supabase Inc., 970 Toa Payoh North #07-04, Singapour 318992 (supabase.com), sur des serveurs situés à Londres (Royaume-Uni)",
    dataHostEn: "Supabase Inc., 970 Toa Payoh North #07-04, Singapore 318992 (supabase.com), on servers located in London (United Kingdom)",
    /** consumer mediator (Code de la consommation, art. L612-1): name, address and website once joined */
    mediator: "[Médiateur de la consommation — nom, adresse, site]",
  },
};

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const MAP_STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://demotiles.maplibre.org/style.json";
export const isCloudEnabled = () => !!SUPABASE_URL && !!SUPABASE_ANON_KEY;
