/**
 * Import pages (/import/<slug> in English, /importer/<slug> in French): how to bring a logbook from another app into
 * Geardown. What each page says about a file comes from Geardown's own reader (packages/core/src/importFormats.ts):
 * never describe another app's menus or features here, only the file it exports as Geardown reads it.
 * Spanish and German texts are in imports-intl.ts.
 */
import { IMPORT_INDEX_INTL, IMPORT_STEPS_INTL, IMPORT_TEXT, importFaq } from "./imports-intl";

type Body = { title: string; description: string; intro: string; file: string[]; faq: { q: string; a: string }[] };
export type ImportPage = { slug: string; app: string; vs?: string; en: Body; fr: Body; es: Body; de: Body };

const commonFaq = (app: string) => ({
  en: [
    { q: `Do I lose anything when I leave ${app}?`, a: `Your ${app} file stays as it is: Geardown only reads a copy. Keep the export as an archive. Before saving, Geardown shows the totals of the file next to the totals it will record, column by column, and lists every row it left out with the reason.` },
    { q: "Can I try the import before paying?", a: "Yes. The import works during the 30-day free trial, without a card. If your totals do not match, you have paid nothing. CSV and Excel files are read with every plan." },
    { q: "What if my file is not read correctly?", a: "You can choose each column yourself before importing. If the file still does not read, send it to contact@geardown.app and we will add its layout." },
    { q: "Will I get duplicates if I import twice?", a: "No. Flights already in your logbook (same day, airports and off-block time, or same day, airports and total) are left out and counted on the check screen, as are rows that appear twice in the file." },
  ],
  fr: [
    { q: `Est-ce que je perds quelque chose en quittant ${app} ?`, a: `Votre fichier ${app} reste intact : Geardown n'en lit qu'une copie. Gardez l'export comme archive. Avant d'enregistrer, Geardown affiche les totaux du fichier à côté de ceux qu'il va enregistrer, colonne par colonne, et liste chaque ligne écartée avec sa raison.` },
    { q: "Puis-je essayer l'import avant de payer ?", a: "Oui. L'import fonctionne pendant l'essai gratuit de 30 jours, sans carte. Si vos totaux ne correspondent pas, vous n'avez rien payé. Les fichiers CSV et Excel sont lus avec toutes les offres." },
    { q: "Et si mon fichier est mal lu ?", a: "Vous pouvez choisir chaque colonne vous-même avant d'importer. Si le fichier ne passe toujours pas, envoyez-le à contact@geardown.app et nous ajouterons son format." },
    { q: "Aurai-je des doublons si j'importe deux fois ?", a: "Non. Les vols déjà présents dans votre carnet (même jour, mêmes aérodromes et même heure de départ, ou même jour, mêmes aérodromes et même total) sont écartés et comptés sur l'écran de vérification, comme les lignes en double dans le fichier." },
  ],
});

function page(slug: string, app: string, en: Omit<Body, "faq">, fr: Omit<Body, "faq">, vs?: string): ImportPage {
  const f = commonFaq(app);
  const intl = (l: "es" | "de"): Body => ({ ...IMPORT_TEXT[l][slug]!, faq: importFaq[l](app) });
  return { slug, app, vs, en: { ...en, faq: f.en }, fr: { ...fr, faq: f.fr }, es: intl("es"), de: intl("de") };
}

