// Geardown's App Store page through Apple's API: the description (French and English) with the links to the terms
// and the privacy policy that subscriptions require, the privacy policy URL, and the support URL.
// Safe to run again. Same App Store Connect key as subscriptions.mjs (ASC_KEY_ID, ASC_ISSUER_ID, ASC_PRIVATE_KEY).
// Run: node scripts/appstore/listing.mjs            (or --check to only show what is there)
import { createHash, createPrivateKey, sign } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BUNDLE_ID = "app.geardown.logbook";
const CHECK = process.argv.includes("--check");
const SHOTS = process.argv.includes("--screenshots");
const COPYRIGHT = "2026 Geardown";
const REVIEW_NOTES = `Geardown is an electronic logbook for professional pilots.

Demo account: the sign-in e-mail and password are in the fields above. It belongs to a fictional A320 first officer (Thomas Mercier) with one year of flights, licences and a medical already filled in. All data is fictional.

Subscriptions: the account has no subscription, so the logbook is read-only and the Max features are locked. To review the purchase, open More > Subscription and start the 7-day free trial of Basic or Max (sandbox). Everything unlocks at once.

Sign-in is by e-mail and password (no third-party login). Account deletion: More > Account > Delete my account (also in the web app settings).`;
const SHOT_DIR = join(dirname(fileURLToPath(import.meta.url)), "shots/final");
const SHOT_LOCALE = { "fr-FR": "fr", "en-US": "en" };

