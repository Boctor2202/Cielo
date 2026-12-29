// Geardown's App Store page through Apple's API: the description (French and English) with the links to the terms
// and the privacy policy that subscriptions require, the privacy policy URL, and the support URL.
// Texts: apps/mobile/store/appstore/listing.md (copied below) and review-notes.md (read as is). Safe to run again. Same App Store Connect key as subscriptions.mjs (ASC_KEY_ID, ASC_ISSUER_ID, ASC_PRIVATE_KEY).
// Run: node scripts/appstore/listing.mjs            (or --check to only show what is there)
import { createHash, createPrivateKey, sign } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BUNDLE_ID = "app.geardown.logbook";
const CHECK = process.argv.includes("--check");
const SHOTS = process.argv.includes("--screenshots");
/** the category, age rating and App Review notes, sent only when asked */
const SETUP = process.argv.includes("--setup");
/** the App Review notes alone (with --locale=none, nothing else is sent) */
const NOTES = process.argv.includes("--notes");
/** --locale=en-US: this language only, the others stay as they are */
const ONLY = process.argv.find((a) => a.startsWith("--locale="))?.slice(9);
const COPYRIGHT = "2026 Geardown";
/** the notes for App Review: the text kept in apps/mobile/store/appstore/review-notes.md (4,000 characters at most) */
const REVIEW_NOTES = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../apps/mobile/store/appstore/review-notes.md"), "utf8").trim();
if (REVIEW_NOTES.length > 4000) throw new Error(`review-notes.md is ${REVIEW_NOTES.length} characters: App Review takes 4,000 at most`);
const SHOT_DIR = join(dirname(fileURLToPath(import.meta.url)), "shots/final");
const SHOT_LOCALE = { "fr-FR": "fr", "en-US": "en" };