export const IMPORT_PAGES: ImportPage[] = [
  page(
    "foreflight",
    "ForeFlight",
    {
      title: "Import your ForeFlight logbook into Geardown",
      description: "Move your ForeFlight logbook to Geardown: drop the CSV export, aircraft types are matched from its aircraft table, and you check every total before saving.",
      intro: "ForeFlight exports its logbook as one CSV file. Geardown reads it as it is, aircraft included, and shows you the totals before anything is saved.",
      file: [
        "A ForeFlight logbook export holds two tables in one CSV file: an aircraft table, then a flights table. Geardown recognises the file, reads the flights table, and takes each flight's aircraft type from the aircraft table (type code, or model when there is no type code).",
        "The usual columns are then detected: date, departure and arrival airports, clock times, total time, PIC, SIC, night, instrument, landings and remarks.",
      ],
    },
    {
      title: "Importer votre carnet ForeFlight dans Geardown",
      description: "Passez de ForeFlight à Geardown : déposez l'export CSV, les types d'avion sont repris de sa table des appareils, et vous vérifiez chaque total avant d'enregistrer.",
      intro: "ForeFlight exporte son carnet en un seul fichier CSV. Geardown le lit tel quel, appareils compris, et vous montre les totaux avant d'enregistrer quoi que ce soit.",
      file: [
        "Un export de carnet ForeFlight contient deux tables dans un même fichier CSV : une table des appareils, puis une table des vols. Geardown reconnaît le fichier, lit la table des vols et reprend le type de chaque appareil dans la table des appareils (code de type, ou modèle à défaut).",
        "Les colonnes habituelles sont ensuite détectées : date, aérodromes de départ et d'arrivée, heures, temps total, CDB, copilote, nuit, IFR, atterrissages et remarques.",
      ],
    },
    "foreflight",
  ),
  page(
    "logten-pro",
    "LogTen Pro",
    {
      title: "Import your LogTen Pro logbook into Geardown",
      description: "Move your LogTen Pro logbook to Geardown: drop the tab-separated export, its column names are read as they are, and you check every total before saving.",
      intro: "LogTen Pro exports a tab-separated text file. Geardown recognises its column names and shows you the totals before anything is saved.",
      file: [
        "LogTen names its export columns with a prefix: flight_flightDate, flight_from, flight_to, flight_totalTime, aircraft_aircraftID… Geardown recognises the file from these names, drops the prefixes and detects each column.",
        "A CSV export works the same way. Times written as hours and minutes or as decimal hours are both read.",
      ],
    },
    {
      title: "Importer votre carnet LogTen Pro dans Geardown",
      description: "Passez de LogTen Pro à Geardown : déposez l'export en texte tabulé, ses noms de colonnes sont lus tels quels, et vous vérifiez chaque total avant d'enregistrer.",
      intro: "LogTen Pro exporte un fichier texte tabulé. Geardown reconnaît ses noms de colonnes et vous montre les totaux avant d'enregistrer quoi que ce soit.",
      file: [
        "LogTen nomme les colonnes de son export avec un préfixe : flight_flightDate, flight_from, flight_to, flight_totalTime, aircraft_aircraftID… Geardown reconnaît le fichier à ces noms, retire les préfixes et détecte chaque colonne.",
        "Un export CSV fonctionne de la même façon. Les temps en heures:minutes comme en heures décimales sont lus.",
      ],
    },
    "logten-pro",
  ),
  page(
    "mccpilotlog",
    "mccPILOTLOG",
    {
      title: "Import your mccPILOTLOG logbook into Geardown",
      description: "Move your mccPILOTLOG logbook to Geardown: drop the CSV or Excel export, its columns are recognised, and you check every total before saving.",
      intro: "mccPILOTLOG exports a plain table. Geardown recognises its column names and shows you the totals before anything is saved.",
      file: [
        "Export your logbook from mccPILOTLOG as CSV or Excel. Geardown recognises the mccPILOTLOG column names and detects date, airports, clock times, total, function times (PIC, PICUS, co-pilot, dual, instructor), night, IFR and landings.",
        "Title lines above the header row are skipped: the first row that looks like column names is taken as the header.",
      ],
    },
    {
      title: "Importer votre carnet mccPILOTLOG dans Geardown",
      description: "Passez de mccPILOTLOG à Geardown : déposez l'export CSV ou Excel, ses colonnes sont reconnues, et vous vérifiez chaque total avant d'enregistrer.",
      intro: "mccPILOTLOG exporte un tableau simple. Geardown reconnaît ses noms de colonnes et vous montre les totaux avant d'enregistrer quoi que ce soit.",
      file: [
        "Exportez votre carnet depuis mccPILOTLOG en CSV ou en Excel. Geardown reconnaît les noms de colonnes de mccPILOTLOG et détecte la date, les aérodromes, les heures, le total, les temps de fonction (CDB, PICUS, copilote, double commande, instructeur), la nuit, l'IFR et les atterrissages.",
        "Les lignes de titre au-dessus de l'en-tête sont ignorées : la première ligne qui ressemble à des noms de colonnes sert d'en-tête.",
      ],
    },
    "crewlounge-pilotlog",
  ),
  page(
    "flylog",
    "Flylog",
    {
      title: "Import your Flylog logbook into Geardown",
      description: "Move your Flylog logbook to Geardown: drop the export file, block times and durations are recognised, and you check every total before saving.",
      intro: "Flylog exports a plain table with block times and durations. Geardown recognises it and shows you the totals before anything is saved.",
      file: [
        "Geardown recognises a Flylog export from its column names (block start, block duration…) and detects date, airports, clock times, total and function times.",
        "Each row Geardown cannot read is listed with its reason on the check screen, so you see exactly what was left out.",
      ],
    },
    {
      title: "Importer votre carnet Flylog dans Geardown",
      description: "Passez de Flylog à Geardown : déposez le fichier exporté, les heures bloc et les durées sont reconnues, et vous vérifiez chaque total avant d'enregistrer.",
      intro: "Flylog exporte un tableau simple avec heures bloc et durées. Geardown le reconnaît et vous montre les totaux avant d'enregistrer quoi que ce soit.",
      file: [
        "Geardown reconnaît un export Flylog à ses noms de colonnes (début bloc, durée bloc…) et détecte la date, les aérodromes, les heures, le total et les temps de fonction.",
        "Chaque ligne que Geardown ne peut pas lire est listée avec sa raison sur l'écran de vérification : vous voyez exactement ce qui a été écarté.",
      ],
    },
  ),
  page(
    "crewlounge",
    "CrewLounge PILOTLOG",
    {
      title: "Import your CrewLounge PILOTLOG logbook into Geardown",
      description: "Move your CrewLounge PILOTLOG logbook to Geardown: drop the CSV or Excel export, its columns are recognised, and you check every total before saving.",
      intro: "CrewLounge PILOTLOG exports a plain table. Geardown recognises its column names and shows you the totals before anything is saved.",
      file: [
        "Geardown recognises a CrewLounge export from its column names (PILOTLOG_DATE, IS_PREVEXP…) and detects date, airports, clock times, total, function times, night, IFR and landings.",
        "Times written as hours and minutes or as decimal hours are both read.",
      ],
    },
    {
      title: "Importer votre carnet CrewLounge PILOTLOG dans Geardown",
      description: "Passez de CrewLounge PILOTLOG à Geardown : déposez l'export CSV ou Excel, ses colonnes sont reconnues, et vous vérifiez chaque total avant d'enregistrer.",
      intro: "CrewLounge PILOTLOG exporte un tableau simple. Geardown reconnaît ses noms de colonnes et vous montre les totaux avant d'enregistrer quoi que ce soit.",
      file: [
        "Geardown reconnaît un export CrewLounge à ses noms de colonnes (PILOTLOG_DATE, IS_PREVEXP…) et détecte la date, les aérodromes, les heures, le total, les temps de fonction, la nuit, l'IFR et les atterrissages.",
        "Les temps en heures:minutes comme en heures décimales sont lus.",
      ],
    },
    "crewlounge-pilotlog",
  ),
  page(
    "myflightbook",
    "MyFlightbook",
    {
      title: "Import your MyFlightbook logbook into Geardown",
      description: "Move your MyFlightbook logbook to Geardown: drop the CSV export, the route column is split into departure and arrival, and you check every total before saving.",
      intro: "MyFlightbook exports a CSV file with a single route column. Geardown splits it into departure and arrival and shows you the totals before anything is saved.",
      file: [
        "Geardown recognises a MyFlightbook export from its columns (Category/Class, Tail Number…). When the airports are in one Route column (\"KPAO KSQL\" or \"KPAO-KSQL\"), the first airport becomes the departure and the last one the arrival.",
        "Total, PIC, SIC, dual, CFI, night, IMC, cross-country and landings are then detected.",
      ],
    },
    {
      title: "Importer votre carnet MyFlightbook dans Geardown",
      description: "Passez de MyFlightbook à Geardown : déposez l'export CSV, la colonne de route est séparée en départ et arrivée, et vous vérifiez chaque total avant d'enregistrer.",
      intro: "MyFlightbook exporte un fichier CSV avec une seule colonne de route. Geardown la sépare en départ et arrivée et vous montre les totaux avant d'enregistrer quoi que ce soit.",
      file: [
        "Geardown reconnaît un export MyFlightbook à ses colonnes (Category/Class, Tail Number…). Quand les aérodromes sont dans une seule colonne Route (« LFPB LFMN » ou « LFPB-LFMN »), le premier devient le départ et le dernier l'arrivée.",
        "Le total, le CDB, le copilote, la double commande, l'instruction, la nuit, l'IMC, la navigation et les atterrissages sont ensuite détectés.",
      ],
    },
    "myflightbook",
  ),
  page(
    "safelog",
    "Safelog",
    {
      title: "Import your Safelog logbook into Geardown",
      description: "Move your Safelog logbook to Geardown: day, night, single and multi-engine columns are added up per function, and you check every total before saving.",
      intro: "Safelog's EASA layout splits each function time into day and night, single and multi-engine. Geardown adds the parts back up and shows you the totals before anything is saved.",
      file: [
        "In a Safelog export, a column such as \"Night Multi-Engine (ME) Co-Pilot\" holds only one part of the co-pilot time. Geardown adds the day, night, single and multi-engine parts into one column per function (PIC, PICUS, dual, co-pilot), works out the night time from the night columns, and drops the split columns so no single part is read as the whole.",
        "Day and night takeoffs and landings are detected as well.",
      ],
    },
    {
      title: "Importer votre carnet Safelog dans Geardown",
      description: "Passez de Safelog à Geardown : les colonnes jour, nuit, monomoteur et multimoteur sont additionnées par fonction, et vous vérifiez chaque total avant d'enregistrer.",
      intro: "La présentation EASA de Safelog découpe chaque temps de fonction en jour et nuit, monomoteur et multimoteur. Geardown additionne les parts et vous montre les totaux avant d'enregistrer quoi que ce soit.",
      file: [
        "Dans un export Safelog, une colonne comme « Night Multi-Engine (ME) Co-Pilot » ne contient qu'une partie du temps copilote. Geardown additionne les parts jour, nuit, monomoteur et multimoteur en une colonne par fonction (CDB, PICUS, double commande, copilote), calcule la nuit à partir des colonnes de nuit, et retire les colonnes découpées pour qu'aucune part ne soit lue comme le tout.",
        "Les décollages et atterrissages de jour et de nuit sont aussi détectés.",
      ],
    },
    "safelog",
  ),
  page(
    "logbook-pro",
    "Logbook Pro",
    {
      title: "Import your Logbook Pro logbook into Geardown",
      description: "Move your Logbook Pro logbook to Geardown: drop the CSV or Excel export, columns are detected, and you check every total before saving.",
      intro: "Logbook Pro exports a plain table. Geardown detects its columns and shows you the totals before anything is saved.",
      file: [
        "Export your logbook as CSV or Excel. Geardown finds the header row (title lines above it are skipped) and detects date, airports or route, clock times, total, function times, night, instrument and landings.",
        "Times written as hours and minutes or as decimal hours are both read.",
      ],
    },
    {
      title: "Importer votre carnet Logbook Pro dans Geardown",
      description: "Passez de Logbook Pro à Geardown : déposez l'export CSV ou Excel, les colonnes sont détectées, et vous vérifiez chaque total avant d'enregistrer.",
      intro: "Logbook Pro exporte un tableau simple. Geardown détecte ses colonnes et vous montre les totaux avant d'enregistrer quoi que ce soit.",
      file: [
        "Exportez votre carnet en CSV ou en Excel. Geardown trouve la ligne d'en-tête (les lignes de titre au-dessus sont ignorées) et détecte la date, les aérodromes ou la route, les heures, le total, les temps de fonction, la nuit, l'IFR et les atterrissages.",
        "Les temps en heures:minutes comme en heures décimales sont lus.",
      ],
    },
  ),
  page(
    "apdl",
    "APDL",
    {
      title: "Import your APDL logbook into Geardown",
      description: "Move your APDL logbook to Geardown: drop the CSV or Excel export, its columns are recognised, and you check every total before saving.",
      intro: "APDL exports a plain table. Geardown recognises its columns and shows you the totals before anything is saved.",
      file: [
        "Export your logbook as CSV or Excel. Geardown recognises the APDL column names and detects date, airports, clock times, total, function times, night, IFR and landings.",
        "Title lines above the header row are skipped.",
      ],
    },
    {
      title: "Importer votre carnet APDL dans Geardown",
      description: "Passez d'APDL à Geardown : déposez l'export CSV ou Excel, ses colonnes sont reconnues, et vous vérifiez chaque total avant d'enregistrer.",
      intro: "APDL exporte un tableau simple. Geardown reconnaît ses colonnes et vous montre les totaux avant d'enregistrer quoi que ce soit.",
      file: [
        "Exportez votre carnet en CSV ou en Excel. Geardown reconnaît les noms de colonnes d'APDL et détecte la date, les aérodromes, les heures, le total, les temps de fonction, la nuit, l'IFR et les atterrissages.",
        "Les lignes de titre au-dessus de l'en-tête sont ignorées.",
      ],
    },
  ),
];

