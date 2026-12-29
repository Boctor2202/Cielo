import type { Locale } from "@/lib/seo";
/**
 * Free public tools (no account): the copy of each page, in each language. The calculations are the app's own
 * (packages/core), so a tool and the logbook always give the same answer.
 */
type Faq = { q: string; a: string }[];
interface ToolCopy {
  metaTitle: string;
  description: string;
  title: string;
  intro: string;
  faq: Faq;
}

export const TOOLS_INDEX: Record<Locale, Omit<ToolCopy, "faq">> = {
  fr: { metaTitle: "Outils gratuits pour pilotes", description: "Calculateur d'heures de nuit et calculateur de FDP maximal EASA, gratuits et sans compte.", title: "Outils gratuits pour pilotes", intro: "Les outils gratuits de Geardown sont les calculs du carnet, ouverts à tous et sans compte. Les calculs de Geardown, ouverts à tous, sans compte." },
  en: { metaTitle: "Free tools for pilots", description: "Night time calculator and EASA maximum FDP calculator, free and without an account.", title: "Free tools for pilots", intro: "Geardown's free tools are the logbook's own calculations, open to everyone with no account. Geardown's own calculations, open to everyone, no account needed." },
  es: { metaTitle: "Herramientas gratuitas para pilotos", description: "Calculadora de tiempo nocturno y calculadora del FDP máximo EASA, gratuitas y sin cuenta.", title: "Herramientas gratuitas para pilotos", intro: "Las herramientas gratuitas de Geardown son los cálculos del libro de vuelo, abiertos a todos y sin cuenta. Los cálculos de Geardown, abiertos a todos, sin cuenta." },
  de: { metaTitle: "Kostenlose Tools für Piloten", description: "Nachtzeit-Rechner und Rechner für die maximale EASA-Flugdienstzeit (FDP), kostenlos und ohne Konto.", title: "Kostenlose Tools für Piloten", intro: "Die kostenlosen Tools von Geardown sind die Berechnungen des Flugbuchs, offen für alle und ohne Konto. Die Berechnungen von Geardown, offen für alle, ohne Konto." },
};

