/**
 * Comparison pages (/vs/<slug>), in English and French (Spanish and German show the English text, like the blog).
 * Competitor facts come from their public pages as read in December 2026 (`checked`): TO VERIFY before each
 * update, and never state anything about a competitor that is not on its own public pages.
 */
type Row = { topic: string; geardown: string; them: string };
type Body = { title: string; description: string; intro: string; rows: Row[]; switchTitle: string; switchText: string[]; faq: { q: string; a: string }[]; note: string };
export type VsPage = { slug: string; competitor: string; checked: string; en: Body; fr: Body };

export const VS_PAGES: VsPage[] = [
  {
    slug: "logten-pro",
    competitor: "LogTen Pro",
    checked: "2026-12",
    en: {
      title: "Geardown vs LogTen Pro",
      description: "Geardown and LogTen Pro side by side: price, FTL limits (ORO.FTL, Subpart Q), roster import, and how to bring your LogTen logbook over.",
      intro: "LogTen Pro is the long-established career-pilot logbook on Apple devices. Geardown is a newer logbook built around EASA rules, with a web version and an iPhone app. Here is what differs, plainly.",
      rows: [
        { topic: "Entry price", geardown: "€39.99 a year (Basic), €89.99 a year (Max). 30-day free trial, no card.", them: "LogTen Basic $79.99 a year, LogTen Pro $129.99 a year." },
        { topic: "Where it runs", geardown: "iPhone app and any web browser (Mac, PC, Android phone), synced.", them: "iPhone, iPad, Apple Watch and Mac." },
        { topic: "FTL limits", geardown: "Max: indicative EASA ORO.FTL and EU-OPS Subpart Q (business aviation) calculation from your flights and roster.", them: "Check LogTen's own pages for the rule sets it covers." },
        { topic: "Roster import", geardown: "Max: iCal (.ics), CSV and roster PDFs (Leon, AIMS, Netline…), each sector checked by you before saving.", them: "Check LogTen's own pages for supported rosters." },
        { topic: "Logbook export", geardown: "PDF in EASA, UK, FAA, CASA and other layouts, with page totals; CSV and Excel.", them: "See LogTen's own pages." },
        { topic: "Logbook audit", geardown: "Max: 17 consistency checks on your logbook.", them: "See LogTen's own pages." },
      ],
      switchTitle: "Moving from LogTen Pro",
      switchText: [
        "Export your LogTen logbook as a tab-separated text or CSV file, then drop it on Geardown's import page (Logbook › Import). The columns are detected, and you check your totals before anything is imported.",
        "Do it during the 30-day trial: if your totals do not match, you have paid nothing. If a file does not read, send it to contact@geardown.app.",
      ],
      faq: [
        { q: "Can I bring my LogTen Pro logbook to Geardown?", a: "Yes. Export it from LogTen as tab-separated text or CSV and import it in Geardown (Logbook › Import). The columns are detected, then you compare the totals with LogTen before importing. You can do this during the free trial, before paying." },
        { q: "Will my Geardown export be accepted like my LogTen logbook?", a: "Geardown's PDF follows the paper-logbook layout of your authority (for EASA, the AMC1 FCL.050 columns), with page totals and your certification. The pilot remains responsible for the accuracy of the logbook, and Geardown does not claim the export is accepted or validated by an authority or an airline." },
        { q: "Is Geardown cheaper than LogTen Pro?", a: "Geardown Basic is €39.99 a year and Max €89.99 a year; LogTen lists Basic at $79.99 a year and Pro at $129.99 a year. Compare what each plan includes for the way you fly." },
      ],
      note: "LogTen Pro details come from its public pages, read in December 2026. Something changed? Tell us at contact@geardown.app and we will correct it.",
    },
    fr: {
      title: "Geardown ou LogTen Pro",
      description: "Geardown et LogTen Pro côte à côte : prix, limites FTL (ORO.FTL, Subpart Q), import du roster, et comment reprendre votre carnet LogTen.",
      intro: "LogTen Pro est le carnet de vol historique des pilotes professionnels sur les appareils Apple. Geardown est un carnet plus récent, construit autour des règles EASA, avec une version web et une app iPhone. Voici ce qui change, simplement.",
      rows: [
        { topic: "Prix d'entrée", geardown: "39,99 € par an (Basic), 89,99 € par an (Max). Essai gratuit 30 jours, sans carte.", them: "LogTen Basic 79,99 $ par an, LogTen Pro 129,99 $ par an." },
        { topic: "Où il fonctionne", geardown: "App iPhone et n'importe quel navigateur (Mac, PC, téléphone Android), synchronisés.", them: "iPhone, iPad, Apple Watch et Mac." },
        { topic: "Limites FTL", geardown: "Max : calcul indicatif EASA ORO.FTL et EU-OPS Subpart Q (aviation d'affaires) à partir de vos vols et de votre roster.", them: "Voir les pages de LogTen pour les réglementations couvertes." },
        { topic: "Import du roster", geardown: "Max : iCal (.ics), CSV et PDF de roster (Leon, AIMS, Netline…), chaque étape vérifiée par vous avant d'enregistrer.", them: "Voir les pages de LogTen pour les rosters pris en charge." },
        { topic: "Export du carnet", geardown: "PDF au format EASA, UK, FAA, CASA et d'autres, avec totaux de page ; CSV et Excel.", them: "Voir les pages de LogTen." },
        { topic: "Audit du carnet", geardown: "Max : 17 contrôles de cohérence sur votre carnet.", them: "Voir les pages de LogTen." },
      ],
      switchTitle: "Passer de LogTen Pro à Geardown",
      switchText: [
        "Exportez votre carnet LogTen en texte tabulé ou en CSV, puis déposez le fichier sur la page d'import de Geardown (Carnet › Importer). Les colonnes sont détectées, et vous vérifiez vos totaux avant que quoi que ce soit soit importé.",
        "Faites-le pendant l'essai de 30 jours : si vos totaux ne correspondent pas, vous n'avez rien payé. Si un fichier n'est pas lu, envoyez-le à contact@geardown.app.",
      ],
      faq: [
        { q: "Puis-je reprendre mon carnet LogTen Pro dans Geardown ?", a: "Oui. Exportez-le depuis LogTen en texte tabulé ou en CSV et importez-le dans Geardown (Carnet › Importer). Les colonnes sont détectées, puis vous comparez les totaux avec LogTen avant d'importer. Vous pouvez le faire pendant l'essai gratuit, avant de payer." },
        { q: "Mon export Geardown sera-t-il accepté comme mon carnet LogTen ?", a: "Le PDF de Geardown reprend la présentation du carnet papier de votre autorité (pour l'EASA, les colonnes de l'AMC1 FCL.050), avec les totaux de page et votre certification. Le pilote reste responsable de l'exactitude de son carnet, et Geardown ne prétend pas que l'export est accepté ou validé par une autorité ou une compagnie." },
        { q: "Geardown coûte-t-il moins cher que LogTen Pro ?", a: "Geardown Basic coûte 39,99 € par an et Max 89,99 € par an ; LogTen affiche Basic à 79,99 $ par an et Pro à 129,99 $ par an. Comparez ce que chaque formule contient pour votre façon de voler." },
      ],
      note: "Les informations sur LogTen Pro viennent de ses pages publiques, lues en décembre 2026. Quelque chose a changé ? Écrivez-nous à contact@geardown.app et nous corrigerons.",
    },
  },
  {
    slug: "flight-log",
    competitor: "Flight Log",
    checked: "2026-12",
    en: {
      title: "Geardown vs Flight Log",
      description: "Geardown and Flight Log side by side: roster PDF import, the 17-check logbook audit, free trial vs free flights, and how to switch.",
      intro: "Flight Log is an Apple logbook with EASA and FAA flight time limits, recency and medicals. Geardown covers the same ground for EASA pilots, with a web version and an iPhone app. Here is what differs, plainly.",
      rows: [
        { topic: "Trying it", geardown: "30-day free trial of everything, no card. Then €39.99 a year (Basic) or €89.99 a year (Max).", them: "Your first 30 flights are free, forever; Pro priced per App Store country; Crew Pro for airlines $299 a year." },
        { topic: "Roster import", geardown: "Max: roster PDFs (Leon, AIMS, Netline…), iCal (.ics) and CSV, each sector checked by you before saving.", them: "Calendar (.ics) import." },
        { topic: "Logbook audit", geardown: "Max: 17 consistency checks on your logbook.", them: "See Flight Log's own pages." },
        { topic: "Where it runs", geardown: "iPhone app and any web browser (Mac, PC, Android phone), synced.", them: "Apple devices; flights stored in your iCloud." },
        { topic: "FTL limits", geardown: "Max: indicative EASA ORO.FTL and EU-OPS Subpart Q (business aviation).", them: "EASA and FAA flight time limits." },
        { topic: "Logbook export", geardown: "PDF in EASA, UK, FAA, CASA and other layouts, with page totals; CSV and Excel.", them: "See Flight Log's own pages." },
      ],
      switchTitle: "Moving from Flight Log",
      switchText: [
        "Export your Flight Log logbook as CSV and drop it on Geardown's import page (Logbook › Import). The columns are detected, and you check your totals before anything is imported.",
        "Do it during the 30-day trial, with your own roster file too: if something does not match, you have paid nothing. If a file does not read, send it to contact@geardown.app.",
      ],
      faq: [
        { q: "Can I bring my Flight Log logbook to Geardown?", a: "Yes, from a CSV export: import it in Geardown (Logbook › Import), the columns are detected, then you compare the totals before importing. You can do this during the free trial, before paying." },
        { q: "Will my Geardown export be accepted by an examiner?", a: "Geardown's PDF follows the paper-logbook layout of your authority (for EASA, the AMC1 FCL.050 columns), with page totals and your certification. The pilot remains responsible for the accuracy of the logbook, and Geardown does not claim the export is accepted or validated by an authority or an airline." },
        { q: "Flight Log has free flights; why does Geardown have a trial instead?", a: "Geardown gives you every feature for 30 days without a card, so you can import your whole logbook and your roster and check them before deciding. After that it is €39.99 a year (Basic) or €89.99 a year (Max)." },
      ],
      note: "Flight Log details come from its public pages, read in December 2026. Something changed? Tell us at contact@geardown.app and we will correct it.",
    },
    fr: {
      title: "Geardown ou Flight Log",
      description: "Geardown et Flight Log côte à côte : import du roster en PDF, audit du carnet en 17 contrôles, essai gratuit ou vols gratuits, et comment changer.",
      intro: "Flight Log est un carnet de vol Apple avec les limites de temps de vol EASA et FAA, l'expérience récente et le médical. Geardown couvre le même terrain pour les pilotes EASA, avec une version web et une app iPhone. Voici ce qui change, simplement.",
      rows: [
        { topic: "Pour essayer", geardown: "Essai gratuit de tout pendant 30 jours, sans carte. Ensuite 39,99 € par an (Basic) ou 89,99 € par an (Max).", them: "Les 30 premiers vols gratuits, pour toujours ; Pro au prix de chaque pays de l'App Store ; Crew Pro pour les compagnies 299 $ par an." },
        { topic: "Import du roster", geardown: "Max : PDF de roster (Leon, AIMS, Netline…), iCal (.ics) et CSV, chaque étape vérifiée par vous avant d'enregistrer.", them: "Import de calendrier (.ics)." },
        { topic: "Audit du carnet", geardown: "Max : 17 contrôles de cohérence sur votre carnet.", them: "Voir les pages de Flight Log." },
        { topic: "Où il fonctionne", geardown: "App iPhone et n'importe quel navigateur (Mac, PC, téléphone Android), synchronisés.", them: "Appareils Apple ; vols stockés dans votre iCloud." },
        { topic: "Limites FTL", geardown: "Max : calcul indicatif EASA ORO.FTL et EU-OPS Subpart Q (aviation d'affaires).", them: "Limites de temps de vol EASA et FAA." },
        { topic: "Export du carnet", geardown: "PDF au format EASA, UK, FAA, CASA et d'autres, avec totaux de page ; CSV et Excel.", them: "Voir les pages de Flight Log." },
      ],
      switchTitle: "Passer de Flight Log à Geardown",
      switchText: [
        "Exportez votre carnet Flight Log en CSV et déposez-le sur la page d'import de Geardown (Carnet › Importer). Les colonnes sont détectées, et vous vérifiez vos totaux avant que quoi que ce soit soit importé.",
        "Faites-le pendant l'essai de 30 jours, avec votre propre fichier de roster aussi : si quelque chose ne correspond pas, vous n'avez rien payé. Si un fichier n'est pas lu, envoyez-le à contact@geardown.app.",
      ],
      faq: [
        { q: "Puis-je reprendre mon carnet Flight Log dans Geardown ?", a: "Oui, à partir d'un export CSV : importez-le dans Geardown (Carnet › Importer), les colonnes sont détectées, puis vous comparez les totaux avant d'importer. Vous pouvez le faire pendant l'essai gratuit, avant de payer." },
        { q: "Mon export Geardown sera-t-il accepté par un examinateur ?", a: "Le PDF de Geardown reprend la présentation du carnet papier de votre autorité (pour l'EASA, les colonnes de l'AMC1 FCL.050), avec les totaux de page et votre certification. Le pilote reste responsable de l'exactitude de son carnet, et Geardown ne prétend pas que l'export est accepté ou validé par une autorité ou une compagnie." },
        { q: "Flight Log offre des vols gratuits ; pourquoi Geardown propose-t-il un essai ?", a: "Geardown vous donne toutes les fonctions pendant 30 jours sans carte, pour importer tout votre carnet et votre roster et les vérifier avant de décider. Ensuite, c'est 39,99 € par an (Basic) ou 89,99 € par an (Max)." },
      ],
      note: "Les informations sur Flight Log viennent de ses pages publiques, lues en décembre 2026. Quelque chose a changé ? Écrivez-nous à contact@geardown.app et nous corrigerons.",
    },
  },
];