const TEXT = {
  "fr-FR": {
    subtitle: "Carnet de vol pilote EASA FAA",
    keywords: "carnet de vol,heures,ftl,roster,compagnie,atpl,cpl,ppl,équipage,commandant,copilote,instructeur",
    privacyPolicyUrl: "https://geardown.app/fr/legal/confidentialite",
    supportUrl: "https://geardown.app/fr/contact",
    marketingUrl: "https://geardown.app/fr",
    description: `Geardown est le carnet de vol électronique des pilotes de ligne, d'affaires et privés, des élèves et des instructeurs. Saisissez un vol en quelques secondes, gardez des totaux justes et soyez prêt pour votre prochain contrôle, entretien ou dossier de licence.

SAISIR PLUS VITE
• Tapez l'immatriculation : Geardown remplit l'avion, les aéroports et les heures qu'il trouve
• « Je vole maintenant » : cale, décollage, atterrissage et calage notés d'un geste, l'aéroport trouvé par GPS
• Fonctionne hors ligne, en vol ou en escale, et se synchronise avec geardown.app au retour du réseau

TOUT IMPORTER
• Relevés de compagnie (Air France EP4 et EP5 lus directement), exports d'apps de carnet et d'équipage (LogTen, Leon…), CSV et Excel
• Photos des pages de votre carnet papier
• Chaque vol est affiché pour vérification avant d'être enregistré

UN CARNET QUI SE VÉRIFIE
• Audit automatique : chevauchements, doublons, heures incohérentes, nuit supérieure au total, continuité rompue, chacun avec sa raison
• Expérience récente : 3 décollages et atterrissages en 90 jours, prorogation SEP / MEP par l'expérience
• Licences, médical et qualifications avec leurs échéances et rappels

EXPORTS ET OUTILS FAA
• Exports PDF aux formats EASA, FAA, CASA, UK CAA et Transport Canada, plus CSV et Excel
• Signature numérique des vols par votre instructeur ou commandant, à l'écran ou par lien
• Les 96 modèles d'endossement de l'AC 61-65K de la FAA, signés à l'écran ou par lien, et le tableau du formulaire 8710-1 calculé depuis votre carnet

POUR LES PILOTES DE LIGNE ET D'AFFAIRES (FORMULE MAX)
• Roster depuis votre lien de calendrier (iCloud, Google, Outlook, portails équipage) ou un fichier .ics / PDF
• Repos et limitations FTL indicatifs (EASA ORO.FTL, EU-OPS sous-partie Q) : une aide, qui ne remplace pas les outils de votre exploitant
• Prébriefing de chaque rotation : NOTAM classés par importance avec un titre en clair, météo, dégagements et carte des NOTAM
• Sommeil et fatigue en escale : quand dormir, sieste avant un service de nuit, jours de recalage, d'après votre base (rappels désactivés par défaut)
• Escales : METAR et TAF, heure locale, hôtel, contacts et les meilleurs endroits autour
• Radar en direct et trace ADS-B de vos vols
• Offres d'emploi pilote comparées à votre carnet, et un CV construit à partir de vos heures

VOS DONNÉES VOUS APPARTIENNENT
Exportez tout votre carnet à tout moment. Aucune publicité.

ABONNEMENTS
Geardown propose les formules Basic et Max, au mois ou à l'année, avec un essai gratuit. Le paiement est débité de votre identifiant Apple à la confirmation de l'achat. L'abonnement se renouvelle automatiquement sauf annulation au moins 24 heures avant la fin de la période en cours ; gérez-le ou annulez-le dans les réglages de votre compte App Store.
Conditions : https://geardown.app/fr/legal/cgu
Confidentialité : https://geardown.app/fr/legal/confidentialite`,
  },
  "en-US": {
    subtitle: "Pilot logbook EASA FAA CASA",
    keywords: "flight log,hours,ftl,roster,airline,atpl,cpl,ppl,aviation,crew,captain,first officer,instructor,8710",
    privacyPolicyUrl: "https://geardown.app/en/legal/privacy",
    supportUrl: "https://geardown.app/en/contact",
    marketingUrl: "https://geardown.app/en",
    description: `Geardown is the electronic logbook for airline, business and private pilots, students and instructors. Log a flight in seconds, keep your totals right, and be ready for your next check, interview or licence application.

LOG FASTER
• Type the registration: Geardown fills in the aircraft, airports and times it can find
• "I'm flying now": stamp off-block, take-off, landing and on-block in one tap, with the airport found by GPS
• Works offline, in flight or on a layover, and syncs with geardown.app when you're back online

IMPORT EVERYTHING
• Airline statements (Air France EP4 and EP5 read directly), exports from logbook and crew apps (LogTen, Leon…), CSV and Excel
• Photos of your paper logbook pages
• Every flight is shown for review before it is saved

A LOGBOOK THAT CHECKS ITSELF
• Automatic audit: overlaps, duplicates, inconsistent times, night time above total, broken continuity, each with its reason
• Recency: 3 take-offs and landings in 90 days, SEP / MEP revalidation by experience
• Licences, medical and ratings with their expiry dates and reminders

EXPORTS AND FAA TOOLS
• PDF exports in EASA, FAA, CASA, UK CAA and Transport Canada layouts, plus CSV and Excel
• Digital flight signature by your instructor or captain, on screen or by link
• The 96 sample endorsements of FAA AC 61-65K, signed on screen or by link, and the Form 8710-1 table worked out from your logbook

FOR AIRLINE AND BUSINESS PILOTS (MAX PLAN)
• Roster from your calendar link (iCloud, Google, Outlook, crew portals) or an .ics / PDF file
• Indicative rest and flight time limitations (EASA ORO.FTL, EU-OPS Subpart Q): an aid, not a replacement for your operator's tools
• Pre-briefing for each trip: NOTAMs ranked by importance with a plain-language title, weather, alternates and a NOTAM map
• Sleep and fatigue on layovers: when to sleep, naps before night duties, days to readjust, from your base (reminders off by default)
• Layovers: METAR and TAF, local time, hotel, contacts and the best places around
• Live radar and the ADS-B track of your flights
• Pilot job offers matched against your logbook, and a CV built from your hours

YOUR DATA IS YOURS
Export your whole logbook at any time. No advertising.

SUBSCRIPTIONS
Geardown offers the Basic and Max plans, monthly or yearly, with a free trial. Payment is charged to your Apple ID at confirmation of purchase. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period; manage or cancel them in your App Store account settings.
Terms: https://geardown.app/en/legal/terms
Privacy: https://geardown.app/en/legal/privacy`,
  },
};