export const NIGHT: Record<Locale, ToolCopy> = {
  fr: {
    metaTitle: "Calculateur d'heures de nuit pour le carnet de vol",
    description: "Calculez le temps de nuit d'un vol à inscrire au carnet (crépuscule civil, soleil 6° sous l'horizon) à partir des aéroports et des heures bloc. Gratuit, sans compte.",
    title: "Calculateur d'heures de nuit",
    intro: "Le temps de vol de nuit est le temps passé entre la fin du crépuscule civil du soir et le début du crépuscule civil du matin, quand le soleil est à plus de 6° sous l'horizon. Indiquez les aéroports et les heures en UTC : le calculateur suit l'avion le long de la route, minute par minute, et compte le temps passé de nuit.",
    faq: [
      { q: "Quand commence la nuit pour le carnet de vol ?", a: "Pour l'EASA, la nuit va de la fin du crépuscule civil du soir au début du crépuscule civil du matin, c'est-à-dire quand le centre du soleil est à plus de 6° sous l'horizon. Le coucher du soleil est donc trop tôt." },
      { q: "Comment le temps de nuit est-il calculé en vol ?", a: "L'avion est à l'aéroport de départ jusqu'au décollage, puis il suit l'orthodromie à vitesse constante, puis il est à l'aéroport d'arrivée après l'atterrissage. La hauteur du soleil est calculée à chaque minute à sa position." },
      { q: "Et pour la FAA ?", a: "Pour l'inscription au carnet, la FAA définit aussi la nuit à partir du crépuscule civil (14 CFR 1.1). Attention : l'expérience récente de nuit (61.57(b)) compte les décollages et atterrissages entre une heure après le coucher et une heure avant le lever du soleil." },
      { q: "Un exemple de calcul ?", a: "Genève – Londres Heathrow le 15 janvier 2027, bloc à bloc de 15:40 à 17:25 UTC. La nuit commence à 16:50 à Genève et à 17:01 à Heathrow : l'avion la rencontre en route, vers 16:57. Il faut donc noter 28 minutes de nuit sur 1 h 45 de vol." },
    ],
  },
  en: {
    metaTitle: "Night time calculator for your pilot logbook",
    description: "Work out the night time of a flight for your logbook (civil twilight, sun 6° below the horizon) from the airports and block times. Free, no account.",
    title: "Night flight time calculator",
    intro: "Night time is the time flown between the end of evening civil twilight and the beginning of morning civil twilight, when the sun is more than 6° below the horizon. Enter the airports and the times in UTC: the calculator follows the aircraft along the route, minute by minute, and counts the time flown at night.",
    faq: [
      { q: "When does night start for the logbook?", a: "Under EASA, night runs from the end of evening civil twilight to the beginning of morning civil twilight, when the centre of the sun is more than 6° below the horizon. Sunset is too early." },
      { q: "How is night time worked out in flight?", a: "The aircraft is at the departure airport until takeoff, then follows the great circle at a constant speed, then is at the arrival airport after landing. The sun's elevation is computed every minute at its position." },
      { q: "What about the FAA?", a: "For logging, the FAA also defines night from civil twilight (14 CFR 1.1). Note that night recency (61.57(b)) counts takeoffs and landings between one hour after sunset and one hour before sunrise." },
      { q: "Can you show a worked example?", a: "Geneva to London Heathrow on 15 January 2027, off-block 15:40 and on-block 17:25 UTC. Night starts at 16:50 in Geneva and at 17:01 at Heathrow: the aircraft meets it on the way, at about 16:57. That is 28 minutes of night time out of a 1:45 flight." },
    ],
  },
  es: {
    metaTitle: "Calculadora de tiempo nocturno para el libro de vuelo",
    description: "Calcule el tiempo nocturno de un vuelo para anotarlo en su libro de vuelo (crepúsculo civil, sol 6° por debajo del horizonte) a partir de los aeropuertos y las horas calzo a calzo. Gratis, sin cuenta.",
    title: "Calculadora de tiempo nocturno",
    intro: "El tiempo nocturno es el tiempo volado entre el final del crepúsculo civil vespertino y el inicio del crepúsculo civil matutino, con el sol a más de 6° bajo el horizonte. Indique los aeropuertos y las horas en UTC: la calculadora sigue a la aeronave a lo largo de la ruta, minuto a minuto, y cuenta el tiempo volado de noche.",
    faq: [
      { q: "¿Cuándo empieza la noche a efectos del libro de vuelo?", a: "Para EASA, la noche va desde el final del crepúsculo civil vespertino hasta el comienzo del crepúsculo civil matutino, es decir, mientras el centro del sol está más de 6° por debajo del horizonte. La puesta de sol es, por tanto, demasiado pronto." },
      { q: "¿Cómo se calcula el tiempo nocturno en vuelo?", a: "La aeronave está en el aeropuerto de salida hasta el despegue, después sigue la ortodrómica a velocidad constante y, tras el aterrizaje, está en el aeropuerto de llegada. La altura del sol se calcula cada minuto en su posición." },
      { q: "¿Y para la FAA?", a: "Para la anotación en el libro de vuelo, la FAA también define la noche a partir del crepúsculo civil (14 CFR 1.1). Atención: la experiencia reciente nocturna (61.57(b)) cuenta los despegues y aterrizajes realizados entre una hora después de la puesta de sol y una hora antes de la salida del sol." },
      { q: "¿Un ejemplo de cálculo?", a: "Ginebra – Londres Heathrow el 15 de enero de 2027, de calzo a calzo de 15:40 a 17:25 UTC. La noche empieza a las 16:50 en Ginebra y a las 17:01 en Heathrow: la aeronave la encuentra en ruta, hacia las 16:57. Son 28 minutos de noche en un vuelo de 1:45." },
    ],
  },
  de: {
    metaTitle: "Nachtzeit-Rechner für das Flugbuch",
    description: "Berechnen Sie die Nachtzeit eines Flugs für Ihr Flugbuch (bürgerliche Dämmerung, Sonne 6° unter dem Horizont) aus den Flughäfen und den Blockzeiten. Kostenlos, ohne Konto.",
    title: "Nachtzeit-Rechner",
    intro: "Nachtzeit ist die Flugzeit zwischen dem Ende der bürgerlichen Abenddämmerung und dem Beginn der bürgerlichen Morgendämmerung, wenn die Sonne mehr als 6° unter dem Horizont steht. Geben Sie die Flughäfen und die Zeiten in UTC ein: Der Rechner verfolgt das Luftfahrzeug Minute für Minute entlang der Strecke und zählt die bei Nacht geflogene Zeit.",
    faq: [
      { q: "Wann beginnt die Nacht für das Flugbuch?", a: "Nach EASA reicht die Nacht vom Ende der bürgerlichen Abenddämmerung bis zum Beginn der bürgerlichen Morgendämmerung, also solange der Mittelpunkt der Sonne mehr als 6° unter dem Horizont steht. Der Sonnenuntergang ist daher zu früh." },
      { q: "Wie wird die Nachtzeit im Flug berechnet?", a: "Das Luftfahrzeug befindet sich bis zum Start am Abflughafen, folgt dann mit konstanter Geschwindigkeit dem Großkreis und befindet sich nach der Landung am Zielflughafen. Die Sonnenhöhe wird jede Minute an seiner jeweiligen Position berechnet." },
      { q: "Und bei der FAA?", a: "Für die Eintragung im Flugbuch definiert auch die FAA die Nacht anhand der bürgerlichen Dämmerung (14 CFR 1.1). Achtung: Für die fortlaufende Flugerfahrung bei Nacht (61.57(b)) zählen Starts und Landungen zwischen einer Stunde nach Sonnenuntergang und einer Stunde vor Sonnenaufgang." },
      { q: "Ein Rechenbeispiel?", a: "Genf – London Heathrow am 15. Januar 2027, Off-Block 15:40 und On-Block 17:25 UTC. Die Nacht beginnt in Genf um 16:50 und in Heathrow um 17:01: Das Luftfahrzeug trifft unterwegs auf sie, gegen 16:57. Das sind 28 Minuten Nachtzeit bei 1:45 Flugzeit." },
    ],
  },
};

