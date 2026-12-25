import type { FeatureKey } from "./features";

/**
 * Search titles of the feature pages: the words pilots type, not the marketing headline shown on the page.
 * 19-49 characters (the layout adds " · Geardown"). Checked by test/seo-meta.test.ts.
 */
export const FEATURE_TITLES: Record<FeatureKey, Record<"en" | "fr" | "es" | "de", string>> = {
  logbook: { en: "Digital pilot logbook: EASA, FAA and CASA PDF", fr: "Carnet de vol numérique : PDF EASA, FAA, CASA", es: "Libro de vuelo digital: PDF EASA, FAA y CASA", de: "Digitales Flugbuch: PDF für EASA, FAA und CASA" },
  import: { en: "Import a pilot logbook: LogTen, CSV, PDF, photo", fr: "Importer un carnet de vol : LogTen, CSV, PDF", es: "Importar un libro de vuelo: LogTen, CSV, PDF", de: "Flugbuch importieren: LogTen, CSV, PDF, Foto" },
  audit: { en: "Pilot logbook audit: find errors and duplicates", fr: "Audit du carnet de vol : erreurs et doublons", es: "Auditoría del libro de vuelo: errores", de: "Flugbuch prüfen: Fehler und Duplikate finden" },
  licenses: { en: "Pilot licence and medical expiry reminders", fr: "Licence pilote et médical : rappels d'échéance", es: "Licencia de piloto y médico: avisos", de: "Pilotenlizenz und Medical: Ablauf-Erinnerung" },
  ftl: { en: "Pilot FTL app: ORO.FTL and Subpart Q limits", fr: "Calcul FTL pilote : ORO.FTL et Subpart Q", es: "Cálculo FTL para pilotos: ORO.FTL y Subpart Q", de: "FTL-Rechner für Piloten: ORO.FTL, Subpart Q" },
  stats: { en: "Pilot flight hours: totals, charts and route map", fr: "Heures de vol pilote : totaux et carte des vols", es: "Horas de vuelo: totales y mapa de rutas", de: "Flugstunden: Summen, Statistik und Routenkarte" },
  signature: { en: "Digital signature for a pilot logbook", fr: "Signature électronique du carnet de vol", es: "Firma digital del libro de vuelo", de: "Digitale Unterschrift im Flugbuch" },
  offline: { en: "Offline pilot logbook app, synced with the web", fr: "Carnet de vol hors ligne, synchronisé au web", es: "Libro de vuelo sin conexión y sincronizado", de: "Flugbuch-App offline, mit dem Web synchron" },
  jobs: { en: "Pilot jobs checked against your flight hours", fr: "Offres d'emploi pilote selon vos heures de vol", es: "Empleo para pilotos según sus horas de vuelo", de: "Pilotenjobs passend zu Ihren Flugstunden" },
  cv: { en: "Pilot CV builder, from your logbook hours", fr: "CV pilote créé depuis votre carnet de vol", es: "CV de piloto a partir de su libro de vuelo", de: "Piloten-Lebenslauf aus Ihrem Flugbuch" },
  roster: { en: "Crew roster import: iCal, AIMS, Leon, Netline", fr: "Import du planning équipage : iCal, AIMS, Leon", es: "Importar el roster: iCal, AIMS, Leon, Netline", de: "Dienstplan-Import: iCal, AIMS, Leon, Netline" },
  layovers: { en: "Crew layover app: weather, hotel, places nearby", fr: "Escales équipage : météo, hôtel, adresses", es: "Escalas de tripulación: tiempo, hotel, lugares", de: "Crew-Layover: Wetter, Hotel, Orte in der Nähe" },
  faa: { en: "FAA endorsements and Form 8710-1 flight time", fr: "Endossements FAA et heures du formulaire 8710-1", es: "Endorsements FAA y horas del formulario 8710-1", de: "FAA-Endorsements und Stunden für Form 8710-1" },
  roger: { en: "AI assistant for pilots, on your own logbook", fr: "Assistant IA pour pilotes, sur votre carnet", es: "Asistente de IA para pilotos: Roger", de: "KI-Assistent für Piloten: Roger" },
  prebrief: { en: "Pilot briefing: NOTAMs, METAR and TAF by trip", fr: "Briefing pilote : NOTAM, METAR et TAF", es: "Briefing para pilotos: NOTAM, METAR y TAF", de: "Piloten-Briefing: NOTAM, METAR und TAF" },
  sleep: { en: "Pilot jet lag and sleep planning on layovers", fr: "Jet lag et sommeil du pilote en escale", es: "Jet lag y sueño del piloto en escala", de: "Jetlag und Schlaf für Piloten im Layover" },
};
