/**
 * The address of an article in the languages other than French, when its own slug (the French address, and its key in
 * POSTS) is in French. The addresses used before redirect both ways (next.config.ts): never remove one.
 */
export const EN_SLUGS: Record<string, string> = {
  "meilleurs-carnets-de-vol-electroniques": "best-pilot-logbook-apps",
  "oro-ftl-limites-temps-de-vol": "easa-flight-time-limitations-oro-ftl",
  "carnet-de-vol-reglementation-pays": "pilot-logbook-requirements-by-country",
  "endossements-faa-ac-61-65": "faa-endorsements-ac-61-65k",
  "temps-de-vol-temps-bloc": "block-time-vs-flight-time",
  "pic-picus-copilote-carnet": "logging-pic-picus-sic-time",
  "nuit-coucher-soleil-crepuscule": "aviation-night-sunset-civil-twilight",
  "cinq-erreurs-carnet-de-vol": "five-pilot-logbook-mistakes",
  "temps-de-nuit-easa": "easa-night-time-logbook",
  "experience-recente-fcl-060": "fcl-060-recent-experience",
};

/** The slug of an article in this language. */
export const slugIn = (slug: string, locale: string) => (locale === "fr" ? slug : (EN_SLUGS[slug] ?? slug));

/** The article's key, from its slug in any language. */
export const slugKey = (slug: string) => Object.keys(EN_SLUGS).find((k) => EN_SLUGS[k] === slug) ?? slug;

/** The old addresses, and an address opened in the other language: straight to the right one. */
export const slugRedirects = () =>
  Object.entries(EN_SLUGS).flatMap(([fr, en]) => [
    { source: `/:locale(en|es|de)/blog/${fr}`, destination: `/:locale/blog/${en}`, permanent: true },
    { source: `/fr/blog/${en}`, destination: `/fr/blog/${fr}`, permanent: true },
  ]);