export const FDP: Record<Locale, ToolCopy> = {
  fr: {
    metaTitle: "Calculateur de FDP maximal EASA (ORO.FTL.205)",
    description: "Temps de service de vol (FDP) maximal selon l'heure de présentation et le nombre d'étapes : tableau EASA ORO.FTL.205 et EU-OPS Subpart Q. Gratuit, sans compte.",
    title: "Calculateur de FDP maximal",
    intro: "Le temps de service de vol (FDP) est la période qui commence à la présentation du membre d'équipage et se termine à l'arrêt des moteurs après la dernière étape. Heure de présentation et nombre d'étapes : le calculateur donne le temps de service de vol de base maximal, et l'heure de fin de FDP au plus tard.",
    faq: [
      { q: "Quelle est la FDP maximale EASA ?", a: "Pour un membre d'équipage acclimaté, le tableau 2 de ORO.FTL.205 donne 13 h pour 1 ou 2 étapes avec une présentation entre 06:00 et 13:29. On retire 30 minutes par étape à partir de la troisième, avec un minimum de 9 h. Les présentations en fin de journée et la nuit donnent moins." },
      { q: "Quelle heure utiliser ?", a: "L'heure de référence : l'heure locale de l'endroit où l'équipage est acclimaté, au moment de la présentation." },
      { q: "Les extensions sont-elles comprises ?", a: "Non. L'exploitant peut prolonger la FDP d'une heure au plus, deux fois au plus sur 7 jours consécutifs (ORO.FTL.205(d)), et le service fractionné ou le repos en vol peuvent aussi l'allonger. Le schéma FTL approuvé de votre exploitant prévaut toujours." },
    ],
  },
  en: {
    metaTitle: "EASA maximum FDP calculator (ORO.FTL.205)",
    description: "Maximum flight duty period from the reporting time and the number of sectors: EASA ORO.FTL.205 table and EU-OPS Subpart Q. Free, no account.",
    title: "Maximum FDP calculator",
    intro: "The flight duty period (FDP) is the time from reporting for duty until the engines are shut down after the last sector you operate. Reporting time and number of sectors: the calculator gives the maximum basic daily flight duty period, and the latest end of the FDP.",
    faq: [
      { q: "What is the EASA maximum FDP?", a: "For an acclimatised crew member, table 2 of ORO.FTL.205 gives 13 hours for 1 or 2 sectors when reporting between 06:00 and 13:29. Each sector from the third takes off 30 minutes, down to 9 hours. Late and night reports give less." },
      { q: "Which time should I use?", a: "The reference time: the local time where the crew is acclimatised, at the reporting time." },
      { q: "Are extensions included?", a: "No. The operator may extend the FDP by up to one hour, at most twice in 7 consecutive days (ORO.FTL.205(d)), and split duty or in-flight rest can extend it too. Your operator's approved FTL scheme always prevails." },
    ],
  },
  es: {
    metaTitle: "Calculadora del FDP máximo EASA (ORO.FTL.205)",
    description: "Periodo de actividad de vuelo (FDP) máximo según la hora de presentación y el número de sectores: tabla EASA ORO.FTL.205 y EU-OPS Subpart Q. Gratis, sin cuenta.",
    title: "Calculadora del FDP máximo",
    intro: "El periodo de actividad de vuelo (FDP) es el tiempo que va desde la presentación del tripulante hasta la parada de motores tras el último sector. Hora de presentación y número de sectores: la calculadora indica el periodo de actividad de vuelo diario básico máximo y la hora límite de fin del FDP.",
    faq: [
      { q: "¿Cuál es el FDP máximo EASA?", a: "Para un miembro de la tripulación aclimatado, la tabla 2 de ORO.FTL.205 establece 13 horas para 1 o 2 sectores con una presentación entre las 06:00 y las 13:29. Cada sector a partir del tercero resta 30 minutos, con un mínimo de 9 horas. Las presentaciones al final del día y de noche dan menos." },
      { q: "¿Qué hora debo utilizar?", a: "La hora de referencia: la hora local del lugar en el que la tripulación está aclimatada, en el momento de la presentación." },
      { q: "¿Se incluyen las ampliaciones?", a: "No. El operador puede ampliar el FDP en una hora como máximo, un máximo de dos veces en 7 días consecutivos (ORO.FTL.205(d)), y la actividad partida o el descanso a bordo también pueden prolongarlo. El esquema FTL aprobado de su operador prevalece siempre." },
    ],
  },
  de: {
    metaTitle: "Rechner für die maximale EASA-Flugdienstzeit (ORO.FTL.205)",
    description: "Maximale Flugdienstzeit (FDP) nach Meldezeit und Anzahl der Sektoren: Tabelle EASA ORO.FTL.205 und EU-OPS Subpart Q. Kostenlos, ohne Konto.",
    title: "Rechner für die maximale FDP",
    intro: "Die Flugdienstzeit (FDP) ist die Zeit von der Meldung zum Dienst bis zum Abstellen der Triebwerke nach dem letzten Sektor. Meldezeit und Anzahl der Sektoren: Der Rechner ermittelt die maximale tägliche Grund-Flugdienstzeit und das späteste Ende der FDP.",
    faq: [
      { q: "Wie lang ist die maximale FDP nach EASA?", a: "Für ein akklimatisiertes Besatzungsmitglied sieht Tabelle 2 von ORO.FTL.205 13 Stunden für 1 oder 2 Sektoren bei einer Meldezeit zwischen 06:00 und 13:29 vor. Ab dem dritten Sektor werden je 30 Minuten abgezogen, mindestens bleiben 9 Stunden. Späte Meldezeiten und Meldezeiten in der Nacht ergeben weniger." },
      { q: "Welche Uhrzeit ist maßgeblich?", a: "Die Referenzzeit: die Ortszeit des Ortes, an dem die Besatzung akklimatisiert ist, zum Zeitpunkt der Meldung." },
      { q: "Sind Verlängerungen berücksichtigt?", a: "Nein. Der Betreiber kann die FDP um höchstens eine Stunde verlängern, höchstens zweimal innerhalb von 7 aufeinanderfolgenden Tagen (ORO.FTL.205(d)); auch geteilter Dienst oder Ruhezeiten während des Fluges können sie verlängern. Die genehmigte FTL-Regelung Ihres Betreibers hat stets Vorrang." },
    ],
  },
};