// ---------- API ----------
const env = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing ${k}`);
  return v;
};
const KEY_ID = env("ASC_KEY_ID");
const ISSUER = env("ASC_ISSUER_ID");
const PRIVATE_KEY = createPrivateKey(env("ASC_PRIVATE_KEY").replace(/\\n/g, "\n"));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: KEY_ID, typ: "JWT" });
  const body = b64({ iss: ISSUER, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: PRIVATE_KEY, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `${head}.${body}.${sig}`;
}
async function api(method, path, body) {
  const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
    method,
    headers: { Authorization: `Bearer ${jwt()}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${(json.errors ?? []).map((e) => `${e.code} ${e.detail ?? e.title}`).join("; ") || text}`);
  return json;
}
const log = (...a) => console.log(...a);
const EDITABLE = new Set(["PREPARE_FOR_SUBMISSION", "DEVELOPER_REJECTED", "REJECTED", "METADATA_REJECTED", "INVALID_BINARY", "WAITING_FOR_REVIEW"]);

async function main() {
  const [app] = (await api("GET", `/v1/apps?filter[bundleId]=${BUNDLE_ID}`)).data;
  log(`App: ${app.attributes.name} (${app.id}), primary locale ${app.attributes.primaryLocale}`);

  // privacy policy URL: on the app info being edited
  const infos = (await api("GET", `/v1/apps/${app.id}/appInfos`)).data;
  const info = infos.find((i) => !["READY_FOR_DISTRIBUTION", "READY_FOR_SALE"].includes(i.attributes.appStoreState ?? i.attributes.state)) ?? infos[0];
  log(`App info ${info.id}: ${info.attributes.appStoreState ?? info.attributes.state}`);
  const infoLocs = (await api("GET", `/v1/appInfos/${info.id}/appInfoLocalizations`)).data;
  for (const [locale, t] of Object.entries(TEXT)) {
    const l = infoLocs.find((x) => x.attributes.locale === locale);
    log(`  ${locale}: name "${l?.attributes.name ?? "-"}", privacy policy ${l?.attributes.privacyPolicyUrl ?? "none"}`);
    if (CHECK) continue;
    if (l) await api("PATCH", `/v1/appInfoLocalizations/${l.id}`, { data: { type: "appInfoLocalizations", id: l.id, attributes: { privacyPolicyUrl: t.privacyPolicyUrl, subtitle: t.subtitle } } });
    else await api("POST", "/v1/appInfoLocalizations", { data: { type: "appInfoLocalizations", attributes: { locale, name: app.attributes.name, privacyPolicyUrl: t.privacyPolicyUrl, subtitle: t.subtitle }, relationships: { appInfo: { data: { type: "appInfos", id: info.id } } } } });
    log(`  ${locale}: privacy policy and subtitle "${t.subtitle}" set`);
  }

  // description: on the iOS version being prepared
  const versions = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=10`)).data;
  for (const v of versions) log(`Version ${v.attributes.versionString}: ${v.attributes.appStoreState ?? v.attributes.appVersionState}`);
  const version = versions.find((v) => EDITABLE.has(v.attributes.appStoreState ?? v.attributes.appVersionState));
  if (!version) {
    log("No version open for editing: the description is set on the next version (create it in App Store Connect, then run again).");
    return;
  }
  const locs = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data;
  for (const [locale, t] of Object.entries(TEXT)) {
    const l = locs.find((x) => x.attributes.locale === locale);
    log(`\n${locale} current description (${l?.attributes.description?.length ?? 0} chars):\n${l?.attributes.description ?? "(none)"}\n`);
    if (CHECK) continue;
    const attributes = { description: t.description, keywords: t.keywords, supportUrl: l?.attributes.supportUrl || t.supportUrl, marketingUrl: l?.attributes.marketingUrl || t.marketingUrl };
    if (l) await api("PATCH", `/v1/appStoreVersionLocalizations/${l.id}`, { data: { type: "appStoreVersionLocalizations", id: l.id, attributes } });
    else await api("POST", "/v1/appStoreVersionLocalizations", { data: { type: "appStoreVersionLocalizations", attributes: { locale, ...attributes }, relationships: { appStoreVersion: { data: { type: "appStoreVersions", id: version.id } } } } });
    log(`${locale}: description, keywords, support and marketing URLs set`);
  }
  if (!CHECK) await reviewSetup(app, info, version);
  if (SHOTS) await screenshots(version.id);
}