/** The steps in Geardown, the same for every app. */
export const IMPORT_STEPS = {
  ...IMPORT_STEPS_INTL,
  en: {
    title: "The import, step by step",
    steps: [
      "Export your whole logbook from the other app as a CSV, tab-separated text or Excel (.xlsx) file.",
      "In Geardown, open Logbook › Import (on the web or in the iPhone app) and drop the file.",
      "Geardown names the app it recognised and detects the columns. Check the preview, and change a column if needed.",
      "Check your totals: the file's totals next to what Geardown will record, column by column, with each difference row by row and each row left out with its reason.",
      "Import. Flights already in your logbook are left out, so you can import again without duplicates.",
    ],
    fileTitle: "What Geardown does with this file",
    others: "Other apps",
    vs: "Full comparison",
    cta: "Try it free for 30 days",
  },
  fr: {
    title: "L'import, étape par étape",
    steps: [
      "Exportez tout votre carnet depuis l'autre app en fichier CSV, texte tabulé ou Excel (.xlsx).",
      "Dans Geardown, ouvrez Carnet › Importer (sur le web ou dans l'app iPhone) et déposez le fichier.",
      "Geardown nomme l'app qu'il a reconnue et détecte les colonnes. Vérifiez l'aperçu et corrigez une colonne si besoin.",
      "Vérifiez vos totaux : les totaux du fichier à côté de ce que Geardown va enregistrer, colonne par colonne, avec chaque écart ligne par ligne et chaque ligne écartée avec sa raison.",
      "Importez. Les vols déjà présents dans votre carnet sont écartés : vous pouvez réimporter sans créer de doublons.",
    ],
    fileTitle: "Ce que Geardown fait de ce fichier",
    others: "Autres apps",
    vs: "Comparatif complet",
    cta: "Essayer 30 jours gratuitement",
  },
};