const TEXT = {
  "fr-FR": {
    name: "Geardown - Pilot Logbook",
    subtitle: "Carnet de vol, FTL et roster",
    keywords: "pilote,easa,dgac,faa,atpl,cpl,ppl,ifr,compagnie,équipage,commandant,copilote,instructeur,heures",
    privacyPolicyUrl: "https://geardown.app/fr/legal/confidentialite",
    supportUrl: "https://geardown.app/fr/contact",
    marketingUrl: "https://geardown.app/fr",
    promotionalText: "Nouveau : dix widgets pour l'écran d'accueil et l'écran verrouillé. Toutes les fonctions gratuites pendant 30 jours, sans carte.",
    whatsNew: `• Dix widgets : temps total, 90 derniers jours, prochain service, 7 prochains jours, heures FTL restantes, échéances, dernier vol, mois par mois et raccourcis
• Plusieurs existent aussi pour l'écran verrouillé
• Jour de vol : votre service sur l'écran verrouillé et dans la Dynamic Island, dès une heure avant la présentation (formule Max)
• Équipage : notez avec qui vous avez volé et retrouvez vos heures par collègue
• Statistiques : PIC, SIC, double commande et cross-country pour chaque type d'avion
• Avions : modifiez une fiche, avec sa photo
• L'import lit les exports MyFlightbook`,
    description: `Geardown est le carnet de vol électronique des pilotes de ligne, d'affaires et privés, des élèves et des instructeurs. Saisissez un vol en quelques secondes, gardez des totaux justes et soyez prêt pour votre prochain contrôle, entretien ou dossier de licence.

SAISIR PLUS VITE
• Un formulaire court, avec votre dernier avion et votre dernière fonction déjà remplis
• Tapez l'immatriculation : Geardown remplit les aéroports et les heures qu'il trouve
• « Je vole maintenant » : départ bloc, décollage, atterrissage et arrivée bloc notés d'un geste
• Temps de nuit, décollages et atterrissages calculés pour vous
• Fonctionne hors ligne et se synchronise avec geardown.app au retour du réseau

IMPORTER VOTRE HISTORIQUE
• Relevés de compagnie, exports d'autres apps de carnet et d'équipage, CSV et Excel
• Photos des pages de votre carnet papier (formule Max)
• Chaque vol est affiché pour vérification avant d'être enregistré

RESTER À JOUR
• Expérience récente : 3 décollages et atterrissages en 90 jours, prorogation SEP / MEP par l'expérience
• Licences, médical et qualifications avec rappels d'échéance
• Le premier jour où proroger sans raccourcir votre validité

SUR L'ÉCRAN D'ACCUEIL ET L'ÉCRAN VERROUILLÉ
• Dix widgets : temps total, expérience récente, échéances, dernier vol, heures par mois et raccourcis
• Prochain service, 7 prochains jours et heures FTL restantes avec la formule Max

EXPORTS ET SIGNATURES
• Exports PDF aux formats EASA, FAA, CASA, UK CAA et Transport Canada, plus CSV et Excel
• Vols signés par votre instructeur ou votre commandant, à l'écran ou par lien
• Modèles d'endossement de l'AC 61-65K de la FAA, et tableau du formulaire 8710-1 calculé depuis votre carnet

STATISTIQUES
• Totaux sur 28 jours, 90 jours et 12 mois, carte de vos routes, objectifs et badges
• Votre rétrospective de l'année

POUR LES PILOTES DE LIGNE ET D'AFFAIRES (FORMULE MAX)
• Roster depuis votre lien de calendrier ou un fichier .ics, CSV ou PDF : vos prochains services ouvrent l'onglet Activité
• Limites de temps de vol : les heures qu'il vous reste sous chaque limite et celle qui arrive en premier (EASA ORO.FTL, EU-OPS sous-partie Q). À titre indicatif : ne remplace pas les outils de votre exploitant
• Prébriefing : NOTAM classés par importance, météo et dégagements
• Conseils de sommeil et de fatigue en escale
• Escales : METAR et TAF, heure locale, hôtel et les meilleurs endroits autour
• Radar en direct et trace ADS-B de vos vols, là où la couverture le permet
• Audit automatique : chevauchements, doublons et heures incohérentes
• Roger, l'assistant intégré : interrogez votre carnet ou ajoutez un vol en une phrase
• Offres d'emploi pilote comparées à votre carnet, et un CV construit à partir de vos heures

VOS DONNÉES VOUS APPARTIENNENT
Exportez tout votre carnet à tout moment. Aucune publicité. Disponible en français, anglais, allemand et espagnol.

ESSAI GRATUIT ET ABONNEMENTS
Un nouveau compte donne accès à toutes les fonctions pendant 30 jours, gratuitement et sans carte. Choisissez ensuite Basic ou Max, au mois ou à l'année. Sans abonnement, votre carnet reste lisible et exportable.
Le paiement est débité de votre compte Apple à la confirmation de l'achat. L'abonnement se renouvelle automatiquement sauf annulation au moins 24 heures avant la fin de la période en cours ; gérez-le ou annulez-le dans les réglages de votre compte App Store.
Conditions : https://geardown.app/fr/legal/cgu
Confidentialité : https://geardown.app/fr/legal/confidentialite`,
  },
  "en-US": {
    name: "Geardown - Pilot Logbook",
    subtitle: "Flight log, FTL & crew roster",
    keywords: "easa,faa,casa,atpl,cpl,ppl,ifr,airline,aviation,hours,recency,captain,instructor,student,8710,notam",
    privacyPolicyUrl: "https://geardown.app/en/legal/privacy",
    supportUrl: "https://geardown.app/en/contact",
    marketingUrl: "https://geardown.app/en",
    promotionalText: "New: ten widgets for your Home Screen and Lock Screen. Try every feature free for 30 days, with no card.",
    whatsNew: `• Ten widgets: total time, last 90 days, next duty, next 7 days, FTL hours left, deadlines, last flight, month by month and shortcuts
• Several also come for the Lock Screen
• Flight day: your duty on the Lock Screen and in the Dynamic Island, from one hour before report (Max plan)
• Crew: note who you flew with and see your hours with each colleague
• Statistics: PIC, SIC, dual and cross-country for each aircraft type
• Aircraft: edit an aircraft's details, with its photo
• Imports read MyFlightbook exports`,
    description: `Geardown is the electronic pilot logbook for airline, business and private pilots, students and instructors. Log a flight in seconds, keep your totals right, and be ready for your next check, interview or licence application.

LOG FASTER
• A short flight form, with your last aircraft and function already filled in
• Type the registration: Geardown fills in the airports and times it can find
• "I'm flying now": stamp off-block, take-off, landing and on-block in one tap
• Night time, take-offs and landings worked out for you
• Works offline and syncs with geardown.app when you are back online

IMPORT YOUR HISTORY
• Airline statements, exports from other logbook and crew apps, CSV and Excel
• Photos of your paper logbook pages (Max plan)
• Every flight is shown for review before it is saved

STAY CURRENT
• Recency: 3 take-offs and landings in 90 days, SEP / MEP revalidation by experience
• Licences, medical and ratings with expiry reminders
• Know the first day you can revalidate without shortening your validity

ON YOUR HOME SCREEN AND LOCK SCREEN
• Ten widgets: total time, recency, deadlines, last flight, hours by month and shortcuts
• Next duty, next 7 days and FTL hours left with the Max plan

EXPORTS AND SIGNATURES
• PDF exports in EASA, FAA, CASA, UK CAA and Transport Canada layouts, plus CSV and Excel
• Flights signed by your instructor or captain, on screen or by link
• FAA AC 61-65K sample endorsements and the Form 8710-1 table, worked out from your logbook

STATISTICS
• Totals over 28 days, 90 days and 12 months, a map of your routes, goals and badges
• Your year in review

FOR AIRLINE AND BUSINESS PILOTS (MAX PLAN)
• Roster from your calendar link or an .ics, CSV or PDF file: your next duties open the Activity tab
• Flight time limitations: the hours left under each limit and the one you reach first (EASA ORO.FTL, EU-OPS Subpart Q). For guidance only: it does not replace your operator's tools
• Pre-briefing: NOTAMs ranked by importance, weather and alternates
• Sleep and fatigue advice on layovers
• Layovers: METAR and TAF, local time, hotel and the best places around
• Live radar and the ADS-B track of your flights, where coverage allows
• Automatic audit: overlaps, duplicates and inconsistent times
• Roger, the built-in assistant: ask about your logbook or add a flight in one sentence
• Pilot job offers matched against your logbook, and a CV built from your hours

YOUR DATA IS YOURS
Export your whole logbook at any time. No advertising. Available in English, French, German and Spanish.

FREE TRIAL AND SUBSCRIPTIONS
New accounts get every feature free for 30 days, with no card. Then choose Basic or Max, monthly or yearly. Without a subscription, your logbook stays readable and exportable.
Payment is charged to your Apple ID at confirmation of purchase. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the current period; manage or cancel them in your App Store account settings.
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
  for (const [locale, t] of Object.entries(TEXT).filter(([k]) => !ONLY || k === ONLY)) {
    const l = infoLocs.find((x) => x.attributes.locale === locale);
    log(`  ${locale}: name "${l?.attributes.name ?? "-"}", subtitle "${l?.attributes.subtitle ?? "-"}", privacy policy ${l?.attributes.privacyPolicyUrl ?? "none"}`);
    if (CHECK) continue;
    if (l) await api("PATCH", `/v1/appInfoLocalizations/${l.id}`, { data: { type: "appInfoLocalizations", id: l.id, attributes: { name: t.name, privacyPolicyUrl: t.privacyPolicyUrl, subtitle: t.subtitle } } });
    else await api("POST", "/v1/appInfoLocalizations", { data: { type: "appInfoLocalizations", attributes: { locale, name: app.attributes.name, privacyPolicyUrl: t.privacyPolicyUrl, subtitle: t.subtitle }, relationships: { appInfo: { data: { type: "appInfos", id: info.id } } } } });
    log(`  ${locale}: name "${t.name}", privacy policy and subtitle "${t.subtitle}" set`);
  }

  // description: on the iOS version being prepared
  const versions = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=10`)).data;
  for (const v of versions) log(`Version ${v.attributes.versionString}: ${v.attributes.appStoreState ?? v.attributes.appVersionState}`);
  const builds = await api("GET", `/v1/builds?filter[app]=${app.id}&sort=-uploadedDate&limit=3&include=preReleaseVersion`);
  for (const b of builds.data) {
    const v = builds.included?.find((x) => x.id === b.relationships.preReleaseVersion?.data?.id)?.attributes.version;
    log(`Build ${v} (${b.attributes.version}): ${b.attributes.processingState}, uploaded ${b.attributes.uploadedDate}, encryption ${b.attributes.usesNonExemptEncryption}`);
  }
  const create = process.argv.find((a) => a.startsWith("--create="))?.slice(9);
  if (create && !versions.some((v) => v.attributes.versionString === create || EDITABLE.has(v.attributes.appStoreState ?? v.attributes.appVersionState))) {
    // a draft: released by hand once approved
    const v = (await api("POST", "/v1/appStoreVersions", { data: { type: "appStoreVersions", attributes: { platform: "IOS", versionString: create, releaseType: "MANUAL" }, relationships: { app: { data: { type: "apps", id: app.id } } } } })).data;
    versions.push(v);
    log(`Version ${create}: created as a draft`);
  }
  const version = versions.find((v) => EDITABLE.has(v.attributes.appStoreState ?? v.attributes.appVersionState));
  if (version) {
    // every language of the version, also the ones this file holds no text for
    const all = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data;
    for (const l of all) {
      const i = infoLocs.find((x) => x.attributes.locale === l.attributes.locale)?.attributes;
      const sets = (await api("GET", `/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets`)).data.map((x) => x.attributes.screenshotDisplayType);
      log(`Language ${l.attributes.locale} (${l.id}): name "${i?.name}", subtitle "${i?.subtitle}", what's new ${l.attributes.whatsNew ? "set" : "EMPTY"}, keywords "${l.attributes.keywords ?? ""}", screenshots ${sets.join(", ") || "none"}, description starts "${(l.attributes.description ?? "").slice(0, 400).replaceAll("\n", " / ")}"`);
    }
    const chosen = (await api("GET", `/v1/appStoreVersions/${version.id}/build`).catch(() => null))?.data;
    log(`Build chosen for ${version.attributes.versionString}: ${chosen?.attributes.version ?? "none"}; release: ${version.attributes.releaseType}`);
  }
  if (!version) {
    log("No version open for editing: the description is set on the next version (create it in App Store Connect, then run again).");
    return;
  }
  const locs = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data;
  for (const [locale, t] of Object.entries(TEXT).filter(([k]) => !ONLY || k === ONLY)) {
    const l = locs.find((x) => x.attributes.locale === locale);
    log(`${locale}: keywords "${l?.attributes.keywords ?? ""}", promotional text "${l?.attributes.promotionalText ?? ""}", what's new "${l?.attributes.whatsNew ?? ""}"`);
    log(`\n${locale} current description (${l?.attributes.description?.length ?? 0} chars):\n${l?.attributes.description ?? "(none)"}\n`);
    if (CHECK) continue;
    const attributes = { description: t.description, keywords: t.keywords, supportUrl: l?.attributes.supportUrl || t.supportUrl, marketingUrl: l?.attributes.marketingUrl || t.marketingUrl, ...(t.promotionalText ? { promotionalText: t.promotionalText } : {}), ...(t.whatsNew ? { whatsNew: t.whatsNew } : {}) };
    if (l) await api("PATCH", `/v1/appStoreVersionLocalizations/${l.id}`, { data: { type: "appStoreVersionLocalizations", id: l.id, attributes } });
    else await api("POST", "/v1/appStoreVersionLocalizations", { data: { type: "appStoreVersionLocalizations", attributes: { locale, ...attributes }, relationships: { appStoreVersion: { data: { type: "appStoreVersions", id: version.id } } } } });
    log(`${locale}: description, keywords, support and marketing URLs set`);
  }
  if (!CHECK && (SETUP || NOTES)) await reviewSetup(app, info, version);
  if (!CHECK && SHOTS) await screenshots(version.id);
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
  if (SETUP) {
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
  }
  await step("App Review notes (demo account required)", async () => {
    const cur = await api("GET", `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`).catch(() => ({ data: null }));
    const attributes = { notes: REVIEW_NOTES, demoAccountRequired: true, demoAccountName: cur.data?.attributes.demoAccountName || "demo@geardown.app" };
    if (cur.data) await api("PATCH", `/v1/appStoreReviewDetails/${cur.data.id}`, { data: { type: "appStoreReviewDetails", id: cur.data.id, attributes } });
    else await api("POST", "/v1/appStoreReviewDetails", { data: { type: "appStoreReviewDetails", attributes, relationships: { appStoreVersion: { data: { type: "appStoreVersions", id: version.id } } } } });
    const saved = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreReviewDetail`)).data?.attributes;
    log(`review notes saved: ${saved?.notes === REVIEW_NOTES}, account ${saved?.demoAccountName}, password ${saved?.demoAccountPassword ? "set" : "MISSING"}`);
  });
}

/** The App Store screenshots, replacing what is there: iPhone 6.9"/6.7" (1290 × 2796) from shots/final/<fr|en>, iPad 13" (2064 × 2752) from shots/final/ipad/<fr|en>. */
async function screenshots(versionId) {
  await screenshotSet(versionId, "APP_IPHONE_67", SHOT_DIR);
  await screenshotSet(versionId, "APP_IPAD_PRO_3GEN_129", join(SHOT_DIR, "ipad"));
}
async function screenshotSet(versionId, display, from) {
  const locs = (await api("GET", `/v1/appStoreVersions/${versionId}/appStoreVersionLocalizations`)).data;
  for (const [locale, dir] of Object.entries(SHOT_LOCALE).filter(([k]) => !ONLY || k === ONLY)) {
    const loc = locs.find((l) => l.attributes.locale === locale);
    if (!loc) { log(`${locale}: no localization`); continue; }
    const sets = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/appScreenshotSets`)).data;
    let set = sets.find((x) => x.attributes.screenshotDisplayType === display);
    if (set) {
      for (const old of (await api("GET", `/v1/appScreenshotSets/${set.id}/appScreenshots`)).data) await api("DELETE", `/v1/appScreenshots/${old.id}`);
    } else {
      set = (await api("POST", "/v1/appScreenshotSets", { data: { type: "appScreenshotSets", attributes: { screenshotDisplayType: display }, relationships: { appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } } } } })).data;
    }
    const files = readdirSync(join(from, dir)).filter((f) => /\.(jpg|png)$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
    for (const f of files) {
      const buf = readFileSync(join(from, dir, f));
      const shot = (await api("POST", "/v1/appScreenshots", { data: { type: "appScreenshots", attributes: { fileName: `${dir}-${f}`, fileSize: buf.length }, relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } } } })).data;
      for (const op of shot.attributes.uploadOperations) {
        const headers = Object.fromEntries((op.requestHeaders ?? []).map((h) => [h.name, h.value]));
        const up = await fetch(op.url, { method: op.method, headers, body: buf.subarray(op.offset, op.offset + op.length) });
        if (!up.ok) throw new Error(`upload ${f}: ${up.status}`);
      }
      await api("PATCH", `/v1/appScreenshots/${shot.id}`, { data: { type: "appScreenshots", id: shot.id, attributes: { uploaded: true, sourceFileChecksum: createHash("md5").update(buf).digest("hex") } } });
    }
    log(`${locale} ${display}: ${files.length} screenshots uploaded`);
    await new Promise((r) => setTimeout(r, 15000));
    for (const x of (await api("GET", `/v1/appScreenshotSets/${set.id}/appScreenshots`)).data) log(`  ${x.attributes.fileName}: ${x.attributes.assetDeliveryState?.state} ${JSON.stringify(x.attributes.assetDeliveryState?.errors ?? [])}`);
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