const EASA_FCL = "https://www.easa.europa.eu/en/document-library/easy-access-rules/online-publications/easy-access-rules-aircrew?erules-id=ERULES-1963177438-10445";

export const RECENCY: Record<Locale, ToolCopy> = {
  fr: {
    metaTitle: "Calculateur d'expérience récente FCL.060 (3 atterrissages en 90 jours)",
    description: "Jusqu'à quand pouvez-vous transporter des passagers ? Saisissez vos derniers décollages et atterrissages : date de fin de l'expérience récente EASA FCL.060(b), de jour et de nuit. Gratuit, sans compte.",
    title: "Calculateur d'expérience récente",
    intro: "L'expérience récente (FCL.060) est le nombre minimal de décollages, d'approches et d'atterrissages à avoir faits dans les 90 derniers jours pour emmener des passagers. Saisissez vos derniers vols avec leurs décollages et atterrissages : le calculateur indique jusqu'à quand votre expérience récente EASA reste valide, de jour et de nuit.",
    faq: [
      { q: "Que demande FCL.060(b) ?", a: "Pour exploiter un aéronef en transport aérien commercial ou transporter des passagers, comme commandant de bord ou copilote : au moins 3 décollages, approches et atterrissages comme pilote aux commandes (« pilot flying ») dans les 90 jours précédents, sur un aéronef du même type ou de la même classe, ou sur un FFS représentant ce type ou cette classe (FCL.060(b)(1), texte en vigueur dans les Easy Access Rules de l'EASA)." },
      { q: "Et de nuit ?", a: "Comme commandant de bord de nuit : au moins 1 décollage, 1 approche et 1 atterrissage de nuit comme pilote aux commandes dans les 90 jours précédents, sur le même type ou la même classe ou un FFS, sauf si vous êtes titulaire d'une IR (FCL.060(b)(2))." },
      { q: "Et pour la FAA ?", a: "14 CFR 61.57(a) : pour être commandant de bord d'un aéronef transportant des personnes, au moins 3 décollages et 3 atterrissages dans les 90 jours précédents, comme seul manipulateur des commandes, sur un aéronef de la même catégorie, classe et type (si une qualification est requise) ; avec arrêt complet sur un train classique. De nuit (61.57(b)) : 3 décollages et 3 atterrissages avec arrêt complet entre une heure après le coucher et une heure avant le lever du soleil." },
      { q: "Comment la date de fin est-elle calculée ?", a: "On remonte vos vols du plus récent au plus ancien jusqu'au 3e décollage et au 3e atterrissage (1 de nuit pour la règle de nuit) : l'expérience reste valide tant que ce vol est dans les 90 jours précédents. Votre exploitant peut appliquer des exigences supplémentaires : son manuel d'exploitation prévaut." },
    ],
  },
  en: {
    metaTitle: "FCL.060 recency calculator (3 landings in 90 days)",
    description: "Until when may you carry passengers? Enter your last takeoffs and landings: end date of your EASA FCL.060(b) recent experience, by day and at night. Free, no account.",
    title: "Recency calculator",
    intro: "Recent experience (FCL.060) is the minimum number of take-offs, approaches and landings you must have flown in the last 90 days to carry passengers. Enter your last flights with their takeoffs and landings: the calculator shows until when your EASA recent experience stays valid, by day and at night.",
    faq: [
      { q: "What does FCL.060(b) require?", a: "At least 3 takeoffs, approaches and landings as pilot flying in the preceding 90 days. The rule applies to fly in commercial air transport or to carry passengers, as PIC or co-pilot. They count in an aircraft of the same type or class, or in an FFS representing it (FCL.060(b)(1), current text in EASA's Easy Access Rules)." },
      { q: "And at night?", a: "At least 1 takeoff, approach and landing at night as pilot flying in the preceding 90 days, to act as PIC at night. The same type or class, or an FFS, counts. Holders of an IR are exempt (FCL.060(b)(2))." },
      { q: "What about the FAA?", a: "14 CFR 61.57(a): to act as PIC of an aircraft carrying persons, at least 3 takeoffs and 3 landings in the preceding 90 days as sole manipulator of the flight controls, in an aircraft of the same category, class and type (if a class or type rating is required); to a full stop in a tailwheel airplane. At night (61.57(b)): 3 takeoffs and 3 landings to a full stop between 1 hour after sunset and 1 hour before sunrise." },
      { q: "How is the end date worked out?", a: "The calculator walks your flights back from the latest to the 3rd takeoff and the 3rd landing (1 at night for the night rule). Your recency stays valid while that flight is within the preceding 90 days. Your operator may apply further requirements, and its operations manual prevails." },
    ],
  },
  es: {
    metaTitle: "Calculadora de experiencia reciente FCL.060 (3 aterrizajes en 90 días)",
    description: "¿Hasta cuándo puede transportar pasajeros? Introduzca sus últimos despegues y aterrizajes: fecha de fin de su experiencia reciente EASA FCL.060(b), de día y de noche. Gratis, sin cuenta.",
    title: "Calculadora de experiencia reciente",
    intro: "La experiencia reciente (FCL.060) es el número mínimo de despegues, aproximaciones y aterrizajes realizados en los últimos 90 días para llevar pasajeros. Introduzca sus últimos vuelos con sus despegues y aterrizajes: la calculadora indica hasta cuándo sigue siendo válida su experiencia reciente EASA, de día y de noche.",
    faq: [
      { q: "¿Qué exige FCL.060(b)?", a: "Para operar una aeronave en transporte aéreo comercial o transportar pasajeros, como piloto al mando o copiloto: al menos 3 despegues, aproximaciones y aterrizajes como piloto a los mandos («pilot flying») en los 90 días anteriores, en una aeronave del mismo tipo o clase, o en un FFS que represente ese tipo o clase (FCL.060(b)(1), texto vigente en las Easy Access Rules de EASA)." },
      { q: "¿Y de noche?", a: "Como piloto al mando de noche: al menos 1 despegue, 1 aproximación y 1 aterrizaje de noche como piloto a los mandos en los 90 días anteriores, en el mismo tipo o clase o en un FFS, salvo que sea titular de una IR (FCL.060(b)(2))." },
      { q: "¿Y para la FAA?", a: "14 CFR 61.57(a): para actuar como piloto al mando de una aeronave que transporte personas, al menos 3 despegues y 3 aterrizajes en los 90 días anteriores, como único manipulador de los mandos de vuelo, en una aeronave de la misma categoría, clase y tipo (si se requiere una habilitación de clase o de tipo); con parada completa en un avión con rueda de cola. De noche (61.57(b)): 3 despegues y 3 aterrizajes con parada completa entre una hora después de la puesta de sol y una hora antes de la salida del sol." },
      { q: "¿Cómo se calcula la fecha de fin?", a: "Se recorren sus vuelos del más reciente al más antiguo hasta el 3.er despegue y el 3.er aterrizaje (1 de noche para la regla nocturna): la experiencia sigue siendo válida mientras ese vuelo esté dentro de los 90 días anteriores. Su operador puede aplicar requisitos adicionales: su manual de operaciones prevalece." },
    ],
  },
  de: {
    metaTitle: "Rechner für die fortlaufende Flugerfahrung FCL.060 (3 Landungen in 90 Tagen)",
    description: "Bis wann dürfen Sie Fluggäste befördern? Geben Sie Ihre letzten Starts und Landungen ein: Enddatum Ihrer fortlaufenden Flugerfahrung nach EASA FCL.060(b), am Tag und bei Nacht. Kostenlos, ohne Konto.",
    title: "Rechner für die fortlaufende Flugerfahrung",
    intro: "Die fortlaufende Flugerfahrung (FCL.060) ist die Mindestzahl an Starts, Anflügen und Landungen in den letzten 90 Tagen, um Fluggäste zu befördern. Geben Sie Ihre letzten Flüge mit Starts und Landungen ein: Der Rechner zeigt, bis wann Ihre fortlaufende Flugerfahrung nach EASA gültig bleibt, am Tag und bei Nacht.",
    faq: [
      { q: "Was verlangt FCL.060(b)?", a: "Um ein Luftfahrzeug im gewerblichen Luftverkehr zu betreiben oder Fluggäste zu befördern, als verantwortlicher Pilot oder Kopilot: mindestens 3 Starts, Anflüge und Landungen als steuernder Pilot („pilot flying“) in den vorangegangenen 90 Tagen, in einem Luftfahrzeug desselben Musters oder derselben Klasse oder in einem FFS, der dieses Muster bzw. diese Klasse darstellt (FCL.060(b)(1), geltender Wortlaut in den Easy Access Rules der EASA)." },
      { q: "Und bei Nacht?", a: "Als verantwortlicher Pilot bei Nacht: mindestens 1 Start, 1 Anflug und 1 Landung bei Nacht als steuernder Pilot in den vorangegangenen 90 Tagen, im selben Muster oder in derselben Klasse oder in einem FFS, es sei denn, Sie sind Inhaber einer IR (FCL.060(b)(2))." },
      { q: "Und bei der FAA?", a: "14 CFR 61.57(a): Um als verantwortlicher Pilot ein Luftfahrzeug mit Personen an Bord zu führen, mindestens 3 Starts und 3 Landungen in den vorangegangenen 90 Tagen als alleiniger Bediener der Steuerorgane, in einem Luftfahrzeug derselben Kategorie, Klasse und desselben Musters (sofern eine Klassen- oder Musterberechtigung erforderlich ist); bei Spornradflugzeugen bis zum vollständigen Stillstand. Bei Nacht (61.57(b)): 3 Starts und 3 Landungen bis zum vollständigen Stillstand zwischen einer Stunde nach Sonnenuntergang und einer Stunde vor Sonnenaufgang." },
      { q: "Wie wird das Enddatum berechnet?", a: "Ihre Flüge werden vom jüngsten zum ältesten zurückverfolgt, bis zum 3. Start und zur 3. Landung (1 bei Nacht für die Nachtregel): Die Erfahrung bleibt gültig, solange dieser Flug innerhalb der vorangegangenen 90 Tage liegt. Ihr Betreiber kann zusätzliche Anforderungen stellen: Sein Betriebshandbuch hat Vorrang." },
    ],
  },
};
export const RECENCY_SOURCES = [
  { label: "EASA Easy Access Rules for Aircrew, FCL.060", url: EASA_FCL },
  { label: "14 CFR 61.57 (eCFR)", url: "https://www.ecfr.gov/current/title-14/chapter-I/subchapter-D/part-61/subpart-A/section-61.57" },
];