export const IMPORT_INDEX = {
  ...IMPORT_INDEX_INTL,
  en: {
    title: "Import your logbook from another app",
    description: "Bring your logbook to Geardown from ForeFlight, LogTen Pro, mccPILOTLOG, Flylog, CrewLounge, MyFlightbook, Safelog and more, with every total checked before saving.",
    intro: "Geardown reads the exports of the main logbook apps, any CSV or Excel logbook, airline PDF statements and photos of paper logbook pages. Pick your app to see how its file is read.",
    other: "Another app, a spreadsheet or a paper logbook? Any CSV or Excel file with one flight per row can be imported: you choose the columns Geardown did not recognise. Airline PDF statements (most formats) and photographed logbook pages (in beta) are read with the Max plan.",
  },
  fr: {
    title: "Importer votre carnet depuis une autre app",
    description: "Reprenez votre carnet dans Geardown depuis ForeFlight, LogTen Pro, mccPILOTLOG, CrewLounge, Safelog et d'autres, chaque total vérifié avant d'enregistrer.",
    intro: "Geardown lit les exports des principales apps de carnet de vol, tout carnet en CSV ou Excel, les relevés PDF et les photos de pages de carnet papier. Choisissez votre app pour voir comment son fichier est lu.",
    other: "Une autre app, un tableur ou un carnet papier ? Tout fichier CSV ou Excel avec un vol par ligne peut être importé : vous choisissez les colonnes que Geardown n'a pas reconnues. Les relevés PDF de compagnie (la plupart des formats) et les pages de carnet photographiées (en bêta) sont lus avec l'offre Max.",
  },
};
