/**
 * Search titles and descriptions of the site pages, in one place so their lengths can be checked together.
 * title: the page's own part, 19-49 characters (the layout adds " · Geardown", 11, for 30-60 in results).
 * description: 110-160 characters, what the reader gets on the page. Checked by test/seo-meta.test.ts.
 */
export type SeoRoute = "/" | "/fonctionnalites" | "/tarifs" | "/compagnies" | "/blog" | "/outils" | "/outils/convertir-carnet" | "/outils/heures-de-nuit" | "/outils/fdp-maximum" | "/outils/experience-recente" | "/contact" | "/a-propos" | "/vos-donnees" | "/legal/mentions-legales" | "/legal/confidentialite" | "/legal/cgu" | "/legal/cookies";
type Meta = { title: string; description: string };

export const SEO_META: Record<SeoRoute, Record<"en" | "fr" | "es" | "de", Meta>> = {
  "/": {
    "en": {
      "title": "Electronic pilot logbook for EASA and FAA",
      "description": "Log a flight in seconds. Night time, FTL limits, licences and medical worked out for you; PDF export in EASA, FAA and CASA layout. 30-day trial, no card."
    },
    "fr": {
      "title": "Carnet de vol électronique EASA et FAA",
      "description": "Un vol saisi en quelques secondes. Temps de nuit, FTL, licences et médical calculés ; export PDF au format EASA, FAA ou CASA. Essai 30 jours, sans carte."
    },
    "es": {
      "title": "Libro de vuelo electrónico EASA y FAA",
      "description": "Registre un vuelo en segundos. Tiempo nocturno, FTL, licencias y médico calculados; PDF en formato EASA, FAA o CASA. Prueba de 30 días, sin tarjeta."
    },
    "de": {
      "title": "Elektronisches Flugbuch für EASA und FAA",
      "description": "Einen Flug in Sekunden erfassen. Nachtzeit, FTL, Lizenzen und Tauglichkeit berechnet; PDF im EASA-, FAA- oder CASA-Layout. 30 Tage testen, ohne Karte."
    }
  },
  "/fonctionnalites": {
    "en": {
      "title": "Pilot logbook features: FTL, roster, export",
      "description": "What the logbook does: every FCL.050 column, roster import, 17-check audit, licence and medical reminders, FTL limits, NOTAM briefing and offline use."
    },
    "fr": {
      "title": "Fonctions du carnet de vol : FTL, roster, export",
      "description": "Ce que fait le carnet : toutes les colonnes FCL.050, import du roster, audit en 17 contrôles, rappels licences et médical, limites FTL et mode hors ligne."
    },
    "es": {
      "title": "Funciones del libro de vuelo: FTL y roster",
      "description": "Lo que hace el libro: todas las columnas FCL.050, importación del roster, auditoría de 17 controles, avisos de licencias y médico, límites FTL y uso sin red."
    },
    "de": {
      "title": "Flugbuch-Funktionen: FTL, Roster, Export",
      "description": "Was das Flugbuch kann: alle FCL.050-Spalten, Roster-Import, Prüfung mit 17 Kontrollen, Erinnerungen für Lizenzen und Tauglichkeit, FTL-Grenzen, offline."
    }
  },
  "/tarifs": {
    "en": {
      "title": "Pilot logbook pricing: from €39.99 a year",
      "description": "Basic €39.99 a year for a complete logbook; Max €89.99 a year adds roster, FTL, Roger and layovers. 30-day trial of everything, no card, cancel any time."
    },
    "fr": {
      "title": "Prix du carnet de vol : dès 39,99 € par an",
      "description": "Basic 39,99 € par an pour un carnet complet ; Max 89,99 € par an ajoute roster, FTL, Roger et escales. Tout est à l'essai 30 jours, sans carte."
    },
    "es": {
      "title": "Precio del libro de vuelo: desde 39,99 €/año",
      "description": "Basic 39,99 € al año para un libro completo; Max 89,99 € al año añade roster, FTL, Roger y escalas. Prueba de todo durante 30 días, sin tarjeta ni permanencia."
    },
    "de": {
      "title": "Flugbuch-Preise: ab 39,99 € im Jahr",
      "description": "Basic 39,99 € im Jahr für ein vollständiges Flugbuch; Max 89,99 € im Jahr mit Roster, FTL, Roger und Layovers. 30 Tage alles testen, ohne Karte."
    }
  },
  "/compagnies": {
    "en": {
      "title": "Crew logbook for airlines and flight schools",
      "description": "Geardown for airlines, business aviation operators and flight schools: rosters imported, crew licences tracked, logbooks exported in EASA, FAA or CASA layout."
    },
    "fr": {
      "title": "Carnet de vol pour compagnies et écoles",
      "description": "Geardown pour compagnies, aviation d'affaires et écoles : rosters importés, licences des équipages suivies, carnets exportés au format EASA, FAA ou CASA."
    },
    "es": {
      "title": "Libro de vuelo para aerolíneas y escuelas",
      "description": "Geardown para aerolíneas, aviación de negocios y escuelas: rosters importados, licencias de tripulación al día y libros exportados en formato EASA, FAA o CASA."
    },
    "de": {
      "title": "Flugbuch für Airlines und Flugschulen",
      "description": "Geardown für Airlines, Business Aviation und Flugschulen: Roster importiert, Crew-Lizenzen im Blick, Flugbücher im EASA-, FAA- oder CASA-Layout exportiert."
    }
  },
  "/blog": {
    "en": {
      "title": "Pilot logbook blog: EASA and FAA rules",
      "description": "Night time, FCL.060 recency, FTL, PIC and PICUS, FAA endorsements: how the rules apply to your logbook, with the paragraph and an example for each."
    },
    "fr": {
      "title": "Blog carnet de vol : règles EASA et FAA",
      "description": "Temps de nuit, expérience récente FCL.060, FTL, PIC et PICUS, endossements FAA : comment les règles s'appliquent au carnet, avec le texte et un exemple."
    },
    "es": {
      "title": "Blog del libro de vuelo: normas EASA y FAA",
      "description": "Tiempo nocturno, experiencia reciente FCL.060, FTL, PIC y PICUS, endosos FAA: cómo se aplican las normas al libro de vuelo, con el texto y un ejemplo."
    },
    "de": {
      "title": "Flugbuch-Blog: EASA- und FAA-Regeln",
      "description": "Nachtzeit, FCL.060-Flugerfahrung, FTL, PIC und PICUS, FAA-Endorsements: wie die Regeln im Flugbuch gelten, jeweils mit Vorschrift und Beispiel."
    }
  },
  "/outils": {
    "en": {
      "title": "Free pilot tools: converter, night, FDP",
      "description": "Free tools for pilots, no account: logbook converter to EASA, night time, maximum FDP (ORO.FTL.205) and FCL.060 recency for carrying passengers."
    },
    "fr": {
      "title": "Outils pilote : convertisseur, nuit, FDP",
      "description": "Outils gratuits pour pilotes, sans compte : convertisseur de carnet EASA, temps de nuit, FDP maximal (ORO.FTL.205) et expérience récente FCL.060."
    },
    "es": {
      "title": "Herramientas para pilotos: noche, FDP",
      "description": "Herramientas gratuitas para pilotos, sin cuenta: convertidor a libro EASA, tiempo nocturno, FDP máximo (ORO.FTL.205) y experiencia reciente FCL.060."
    },
    "de": {
      "title": "Piloten-Tools: Konverter, Nachtzeit, FDP",
      "description": "Kostenlose Tools für Piloten, ohne Konto: EASA-Flugbuch-Konverter, Nachtzeit, maximale Flugdienstzeit (ORO.FTL.205) und Flugerfahrung nach FCL.060."
    }
  },
  "/outils/convertir-carnet": {
    "en": {
      "title": "LogTen or CSV to EASA logbook converter",
      "description": "Convert a LogTen, ForeFlight, CSV or Excel logbook export into an EASA PDF with page totals. Free, no account, and the file stays in your browser."
    },
    "fr": {
      "title": "Convertir un carnet LogTen ou CSV en EASA",
      "description": "Convertissez un export LogTen, ForeFlight, CSV ou Excel en carnet de vol EASA (PDF) avec totaux par page. Gratuit, sans compte, le fichier reste chez vous."
    },
    "es": {
      "title": "Convertir LogTen o CSV a libro EASA",
      "description": "Convierta una exportación de LogTen, ForeFlight, CSV o Excel en un libro de vuelo EASA en PDF. Gratis, sin cuenta, y el archivo no sale de su navegador."
    },
    "de": {
      "title": "LogTen oder CSV ins EASA-Flugbuch wandeln",
      "description": "Wandeln Sie einen Export aus LogTen, ForeFlight, CSV oder Excel in ein EASA-Flugbuch (PDF) um. Kostenlos, ohne Konto, die Datei bleibt in Ihrem Browser."
    }
  },
  "/outils/heures-de-nuit": {
    "en": {
      "title": "Night flight time calculator for pilots",
      "description": "Work out a flight's night time for your logbook from the airports and block times, using civil twilight (sun 6° below the horizon). Free, no account."
    },
    "fr": {
      "title": "Calcul des heures de nuit du carnet de vol",
      "description": "Calculez le temps de nuit d'un vol pour le carnet à partir des aéroports et des heures bloc, selon le crépuscule civil (soleil 6° sous l'horizon). Gratuit."
    },
    "es": {
      "title": "Calculadora de tiempo nocturno del piloto",
      "description": "Calcule el tiempo nocturno de un vuelo a partir de los aeropuertos y las horas calzo, según el crepúsculo civil (sol 6° bajo el horizonte). Gratis."
    },
    "de": {
      "title": "Nachtzeit-Rechner für das Pilotenflugbuch",
      "description": "Berechnen Sie die Nachtzeit eines Flugs aus Flughäfen und Blockzeiten, nach der bürgerlichen Dämmerung (Sonne 6° unter dem Horizont). Kostenlos, ohne Konto."
    }
  },
  "/outils/fdp-maximum": {
    "en": {
      "title": "EASA max FDP calculator (ORO.FTL.205)",
      "description": "Maximum flight duty period from your reporting time and number of sectors, from the EASA ORO.FTL.205 table, with the EU-OPS Subpart Q case. Free, no account."
    },
    "fr": {
      "title": "Calcul du FDP maximal EASA (ORO.FTL.205)",
      "description": "FDP maximal selon l'heure de présentation et le nombre d'étapes, d'après le tableau EASA ORO.FTL.205 et EU-OPS Subpart Q. Gratuit, sans compte."
    },
    "es": {
      "title": "Calculadora del FDP máximo (ORO.FTL.205)",
      "description": "FDP máximo según la hora de presentación y el número de sectores, con la tabla EASA ORO.FTL.205 y EU-OPS Subpart Q. Gratis y sin cuenta."
    },
    "de": {
      "title": "Max. Flugdienstzeit (ORO.FTL.205) Rechner",
      "description": "Maximale Flugdienstzeit nach Meldezeit und Anzahl der Sektoren, aus der Tabelle EASA ORO.FTL.205 und EU-OPS Subpart Q. Kostenlos und ohne Konto nutzbar."
    }
  },
  "/outils/experience-recente": {
    "en": {
      "title": "FCL.060 recency calculator: 3 in 90 days",
      "description": "Until when may you carry passengers? Enter your last take-offs and landings to get the end date of your EASA FCL.060(b) recency, by day and at night."
    },
    "fr": {
      "title": "Expérience récente FCL.060 : 3 en 90 jours",
      "description": "Jusqu'à quand emmener des passagers ? Saisissez vos derniers décollages et atterrissages : date de fin de l'expérience récente FCL.060(b), jour et nuit."
    },
    "es": {
      "title": "Experiencia reciente FCL.060: 3 en 90 días",
      "description": "¿Hasta cuándo puede llevar pasajeros? Introduzca sus últimos despegues y aterrizajes: fecha de fin de su experiencia reciente FCL.060(b), de día y de noche."
    },
    "de": {
      "title": "FCL.060-Rechner: 3 Landungen in 90 Tagen",
      "description": "Bis wann dürfen Sie Fluggäste mitnehmen? Geben Sie Ihre letzten Starts und Landungen ein: Enddatum Ihrer Flugerfahrung nach FCL.060(b), am Tag und bei Nacht."
    }
  },
  "/contact": {
    "en": {
      "title": "Contact the Geardown logbook team",
      "description": "A question about the logbook, a roster file that does not import, a billing issue? Write to the Geardown team: a person replies within 48 hours."
    },
    "fr": {
      "title": "Nous écrire : l'équipe du carnet Geardown",
      "description": "Une question sur le carnet, un fichier de roster qui ne s'importe pas, une facture ? Écrivez à l'équipe Geardown : une personne vous répond sous 48 heures."
    },
    "es": {
      "title": "Contactar con el equipo de Geardown",
      "description": "¿Una pregunta sobre el libro, un roster que no se importa, una factura? Escriba al equipo de Geardown: una persona le responde en 48 horas."
    },
    "de": {
      "title": "Kontakt zum Geardown-Flugbuch-Team",
      "description": "Eine Frage zum Flugbuch, ein Roster, der sich nicht importieren lässt, eine Rechnung? Schreiben Sie dem Geardown-Team: Ein Mensch antwortet in 48 Stunden."
    }
  },
  "/a-propos": {
    "en": {
      "title": "About Geardown, the pilot logbook",
      "description": "Who makes Geardown, the electronic pilot logbook built by and for pilots: the publisher, where the company is registered and how to reach a person."
    },
    "fr": {
      "title": "Qui fait Geardown, le carnet de vol",
      "description": "Qui fait Geardown, le carnet de vol électronique conçu par et pour les pilotes : l'éditeur, son immatriculation et comment joindre une vraie personne."
    },
    "es": {
      "title": "Quién hace Geardown, el libro de vuelo",
      "description": "Quién hace Geardown, el libro de vuelo electrónico creado por y para pilotos: el editor, dónde está registrada la empresa y cómo hablar con una persona."
    },
    "de": {
      "title": "Wer hinter dem Geardown-Flugbuch steht",
      "description": "Wer Geardown macht, das elektronische Flugbuch von und für Piloten: der Herausgeber, wo das Unternehmen eingetragen ist und wie Sie einen Menschen erreichen."
    }
  },
  "/vos-donnees": {
    "en": {
      "title": "Your logbook data: export it, delete it",
      "description": "What Geardown keeps about you, where it is stored, and how to export your whole logbook or delete your account at any time, without asking anyone."
    },
    "fr": {
      "title": "Vos données de vol : export et suppression",
      "description": "Ce que Geardown garde sur vous, où c'est stocké, et comment exporter tout votre carnet ou supprimer votre compte à tout moment, sans rien demander à personne."
    },
    "es": {
      "title": "Sus datos de vuelo: exportar y borrar",
      "description": "Qué guarda Geardown sobre usted, dónde se almacena y cómo exportar todo su libro de vuelo o borrar su cuenta en cualquier momento, sin pedir nada a nadie."
    },
    "de": {
      "title": "Ihre Flugdaten: exportieren und löschen",
      "description": "Was Geardown über Sie speichert, wo es liegt und wie Sie Ihr ganzes Flugbuch exportieren oder Ihr Konto jederzeit löschen, ohne jemanden fragen zu müssen."
    }
  },
  "/legal/mentions-legales": {
    "en": {
      "title": "Legal notice of the Geardown logbook",
      "description": "Who publishes the Geardown electronic pilot logbook: company name, address, registration number, publication director and the hosts of the site and data."
    },
    "fr": {
      "title": "Mentions légales du carnet Geardown",
      "description": "Qui édite le carnet de vol électronique Geardown : raison sociale, adresse, immatriculation, directeur de la publication et hébergeurs du site et des données."
    },
    "es": {
      "title": "Aviso legal del libro de vuelo Geardown",
      "description": "Quién publica el libro de vuelo electrónico Geardown: nombre, dirección, número de registro, director de la publicación y proveedores de alojamiento del sitio."
    },
    "de": {
      "title": "Impressum des Geardown-Flugbuchs",
      "description": "Wer das elektronische Flugbuch Geardown herausgibt: Name, Anschrift, Registernummer, Verantwortlicher für den Inhalt sowie Hosting von Website und Daten."
    }
  },
  "/legal/confidentialite": {
    "en": {
      "title": "Geardown privacy policy (GDPR)",
      "description": "Which personal data the Geardown logbook collects, why, how long it is kept, who processes it and how to use your GDPR rights to access, export or erase it."
    },
    "fr": {
      "title": "Politique de confidentialité Geardown (RGPD)",
      "description": "Quelles données le carnet Geardown collecte, pourquoi, combien de temps, qui les traite et comment exercer vos droits RGPD d'accès, d'export ou d'effacement."
    },
    "es": {
      "title": "Política de privacidad de Geardown (RGPD)",
      "description": "Qué datos recoge el libro Geardown, para qué, cuánto tiempo se guardan, quién los trata y cómo ejercer sus derechos RGPD de acceso, exportación o borrado."
    },
    "de": {
      "title": "Datenschutzerklärung von Geardown (DSGVO)",
      "description": "Welche Daten das Geardown-Flugbuch erhebt, wozu, wie lange, wer sie verarbeitet und wie Sie Ihre DSGVO-Rechte auf Auskunft, Export oder Löschung nutzen."
    }
  },
  "/legal/cgu": {
    "en": {
      "title": "Geardown terms of use and sale",
      "description": "The rules for using the Geardown logbook and buying a subscription: the free trial, prices, renewal, cancellation, your responsibilities and ours."
    },
    "fr": {
      "title": "CGU et CGV du carnet de vol Geardown",
      "description": "Les règles d'utilisation du carnet Geardown et d'achat d'un abonnement : essai gratuit, prix, renouvellement, résiliation, vos responsabilités et les nôtres."
    },
    "es": {
      "title": "Condiciones de uso y venta de Geardown",
      "description": "Las reglas para usar el libro Geardown y contratar una suscripción: prueba gratuita, precios, renovación, cancelación, sus responsabilidades y las nuestras."
    },
    "de": {
      "title": "Nutzungs- und Verkaufsbedingungen (AGB)",
      "description": "Die Regeln für die Nutzung des Geardown-Flugbuchs und den Kauf eines Abos: kostenlose Testphase, Preise, Verlängerung, Kündigung, Ihre Pflichten und unsere."
    }
  },
  "/legal/cookies": {
    "en": {
      "title": "Cookies used on geardown.app",
      "description": "Which cookies geardown.app uses (sign-in, language, theme, the offline logbook), why none of them needs consent, and how visits are counted without a cookie."
    },
    "fr": {
      "title": "Cookies utilisés sur geardown.app",
      "description": "Les cookies de geardown.app (connexion, langue, thème, carnet hors ligne), pourquoi aucun ne demande d'accord, et comment les visites sont comptées sans cookie."
    },
    "es": {
      "title": "Cookies que usa geardown.app",
      "description": "Las cookies de geardown.app (sesión, idioma, tema, libro sin conexión), por qué ninguna necesita consentimiento y cómo se cuentan las visitas sin cookies."
    },
    "de": {
      "title": "Cookies auf geardown.app",
      "description": "Die Cookies von geardown.app (Anmeldung, Sprache, Design, Offline-Flugbuch), warum keiner eine Einwilligung braucht und wie Besuche ohne Cookie gezählt werden."
    }
  }
};

export function seoMeta(route: SeoRoute, locale: string): Meta {
  const m = SEO_META[route];
  return m[locale as keyof typeof m] ?? m.en;
}
