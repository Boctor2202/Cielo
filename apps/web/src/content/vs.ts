/**
 * Comparison pages (/vs/<slug>), in English and French (Spanish and German texts in vs-intl.ts).
 * Competitor facts come from their public pages as read in December 2026 (`checked`): TO VERIFY before each
 * update, and never state anything about a competitor that is not on its own public pages.
 */
import { VS_INTL } from "./vs-intl";

type Row = { topic: string; geardown: string; them: string };
export type VsBody = { title: string; description: string; intro: string; rows: Row[]; switchTitle: string; switchText: string[]; faq: { q: string; a: string }[]; note: string };
export type VsPage = { slug: string; competitor: string; checked: string; en: VsBody; fr: VsBody };

const PAGES: VsPage[] = [
  {
    slug: "logten-pro",
    competitor: "LogTen Pro",
    checked: "2026-12",
    en: {
      title: "Geardown vs LogTen Pro",
      description: "Geardown and LogTen Pro side by side: price, FTL limits (ORO.FTL, Subpart Q), roster import, and how to bring your LogTen logbook over.",
      intro: "LogTen Pro is the long-established career-pilot logbook on Apple devices. Geardown is a newer logbook built around EASA rules, with a web version and an iPhone and iPad app. Here is what differs, plainly.",
      rows: [
        { topic: "Entry price", geardown: "€39.99 a year (Basic), €89.99 a year (Max). 30-day free trial, no card.", them: "LogTen Basic $79.99 a year, LogTen Pro $129.99 a year." },
        { topic: "Where it runs", geardown: "iPhone and iPad app, and any web browser (Mac, PC, Android phone), synced.", them: "iPhone, iPad, Apple Watch and Mac." },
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
      intro: "LogTen Pro est le carnet de vol historique des pilotes professionnels sur les appareils Apple. Geardown est un carnet plus récent, construit autour des règles EASA, avec une version web et une app iPhone et iPad. Voici ce qui change, simplement.",
      rows: [
        { topic: "Prix d'entrée", geardown: "39,99 € par an (Basic), 89,99 € par an (Max). Essai gratuit 30 jours, sans carte.", them: "LogTen Basic 79,99 $ par an, LogTen Pro 129,99 $ par an." },
        { topic: "Où il fonctionne", geardown: "App iPhone et iPad, et n'importe quel navigateur (Mac, PC, téléphone Android), synchronisés.", them: "iPhone, iPad, Apple Watch et Mac." },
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
      intro: "Flight Log is an Apple logbook with EASA and FAA flight time limits, recency and medicals. Geardown covers the same ground for EASA pilots, with a web version and an iPhone and iPad app. Here is what differs, plainly.",
      rows: [
        { topic: "Trying it", geardown: "30-day free trial of everything, no card. Then €39.99 a year (Basic) or €89.99 a year (Max).", them: "Your first 30 flights are free, forever; Pro priced per App Store country; Crew Pro for airlines $299 a year." },
        { topic: "Roster import", geardown: "Max: roster PDFs (Leon, AIMS, Netline…), iCal (.ics) and CSV, each sector checked by you before saving.", them: "Calendar (.ics) import." },
        { topic: "Logbook audit", geardown: "Max: 17 consistency checks on your logbook.", them: "See Flight Log's own pages." },
        { topic: "Where it runs", geardown: "iPhone and iPad app, and any web browser (Mac, PC, Android phone), synced.", them: "Apple devices; flights stored in your iCloud." },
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
      intro: "Flight Log est un carnet de vol Apple avec les limites de temps de vol EASA et FAA, l'expérience récente et le médical. Geardown couvre le même terrain pour les pilotes EASA, avec une version web et une app iPhone et iPad. Voici ce qui change, simplement.",
      rows: [
        { topic: "Pour essayer", geardown: "Essai gratuit de tout pendant 30 jours, sans carte. Ensuite 39,99 € par an (Basic) ou 89,99 € par an (Max).", them: "Les 30 premiers vols gratuits, pour toujours ; Pro au prix de chaque pays de l'App Store ; Crew Pro pour les compagnies 299 $ par an." },
        { topic: "Import du roster", geardown: "Max : PDF de roster (Leon, AIMS, Netline…), iCal (.ics) et CSV, chaque étape vérifiée par vous avant d'enregistrer.", them: "Import de calendrier (.ics)." },
        { topic: "Audit du carnet", geardown: "Max : 17 contrôles de cohérence sur votre carnet.", them: "Voir les pages de Flight Log." },
        { topic: "Où il fonctionne", geardown: "App iPhone et iPad, et n'importe quel navigateur (Mac, PC, téléphone Android), synchronisés.", them: "Appareils Apple ; vols stockés dans votre iCloud." },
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
  {
    slug: "crewlounge-pilotlog",
    competitor: "CrewLounge PILOTLOG",
    checked: "2026-12",
    en: {
      title: "Geardown vs CrewLounge PILOTLOG (mccPILOTLOG)",
      description: "Geardown and CrewLounge PILOTLOG (formerly mccPILOTLOG) side by side: platforms, roster import, FTL limits, export, and how to bring your logbook over.",
      intro: "CrewLounge PILOTLOG, the former mccPILOTLOG, is a long-standing pilot logbook from AvioBook, a Thales Group company, used by airplane and helicopter pilots. Geardown is a newer logbook built around EASA rules, with a web version and an iPhone and iPad app. Here is what differs, plainly.",
      rows: [
        { topic: "Entry price", geardown: "€39.99 a year (Basic), €89.99 a year (Max). 30-day free trial, no card.", them: "Each CrewLounge module (PILOTLOG, CONNECT, DOCS…) is priced separately: see crewlounge.aero/pricing." },
        { topic: "Where it runs", geardown: "iPhone and iPad app, and any web browser (Mac, PC, Android phone), synced.", them: "Any desktop and any phone, with native apps (crewlounge.aero)." },
        { topic: "Roster import", geardown: "Max: iCal (.ics), CSV and roster PDFs (Leon, AIMS, Netline…), each sector checked by you before saving. Included in Max, no extra app.", them: "Rosters come through CrewLounge CONNECT, a separate roster app for airline crews." },
        { topic: "FTL limits", geardown: "Max: indicative EASA ORO.FTL and EU-OPS Subpart Q (business aviation) calculation from your flights and roster.", them: "See CrewLounge's own pages." },
        { topic: "Logbook export", geardown: "PDF in EASA, UK, FAA, CASA and other layouts, with page totals; CSV and Excel.", them: "See CrewLounge's own pages for its print layouts." },
        { topic: "Pilot documents", geardown: "Licences, medical and ratings with expiry reminders; scanned documents stored with your account.", them: "CrewLounge DOCS, a separate document manager." },
      ],
      switchTitle: "Moving from CrewLounge PILOTLOG",
      switchText: [
        "Export your logbook from PILOTLOG as CSV or Excel and drop it on Geardown's import page (Logbook › Import). The mccPILOTLOG column names are recognised, and you check your totals before anything is saved.",
        "Do it during the 30-day trial: if your totals do not match, you have paid nothing. If a file does not read, send it to contact@geardown.app.",
      ],
      faq: [
        { q: "Is CrewLounge PILOTLOG the same as mccPILOTLOG?", a: "Yes, mccPILOTLOG is now called CrewLounge PILOTLOG, part of the CrewLounge suite published by AvioBook (Thales Group). Its CSV and Excel exports are read by Geardown's import." },
        { q: "Do I need a second app for my roster in Geardown?", a: "No. In Geardown Max, the roster import (iCal, CSV, roster PDF) is part of the logbook: the sectors you flew become flights you check before saving. With CrewLounge, rosters come through CONNECT, a separate app." },
        { q: "Can I try Geardown with my own PILOTLOG data?", a: "Yes. The 30-day trial needs no card: import your PILOTLOG export, compare the totals, and decide." },
      ],
      note: "CrewLounge PILOTLOG details come from crewlounge.aero, read in December 2026. Something changed? Tell us at contact@geardown.app and we will correct it.",
    },
    fr: {
      title: "Geardown ou CrewLounge PILOTLOG (mccPILOTLOG)",
      description: "Geardown et CrewLounge PILOTLOG (ex-mccPILOTLOG) côte à côte : plateformes, import du roster, limites FTL, export, et comment reprendre votre carnet.",
      intro: "CrewLounge PILOTLOG, l'ancien mccPILOTLOG, est un carnet de vol de longue date publié par AvioBook, une société du groupe Thales, utilisé par des pilotes d'avion et d'hélicoptère. Geardown est un carnet plus récent, construit autour des règles EASA, avec une version web et une app iPhone et iPad. Voici ce qui change, simplement.",
      rows: [
        { topic: "Prix d'entrée", geardown: "39,99 € par an (Basic), 89,99 € par an (Max). Essai gratuit 30 jours, sans carte.", them: "Chaque module CrewLounge (PILOTLOG, CONNECT, DOCS…) a son propre prix : voir crewlounge.aero/pricing." },
        { topic: "Où il fonctionne", geardown: "App iPhone et iPad, et n'importe quel navigateur (Mac, PC, téléphone Android), synchronisés.", them: "Tout ordinateur et tout téléphone, avec des apps natives (crewlounge.aero)." },
        { topic: "Import du roster", geardown: "Max : iCal (.ics), CSV et PDF de roster (Leon, AIMS, Netline…), chaque étape vérifiée par vous avant d'enregistrer. Inclus dans Max, sans autre app.", them: "Les rosters passent par CrewLounge CONNECT, une app de roster séparée pour les équipages." },
        { topic: "Limites FTL", geardown: "Max : calcul indicatif EASA ORO.FTL et EU-OPS Subpart Q (aviation d'affaires) à partir de vos vols et de votre roster.", them: "Voir les pages de CrewLounge." },
        { topic: "Export du carnet", geardown: "PDF au format EASA, UK, FAA, CASA et d'autres, avec totaux de page ; CSV et Excel.", them: "Voir les pages de CrewLounge pour ses formats d'impression." },
        { topic: "Documents du pilote", geardown: "Licences, médical et qualifications avec rappels d'échéance ; documents scannés rangés avec votre compte.", them: "CrewLounge DOCS, un gestionnaire de documents séparé." },
      ],
      switchTitle: "Passer de CrewLounge PILOTLOG à Geardown",
      switchText: [
        "Exportez votre carnet depuis PILOTLOG en CSV ou en Excel et déposez-le sur la page d'import de Geardown (Carnet › Importer). Les noms de colonnes de mccPILOTLOG sont reconnus, et vous vérifiez vos totaux avant d'enregistrer quoi que ce soit.",
        "Faites-le pendant l'essai de 30 jours : si vos totaux ne correspondent pas, vous n'avez rien payé. Si un fichier n'est pas lu, envoyez-le à contact@geardown.app.",
      ],
      faq: [
        { q: "CrewLounge PILOTLOG, c'est mccPILOTLOG ?", a: "Oui, mccPILOTLOG s'appelle désormais CrewLounge PILOTLOG, dans la suite CrewLounge publiée par AvioBook (groupe Thales). Ses exports CSV et Excel sont lus par l'import de Geardown." },
        { q: "Faut-il une deuxième app pour mon roster dans Geardown ?", a: "Non. Dans Geardown Max, l'import du roster (iCal, CSV, PDF de roster) fait partie du carnet : les étapes volées deviennent des vols que vous vérifiez avant d'enregistrer. Chez CrewLounge, les rosters passent par CONNECT, une app séparée." },
        { q: "Puis-je essayer Geardown avec mes données PILOTLOG ?", a: "Oui. L'essai de 30 jours se fait sans carte : importez votre export PILOTLOG, comparez les totaux, puis décidez." },
      ],
      note: "Les informations sur CrewLounge PILOTLOG viennent de crewlounge.aero, lues en décembre 2026. Quelque chose a changé ? Écrivez-nous à contact@geardown.app et nous corrigerons.",
    },
  },
  {
    slug: "safelog",
    competitor: "Safelog",
    checked: "2026-12",
    en: {
      title: "Geardown vs Safelog",
      description: "Geardown and Safelog side by side: price, platforms, roster import, FTL limits, export, and how to bring your Safelog logbook over.",
      intro: "Safelog, by Dauntless Software, is a pilot logbook that has been around for decades, on Windows, Mac, iPhone, iPad, Android and the web. Geardown is a newer logbook built around EASA rules, with a web version and an iPhone and iPad app. Here is what differs, plainly.",
      rows: [
        { topic: "Entry price", geardown: "€39.99 a year (Basic), €89.99 a year (Max). 30-day free trial, no card.", them: "$59.99 a year with automatic renewal ($69.99 without), up to $999.99 for a lifetime licence. Free trial account with limits." },
        { topic: "Where it runs", geardown: "iPhone and iPad app, and any web browser (Mac, PC, Android phone), synced.", them: "Windows, Mac, iPhone, iPad, Android and SafelogWeb, on one subscription." },
        { topic: "Roster import", geardown: "Max: iCal (.ics), CSV and roster PDFs (Leon, AIMS, Netline…), each sector checked by you before saving.", them: "Automated roster imports from over 500 airlines and rostering systems, per Safelog." },
        { topic: "FTL limits", geardown: "Max: indicative EASA ORO.FTL and EU-OPS Subpart Q (business aviation) calculation from your flights and roster.", them: "FAA currency analysis (Parts 91, 117, 121, 135); time-limit and custom-rule analysis where supported." },
        { topic: "Logbook export", geardown: "PDF in EASA, UK, FAA, CASA and other layouts, with page totals; CSV and Excel.", them: "Many paper-logbook styles (FAA, EASA, UK CAA, Canadian, Australian); PDF, CSV, Excel, Word, XML." },
        { topic: "Logbook audit", geardown: "Max: 17 consistency checks on your logbook.", them: "See Safelog's own pages." },
      ],
      switchTitle: "Moving from Safelog",
      switchText: [
        "Export your Safelog logbook as CSV or Excel and drop it on Geardown's import page (Logbook › Import). The columns are detected, and you check your totals before anything is saved.",
        "Do it during the 30-day trial: if your totals do not match, you have paid nothing. If a file does not read, send it to contact@geardown.app.",
      ],
      faq: [
        { q: "Is Geardown cheaper than Safelog?", a: "Geardown Basic is €39.99 a year and Max €89.99 a year; Safelog lists $59.99 a year with automatic renewal. Safelog covers more platforms (Windows, Android apps); Geardown runs on iPhone, iPad and in any browser." },
        { q: "Does Geardown work on Android like Safelog?", a: "Geardown has no Android app. The web version works in any browser, including on an Android phone, and syncs with the iPhone and iPad app." },
        { q: "Can I bring my Safelog logbook to Geardown?", a: "Yes: export it as CSV or Excel and import it in Geardown (Logbook › Import), then compare the totals before saving." },
      ],
      note: "Safelog details come from dauntless-soft.com, read in December 2026. Something changed? Tell us at contact@geardown.app and we will correct it.",
    },
    fr: {
      title: "Geardown ou Safelog",
      description: "Geardown et Safelog côte à côte : prix, plateformes, import du roster, limites FTL, export, et comment reprendre votre carnet Safelog.",
      intro: "Safelog, de Dauntless Software, est un carnet de vol qui existe depuis des décennies, sur Windows, Mac, iPhone, iPad, Android et le web. Geardown est un carnet plus récent, construit autour des règles EASA, avec une version web et une app iPhone et iPad. Voici ce qui change, simplement.",
      rows: [
        { topic: "Prix d'entrée", geardown: "39,99 € par an (Basic), 89,99 € par an (Max). Essai gratuit 30 jours, sans carte.", them: "59,99 $ par an avec renouvellement automatique (69,99 $ sans), jusqu'à 999,99 $ pour une licence à vie. Compte d'essai gratuit limité." },
        { topic: "Où il fonctionne", geardown: "App iPhone et iPad, et n'importe quel navigateur (Mac, PC, téléphone Android), synchronisés.", them: "Windows, Mac, iPhone, iPad, Android et SafelogWeb, avec un seul abonnement." },
        { topic: "Import du roster", geardown: "Max : iCal (.ics), CSV et PDF de roster (Leon, AIMS, Netline…), chaque étape vérifiée par vous avant d'enregistrer.", them: "Import automatique des rosters de plus de 500 compagnies et systèmes, selon Safelog." },
        { topic: "Limites FTL", geardown: "Max : calcul indicatif EASA ORO.FTL et EU-OPS Subpart Q (aviation d'affaires) à partir de vos vols et de votre roster.", them: "Analyse de l'expérience récente FAA (Parts 91, 117, 121, 135) ; limites de temps et règles personnalisées selon la plateforme." },
        { topic: "Export du carnet", geardown: "PDF au format EASA, UK, FAA, CASA et d'autres, avec totaux de page ; CSV et Excel.", them: "Nombreux formats de carnet papier (FAA, EASA, UK CAA, Canada, Australie) ; PDF, CSV, Excel, Word, XML." },
        { topic: "Audit du carnet", geardown: "Max : 17 contrôles de cohérence sur votre carnet.", them: "Voir les pages de Safelog." },
      ],
      switchTitle: "Passer de Safelog à Geardown",
      switchText: [
        "Exportez votre carnet Safelog en CSV ou en Excel et déposez-le sur la page d'import de Geardown (Carnet › Importer). Les colonnes sont détectées, et vous vérifiez vos totaux avant d'enregistrer quoi que ce soit.",
        "Faites-le pendant l'essai de 30 jours : si vos totaux ne correspondent pas, vous n'avez rien payé. Si un fichier n'est pas lu, envoyez-le à contact@geardown.app.",
      ],
      faq: [
        { q: "Geardown coûte-t-il moins cher que Safelog ?", a: "Geardown Basic coûte 39,99 € par an et Max 89,99 € par an ; Safelog affiche 59,99 $ par an avec renouvellement automatique. Safelog couvre plus de plateformes (apps Windows, Android) ; Geardown fonctionne sur iPhone, iPad et dans n'importe quel navigateur." },
        { q: "Geardown fonctionne-t-il sur Android comme Safelog ?", a: "Geardown n'a pas d'app Android. La version web marche dans n'importe quel navigateur, y compris sur un téléphone Android, et se synchronise avec l'app iPhone et iPad." },
        { q: "Puis-je reprendre mon carnet Safelog dans Geardown ?", a: "Oui : exportez-le en CSV ou en Excel et importez-le dans Geardown (Carnet › Importer), puis comparez les totaux avant d'enregistrer." },
      ],
      note: "Les informations sur Safelog viennent de dauntless-soft.com, lues en décembre 2026. Quelque chose a changé ? Écrivez-nous à contact@geardown.app et nous corrigerons.",
    },
  },
  {
    slug: "myflightbook",
    competitor: "MyFlightbook",
    checked: "2026-12",
    en: {
      title: "Geardown vs MyFlightbook",
      description: "Geardown and MyFlightbook side by side: price, platforms, roster import, FTL limits, export, and how to bring your MyFlightbook logbook over.",
      intro: "MyFlightbook is a free online pilot logbook, running since 2006, on the web, iPhone and Android. Geardown is a paid logbook built around EASA rules and airline flying, with a web version and an iPhone and iPad app. Here is what differs, plainly.",
      rows: [
        { topic: "Entry price", geardown: "€39.99 a year (Basic), €89.99 a year (Max). 30-day free trial, no card.", them: "Free. Some extras are a thank-you for a donation." },
        { topic: "Where it runs", geardown: "iPhone and iPad app, and any web browser (Mac, PC, Android phone), synced.", them: "Web, iPhone and Android." },
        { topic: "Roster import", geardown: "Max: iCal (.ics), CSV and roster PDFs (Leon, AIMS, Netline…), each sector checked by you before saving.", them: "Imports of scheduling exports (CrewTrac, RosterBuster, TASC, eCrew…) and direct import of upcoming flights from Flight Crew View, Leon and RosterBuster." },
        { topic: "FTL limits", geardown: "Max: indicative EASA ORO.FTL and EU-OPS Subpart Q (business aviation) calculation from your flights and roster.", them: "Currency for FAA, EASA, Canada, and FAR 117 rest periods." },
        { topic: "Logbook export", geardown: "PDF in EASA, UK, FAA, CASA and other layouts, with page totals; CSV and Excel.", them: "PDF with 16 print layouts; export of the logbook." },
        { topic: "Signatures and FAA", geardown: "Flight signatures; the 96 AC 61-65K endorsements; Form 8710-1 hours.", them: "Signed flights, endorsements, signature requests to instructors, 8710/IACRA." },
      ],
      switchTitle: "Moving from MyFlightbook",
      switchText: [
        "Download your MyFlightbook logbook as CSV (Logbook › Download) and drop it on Geardown's import page (Logbook › Import). The columns are detected, and you check your totals before anything is saved.",
        "Do it during the 30-day trial: if Geardown does not bring you more than a free logbook, you have paid nothing.",
      ],
      faq: [
        { q: "Why pay for Geardown when MyFlightbook is free?", a: "If a free logbook covers what you need, MyFlightbook is a good choice. Geardown is aimed at pilots who want EASA ORO.FTL or Subpart Q limits computed from their roster, roster PDFs read sector by sector, a logbook audit, and an EASA-layout PDF with page totals." },
        { q: "Can I bring my MyFlightbook logbook to Geardown?", a: "Yes: download it as CSV and import it in Geardown (Logbook › Import), then compare the totals before saving." },
        { q: "Does Geardown have an Android app like MyFlightbook?", a: "No. Geardown runs on iPhone, iPad and in any web browser, including on an Android phone." },
      ],
      note: "MyFlightbook details come from myflightbook.com, read in December 2026. Something changed? Tell us at contact@geardown.app and we will correct it.",
    },
    fr: {
      title: "Geardown ou MyFlightbook",
      description: "Geardown et MyFlightbook côte à côte : prix, plateformes, import du roster, limites FTL, export, et comment reprendre votre carnet MyFlightbook.",
      intro: "MyFlightbook est un carnet de vol en ligne gratuit, en service depuis 2006, sur le web, iPhone et Android. Geardown est un carnet payant construit autour des règles EASA et du vol en compagnie, avec une version web et une app iPhone et iPad. Voici ce qui change, simplement.",
      rows: [
        { topic: "Prix d'entrée", geardown: "39,99 € par an (Basic), 89,99 € par an (Max). Essai gratuit 30 jours, sans carte.", them: "Gratuit. Certaines options remercient un don." },
        { topic: "Où il fonctionne", geardown: "App iPhone et iPad, et n'importe quel navigateur (Mac, PC, téléphone Android), synchronisés.", them: "Web, iPhone et Android." },
        { topic: "Import du roster", geardown: "Max : iCal (.ics), CSV et PDF de roster (Leon, AIMS, Netline…), chaque étape vérifiée par vous avant d'enregistrer.", them: "Import d'exports de planning (CrewTrac, RosterBuster, TASC, eCrew…) et import direct des vols à venir depuis Flight Crew View, Leon et RosterBuster." },
        { topic: "Limites FTL", geardown: "Max : calcul indicatif EASA ORO.FTL et EU-OPS Subpart Q (aviation d'affaires) à partir de vos vols et de votre roster.", them: "Expérience récente FAA, EASA, Canada, et repos FAR 117." },
        { topic: "Export du carnet", geardown: "PDF au format EASA, UK, FAA, CASA et d'autres, avec totaux de page ; CSV et Excel.", them: "PDF avec 16 mises en page ; export du carnet." },
        { topic: "Signatures et FAA", geardown: "Signature des vols ; les 96 endossements de l'AC 61-65K ; heures du formulaire 8710-1.", them: "Vols signés, endossements, demandes de signature aux instructeurs, 8710/IACRA." },
      ],
      switchTitle: "Passer de MyFlightbook à Geardown",
      switchText: [
        "Téléchargez votre carnet MyFlightbook en CSV (Logbook › Download) et déposez-le sur la page d'import de Geardown (Carnet › Importer). Les colonnes sont détectées, et vous vérifiez vos totaux avant d'enregistrer quoi que ce soit.",
        "Faites-le pendant l'essai de 30 jours : si Geardown ne vous apporte pas plus qu'un carnet gratuit, vous n'avez rien payé.",
      ],
      faq: [
        { q: "Pourquoi payer Geardown alors que MyFlightbook est gratuit ?", a: "Si un carnet gratuit couvre vos besoins, MyFlightbook est un bon choix. Geardown s'adresse aux pilotes qui veulent les limites EASA ORO.FTL ou Subpart Q calculées depuis leur roster, des PDF de roster lus étape par étape, un audit du carnet et un PDF au format EASA avec totaux de page." },
        { q: "Puis-je reprendre mon carnet MyFlightbook dans Geardown ?", a: "Oui : téléchargez-le en CSV et importez-le dans Geardown (Carnet › Importer), puis comparez les totaux avant d'enregistrer." },
        { q: "Geardown a-t-il une app Android comme MyFlightbook ?", a: "Non. Geardown fonctionne sur iPhone, iPad et dans n'importe quel navigateur, y compris sur un téléphone Android." },
      ],
      note: "Les informations sur MyFlightbook viennent de myflightbook.com, lues en décembre 2026. Quelque chose a changé ? Écrivez-nous à contact@geardown.app et nous corrigerons.",
    },
  },
  {
    slug: "foreflight",
    competitor: "ForeFlight",
    checked: "2026-12",
    en: {
      title: "Geardown vs ForeFlight Logbook",
      description: "Geardown and the ForeFlight Logbook side by side: price, what each is for, roster import, FTL limits, export, and how to bring your ForeFlight logbook over.",
      intro: "ForeFlight is an electronic flight bag (planning, charts, weather) with a logbook built in. Geardown is a dedicated logbook for professional pilots, built around EASA rules, with a web version and an iPhone and iPad app. They answer different needs; many pilots use an EFB and a separate logbook.",
      rows: [
        { topic: "Entry price", geardown: "€39.99 a year (Basic), €89.99 a year (Max). 30-day free trial, no card.", them: "Logbook included from the Starter plan, $130 a year (Essential $260, Premium $390), with the EFB." },
        { topic: "What it is", geardown: "A logbook: flights, licences, FTL, roster, audit, export.", them: "An EFB for planning and flying, with an integrated logbook." },
        { topic: "Roster import", geardown: "Max: iCal (.ics), CSV and roster PDFs (Leon, AIMS, Netline…), each sector checked by you before saving.", them: "See ForeFlight's own pages." },
        { topic: "FTL limits", geardown: "Max: indicative EASA ORO.FTL and EU-OPS Subpart Q (business aviation) calculation from your flights and roster.", them: "See ForeFlight's own pages." },
        { topic: "Currency and endorsements", geardown: "Recent experience checked with each flight; the 96 AC 61-65K endorsements; Form 8710-1 hours.", them: "Color-coded currency summary, certificates and ratings, digital endorsements, experience reports." },
        { topic: "Logbook export", geardown: "PDF in EASA, UK, FAA, CASA and other layouts, with page totals; CSV and Excel.", them: "Bulk import of existing flight time and export of the full logbook data." },
      ],
      switchTitle: "Moving from ForeFlight",
      switchText: [
        "Export your ForeFlight logbook as CSV and drop it on Geardown's import page (Logbook › Import). ForeFlight's export layout is recognised, and you check your totals before anything is saved.",
        "You can keep ForeFlight as your EFB: Geardown only replaces the logbook part.",
      ],
      faq: [
        { q: "Do I have to stop using ForeFlight to use Geardown?", a: "No. ForeFlight is mainly an EFB; Geardown is a logbook. You can plan and fly with ForeFlight and keep your professional logbook, FTL and roster in Geardown." },
        { q: "Can I bring my ForeFlight logbook to Geardown?", a: "Yes: export it as CSV and import it in Geardown (Logbook › Import), then compare the totals before saving. You can do it during the free trial." },
        { q: "Which one is better for an EASA airline pilot?", a: "Geardown is built for that case: EASA AMC1 FCL.050 PDF layout, ORO.FTL limits from your roster, roster PDFs read sector by sector. For flight planning and charts, an EFB such as ForeFlight remains the tool." },
      ],
      note: "ForeFlight details come from foreflight.com, read in December 2026. Something changed? Tell us at contact@geardown.app and we will correct it.",
    },
    fr: {
      title: "Geardown ou le carnet ForeFlight",
      description: "Geardown et le carnet de ForeFlight côte à côte : prix, usage, import du roster, limites FTL, export, et comment reprendre votre carnet ForeFlight.",
      intro: "ForeFlight est un EFB (préparation, cartes, météo) avec un carnet de vol intégré. Geardown est un carnet dédié aux pilotes professionnels, construit autour des règles EASA, avec une version web et une app iPhone et iPad. Ils répondent à des besoins différents ; beaucoup de pilotes utilisent un EFB et un carnet séparé.",
      rows: [
        { topic: "Prix d'entrée", geardown: "39,99 € par an (Basic), 89,99 € par an (Max). Essai gratuit 30 jours, sans carte.", them: "Carnet inclus dès la formule Starter, 130 $ par an (Essential 260 $, Premium 390 $), avec l'EFB." },
        { topic: "Ce que c'est", geardown: "Un carnet : vols, licences, FTL, roster, audit, export.", them: "Un EFB pour préparer et voler, avec un carnet intégré." },
        { topic: "Import du roster", geardown: "Max : iCal (.ics), CSV et PDF de roster (Leon, AIMS, Netline…), chaque étape vérifiée par vous avant d'enregistrer.", them: "Voir les pages de ForeFlight." },
        { topic: "Limites FTL", geardown: "Max : calcul indicatif EASA ORO.FTL et EU-OPS Subpart Q (aviation d'affaires) à partir de vos vols et de votre roster.", them: "Voir les pages de ForeFlight." },
        { topic: "Expérience récente et endossements", geardown: "Expérience récente vérifiée à chaque vol ; les 96 endossements de l'AC 61-65K ; heures du formulaire 8710-1.", them: "Résumé coloré de l'expérience récente, brevets et qualifications, endossements numériques, rapports d'expérience." },
        { topic: "Export du carnet", geardown: "PDF au format EASA, UK, FAA, CASA et d'autres, avec totaux de page ; CSV et Excel.", them: "Import en masse des heures existantes et export de toutes les données du carnet." },
      ],
      switchTitle: "Passer de ForeFlight à Geardown",
      switchText: [
        "Exportez votre carnet ForeFlight en CSV et déposez-le sur la page d'import de Geardown (Carnet › Importer). Le format d'export de ForeFlight est reconnu, et vous vérifiez vos totaux avant d'enregistrer quoi que ce soit.",
        "Vous pouvez garder ForeFlight comme EFB : Geardown ne remplace que la partie carnet.",
      ],
      faq: [
        { q: "Dois-je arrêter ForeFlight pour utiliser Geardown ?", a: "Non. ForeFlight est d'abord un EFB ; Geardown est un carnet. Vous pouvez préparer et voler avec ForeFlight et tenir votre carnet professionnel, vos FTL et votre roster dans Geardown." },
        { q: "Puis-je reprendre mon carnet ForeFlight dans Geardown ?", a: "Oui : exportez-le en CSV et importez-le dans Geardown (Carnet › Importer), puis comparez les totaux avant d'enregistrer. Vous pouvez le faire pendant l'essai gratuit." },
        { q: "Lequel convient le mieux à un pilote de ligne EASA ?", a: "Geardown est fait pour ce cas : PDF au format EASA AMC1 FCL.050, limites ORO.FTL depuis votre roster, PDF de roster lus étape par étape. Pour la préparation et les cartes, un EFB comme ForeFlight reste l'outil." },
      ],
      note: "Les informations sur ForeFlight viennent de foreflight.com, lues en décembre 2026. Quelque chose a changé ? Écrivez-nous à contact@geardown.app et nous corrigerons.",
    },
  },
  {
    slug: "logger",
    competitor: "Logger",
    checked: "2026-12",
    en: {
      title: "Geardown vs Logger",
      description: "Geardown and Logger (Pilot Logbook - Logger) side by side: price, platforms, roster import, FTL limits, export, and how to bring your Logger logbook over exactly.",
      intro: "Logger (Pilot Logbook - Logger, by 737 Publishing) is a recent iPhone, iPad and Mac logbook designed by pilots. Geardown is a logbook built around EASA rules, with a web version and an iPhone and iPad app. Here is what differs, plainly.",
      rows: [
        { topic: "Entry price", geardown: "€39.99 a year (Basic), €89.99 a year (Max). 30-day free trial, no card.", them: "Free to download; PRO $39.99 a year or $4.99 a month, plus one-off packs (App Store)." },
        { topic: "Where it runs", geardown: "iPhone and iPad app, and any web browser (Mac, PC, Android phone), synced.", them: "iPhone, iPad and Apple-silicon Mac." },
        { topic: "Roster import", geardown: "Max: iCal (.ics), CSV and roster PDFs (Leon, AIMS, Netline…), each sector checked by you before saving.", them: "Imports from 150+ airlines, 20+ logbooks, ACARS screens and an ADS-B database." },
        { topic: "FTL limits", geardown: "Max: indicative EASA ORO.FTL and EU-OPS Subpart Q (business aviation) calculation from your flights and roster.", them: "See Logger's own pages." },
        { topic: "Logbook export", geardown: "PDF in EASA, UK, FAA, CASA and other layouts, with page totals; CSV and Excel.", them: "PDF exports including an EASA Expanded layout; CSV backup." },
        { topic: "Signatures", geardown: "A saved signature, or a request to a captain or instructor to sign.", them: "Remote signature requests, built to FAA AC 120-78B." },
      ],
      switchTitle: "Moving from Logger",
      switchText: [
        "Geardown reads Logger's files without AI: the CSV backup (Logger Flight Backup) and the EASA FCL.050 PDF export. Every leg, function time, night, IFR, takeoff and landing is taken over, with the simulator sessions, and each PDF page is checked against its printed totals.",
        "Drop the file on Geardown's import page (Logbook › Import) during the 30-day trial and compare the totals before saving.",
      ],
      faq: [
        { q: "Can I bring my Logger logbook to Geardown?", a: "Yes. Use Logger's CSV backup or its EASA PDF export, then drop it on Geardown's import page. The columns are recognised (including PF/PM and simulator sessions) and you see the totals before saving." },
        { q: "Does Geardown run on iPad or Mac like Logger?", a: "On iPad, yes: the Geardown app runs on iPhone and iPad. There is no native Mac app; on a Mac, a PC or an Android phone, you use the web version in your browser." },
        { q: "Which is cheaper?", a: "Logger PRO is listed at $39.99 a year; Geardown Basic is €39.99 a year and Max, with rosters and FTL, €89.99 a year. Compare what each plan includes for the way you fly." },
      ],
      note: "Logger details come from its App Store page, read in December 2026. Something changed? Tell us at contact@geardown.app and we will correct it.",
    },
    fr: {
      title: "Geardown ou Logger",
      description: "Geardown et Logger (Pilot Logbook - Logger) côte à côte : prix, plateformes, import du roster, limites FTL, export et reprise de votre carnet Logger.",
      intro: "Logger (Pilot Logbook - Logger, de 737 Publishing) est un carnet récent pour iPhone, iPad et Mac, conçu par des pilotes. Geardown est un carnet construit autour des règles EASA, avec une version web et une app iPhone et iPad. Voici ce qui change, simplement.",
      rows: [
        { topic: "Prix d'entrée", geardown: "39,99 € par an (Basic), 89,99 € par an (Max). Essai gratuit 30 jours, sans carte.", them: "Téléchargement gratuit ; PRO 39,99 $ par an ou 4,99 $ par mois, plus des packs à l'unité (App Store)." },
        { topic: "Où il fonctionne", geardown: "App iPhone et iPad, et n'importe quel navigateur (Mac, PC, téléphone Android), synchronisés.", them: "iPhone, iPad et Mac à puce Apple." },
        { topic: "Import du roster", geardown: "Max : iCal (.ics), CSV et PDF de roster (Leon, AIMS, Netline…), chaque étape vérifiée par vous avant d'enregistrer.", them: "Imports depuis plus de 150 compagnies, plus de 20 carnets, des écrans ACARS et une base ADS-B." },
        { topic: "Limites FTL", geardown: "Max : calcul indicatif EASA ORO.FTL et EU-OPS Subpart Q (aviation d'affaires) à partir de vos vols et de votre roster.", them: "Voir les pages de Logger." },
        { topic: "Export du carnet", geardown: "PDF au format EASA, UK, FAA, CASA et d'autres, avec totaux de page ; CSV et Excel.", them: "Exports PDF dont une mise en page EASA étendue ; sauvegarde CSV." },
        { topic: "Signatures", geardown: "Une signature enregistrée, ou une demande de signature à un commandant ou un instructeur.", them: "Demandes de signature à distance, selon l'AC 120-78B de la FAA." },
      ],
      switchTitle: "Passer de Logger à Geardown",
      switchText: [
        "Geardown lit les fichiers de Logger sans IA : la sauvegarde CSV (Logger Flight Backup) et l'export PDF EASA FCL.050. Chaque étape, temps de fonction, nuit, IFR, décollage et atterrissage est repris, avec les séances simulateur, et chaque page du PDF est contrôlée avec ses totaux imprimés.",
        "Déposez le fichier sur la page d'import de Geardown (Carnet › Importer) pendant l'essai de 30 jours et comparez les totaux avant d'enregistrer.",
      ],
      faq: [
        { q: "Puis-je reprendre mon carnet Logger dans Geardown ?", a: "Oui. Utilisez la sauvegarde CSV de Logger ou son export PDF EASA, puis déposez-le sur la page d'import de Geardown. Les colonnes sont reconnues (y compris PF/PM et séances simulateur) et vous voyez les totaux avant d'enregistrer." },
        { q: "Geardown fonctionne-t-il sur iPad ou Mac comme Logger ?", a: "Sur iPad, oui : l'app Geardown fonctionne sur iPhone et iPad. Il n'y a pas d'app native Mac ; sur Mac, PC ou téléphone Android, vous utilisez la version web dans votre navigateur." },
        { q: "Lequel coûte le moins cher ?", a: "Logger PRO est affiché à 39,99 $ par an ; Geardown Basic coûte 39,99 € par an et Max, avec rosters et FTL, 89,99 € par an. Comparez ce que chaque formule contient pour votre façon de voler." },
      ],
      note: "Les informations sur Logger viennent de sa page App Store, lues en décembre 2026. Quelque chose a changé ? Écrivez-nous à contact@geardown.app et nous corrigerons.",
    },
  },
];

/** every page in the four languages of the site */
export const VS_PAGES = PAGES.map((p) => ({ ...p, ...VS_INTL[p.slug]! }));