/** Category, copyright, age rating (nothing objectionable: 4+) and the notes for App Review. */
async function reviewSetup(app, info, version) {
  const step = async (label, fn) => {
    try {
      await fn();
      log(`${label}: set`);
    } catch (e) {
      log(`${label}: ${e.message}`);
    }
  };
  await step("category Productivity / Travel", () =>
    api("PATCH", `/v1/appInfos/${info.id}`, { data: { type: "appInfos", id: info.id, relationships: { primaryCategory: { data: { type: "appCategories", id: "PRODUCTIVITY" } }, secondaryCategory: { data: { type: "appCategories", id: "TRAVEL" } } } } }),
  );
  await step(`copyright "${COPYRIGHT}"`, () => api("PATCH", `/v1/appStoreVersions/${version.id}`, { data: { type: "appStoreVersions", id: version.id, attributes: { copyright: COPYRIGHT } } }));
  await step("age rating 4+", async () => {
    const decl = (await api("GET", `/v1/appInfos/${info.id}/ageRatingDeclaration`)).data;
    const none = ["gunsOrOtherWeapons", "alcoholTobaccoOrDrugUseOrReferences", "contests", "gamblingSimulated", "horrorOrFearThemes", "matureOrSuggestiveThemes", "medicalOrTreatmentInformation", "profanityOrCrudeHumor", "sexualContentGraphicAndNudity", "sexualContentOrNudity", "violenceCartoonOrFantasy", "violenceRealistic", "violenceRealisticProlongedGraphicOrSadistic"];
    const attributes = Object.fromEntries(none.map((k) => [k, "NONE"]));
    Object.assign(attributes, {
      gambling: false, unrestrictedWebAccess: false, lootBox: false, ageAssurance: false, parentalControls: false,
      userGeneratedContent: false, messagingAndChat: false, socialMedia: false, advertising: false, healthOrWellnessTopics: false,
    });
    await api("PATCH", `/v1/ageRatingDeclarations/${decl.id}`, { data: { type: "ageRatingDeclarations", id: decl.id, attributes } });
  });
  await step("App Review notes (demo account required)", async () => {
    const cur = await api("GET", `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`).catch(() => ({ data: null }));
    const attributes = { notes: REVIEW_NOTES, demoAccountRequired: true, demoAccountName: cur.data?.attributes.demoAccountName || "demo@geardown.app" };
    if (cur.data) await api("PATCH", `/v1/appStoreReviewDetails/${cur.data.id}`, { data: { type: "appStoreReviewDetails", id: cur.data.id, attributes } });
    else await api("POST", "/v1/appStoreReviewDetails", { data: { type: "appStoreReviewDetails", attributes, relationships: { appStoreVersion: { data: { type: "appStoreVersions", id: version.id } } } } });
  });
}

/** The App Store screenshots (iPhone 6.9"/6.7", 1290 × 2796) from shots/final/<fr|en>/1..n.jpg, replacing what is there. */
async function screenshots(versionId) {
  const locs = (await api("GET", `/v1/appStoreVersions/${versionId}/appStoreVersionLocalizations`)).data;
  for (const [locale, dir] of Object.entries(SHOT_LOCALE)) {
    const loc = locs.find((l) => l.attributes.locale === locale);
    if (!loc) { log(`${locale}: no localization`); continue; }
    const sets = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/appScreenshotSets`)).data;
    let set = sets.find((x) => x.attributes.screenshotDisplayType === "APP_IPHONE_67");
    if (set) {
      for (const old of (await api("GET", `/v1/appScreenshotSets/${set.id}/appScreenshots`)).data) await api("DELETE", `/v1/appScreenshots/${old.id}`);
    } else {
      set = (await api("POST", "/v1/appScreenshotSets", { data: { type: "appScreenshotSets", attributes: { screenshotDisplayType: "APP_IPHONE_67" }, relationships: { appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } } } } })).data;
    }
    const files = readdirSync(join(SHOT_DIR, dir)).filter((f) => /\.(jpg|png)$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
    for (const f of files) {
      const buf = readFileSync(join(SHOT_DIR, dir, f));
      const shot = (await api("POST", "/v1/appScreenshots", { data: { type: "appScreenshots", attributes: { fileName: `${dir}-${f}`, fileSize: buf.length }, relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } } } })).data;
      for (const op of shot.attributes.uploadOperations) {
        const headers = Object.fromEntries((op.requestHeaders ?? []).map((h) => [h.name, h.value]));
        const up = await fetch(op.url, { method: op.method, headers, body: buf.subarray(op.offset, op.offset + op.length) });
        if (!up.ok) throw new Error(`upload ${f}: ${up.status}`);
      }
      await api("PATCH", `/v1/appScreenshots/${shot.id}`, { data: { type: "appScreenshots", id: shot.id, attributes: { uploaded: true, sourceFileChecksum: createHash("md5").update(buf).digest("hex") } } });
    }
    log(`${locale}: ${files.length} screenshots uploaded`);
    await new Promise((r) => setTimeout(r, 15000));
    for (const x of (await api("GET", `/v1/appScreenshotSets/${set.id}/appScreenshots`)).data) log(`  ${x.attributes.fileName}: ${x.attributes.assetDeliveryState?.state} ${JSON.stringify(x.attributes.assetDeliveryState?.errors ?? [])}`);
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
