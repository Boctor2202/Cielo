import { START_STEPS, type StartStep } from "./gettingStarted";

/**
 * Tutorial mode: the app lights up the button to press and says what to do, chapter by chapter, on the pilot's own
 * screens (nothing is simulated). The chapters are the steps of « Getting started » plus a first flight entered by
 * hand. The script and its texts live here, shared by the app and the website; each draws its own highlight.
 */
export type CoachChapter = StartStep | "flight";
export const COACH_CHAPTERS: readonly CoachChapter[] = ["profile", "licences", "import", "roster", "flight", "signature", "roger", "tour"];

export interface CoachStep {
  /** the element lit up (a `Coach` wrapper in the app, `data-coach` on the website); also the key of its text */
  target: string;
  /** "tap": goes on when the pilot presses the lit element; "next": a field, goes on with the Next button */
  on: "tap" | "next";
  /** a step that exists on one platform only */
  only?: "app" | "web";
  /** the key of its text, when it is not the element's own */
  text?: string;
  /** something to read first: the page is not moved to the element, a "Show me" link does it */
  review?: boolean;
}

const tap = (target: string, only?: CoachStep["only"]): CoachStep => ({ target, on: "tap", only });
const next = (target: string, only?: CoachStep["only"]): CoachStep => ({ target, on: "next", only });

const SCRIPT: Record<CoachChapter, CoachStep[]> = {
  profile: [tap("start.profile"), tap("profile.edit", "web"), next("profile.name"), next("profile.base"), next("profile.authority"), tap("profile.save")],
  licences: [tap("start.licences"), tap("docs.add"), next("doc.kind"), next("doc.dates"), tap("doc.save")],
  import: [tap("start.import"), tap("import.file"), { target: "import.confirm", on: "tap", review: true }],
  flight: [{ target: "tab.new", on: "tap", text: "flight.new" }, next("flight.route"), next("flight.clocks"), next("flight.aircraft"), tap("flight.save")],
  roster: [tap("start.roster"), tap("roster.open"), next("roster.how"), next("roster.url"), tap("roster.subscribe")],
  signature: [tap("start.signature"), next("sig.draw"), tap("sig.save")],
  roger: [tap("start.roger"), tap("roger.ask")],
  tour: [next("tab.home"), next("tab.logbook"), next("tab.new"), next("tab.activity"), next("tab.career"), next("tab.account")],
};

export const coachSteps = (chapter: CoachChapter, platform: "app" | "web"): CoachStep[] => SCRIPT[chapter].filter((s) => !s.only || s.only === platform);

/**
 * The step to show, given the elements on the screen: the current one; else the nearest one after it (the pilot went
 * ahead); else the last one before it (a form closed without saving). None on screen: nothing is shown, never a
 * highlight in the wrong place.
 */
export function coachStepAt(steps: readonly CoachStep[], index: number, visible: (target: string) => boolean): number | null {
  const from = Math.max(0, Math.min(index, steps.length - 1));
  for (let i = from; i < steps.length; i++) if (visible(steps[i]!.target)) return i;
  for (let i = from - 1; i >= 0; i--) if (visible(steps[i]!.target)) return i;
  return null;
}

export interface CoachProgress {
  /** « Getting started » as shown to this pilot (without Roger when the account does not have it) */
  steps: readonly { id: StartStep; done: boolean }[];
  /** a flight was entered by hand */
  manualFlight: boolean;
  skipped: readonly CoachChapter[];
}

export const coachDone = (chapter: CoachChapter, p: Pick<CoachProgress, "steps" | "manualFlight">): boolean =>
  chapter === "flight" ? p.manualFlight : (p.steps.find((s) => s.id === chapter)?.done ?? true);

/** The first chapter neither done nor skipped; null when nothing is left. */
export const nextCoachChapter = (p: CoachProgress): CoachChapter | null => COACH_CHAPTERS.find((c) => !coachDone(c, p) && !p.skipped.includes(c)) ?? null;

/**
 * The chapter after this one, once it is finished or skipped. The tour of the app always comes last, even for a pilot
 * who has done everything: the tutorial ends on its closing message, never by vanishing. Null after the tour.
 */
export const coachAfter = (chapter: CoachChapter, p: CoachProgress): CoachChapter | null => nextCoachChapter(p) ?? (chapter === "tour" ? null : "tour");

/**
 * Whether the mode is on: the pilot's own choice, else on for a brand-new logbook only (nothing entered yet). A pilot
 * who already uses Geardown never sees it start by itself.
 */
export function coachOn(choice: boolean | null, s: { steps: CoachProgress["steps"]; flights: number }): boolean {
  if (choice !== null) return choice;
  return s.flights === 0 && s.steps.length > 0 && START_STEPS.every((id) => !s.steps.find((x) => x.id === id)?.done);
}

/* ------------------------------------------------------------------ texts */

export type CoachLocale = "en" | "fr" | "de" | "es";
export const COACH_UI_KEYS = ["title", "next", "finish", "skip", "stop", "show", "goOn", "done", "allDone", "start", "setting", "settingHint", "on", "off", "news", "newsShow", "newsClose", "newsSetting", "newsHint"] as const;
export type CoachUiKey = (typeof COACH_UI_KEYS)[number];

const UI: Record<CoachLocale, Record<CoachUiKey, string>> = {
  en: {
    title: "Tutorial", next: "Next", finish: "Finish", skip: "Next chapter", stop: "Turn off", show: "Show me", goOn: "Continue",
    done: "Done. This step is ticked.", allDone: "That's the tour. You can start the tutorial again from your account.",
    start: "Guide me", setting: "Tutorial mode", settingHint: "Lights up the button to press and tells you what to do.", on: "On", off: "Off",
    news: "New feature!", newsShow: "Show me", newsClose: "Close", newsSetting: "New features", newsHint: "Shows you each new feature when you open Geardown.",
  },
  fr: {
    title: "Tutoriel", next: "Suivant", finish: "Terminer", skip: "Chapitre suivant", stop: "Désactiver", show: "Montrer", goOn: "Continuer",
    done: "C'est fait. L'étape est cochée.", allDone: "Vous avez fait le tour. Le tutoriel se relance depuis votre compte.",
    start: "Me guider", setting: "Mode tutoriel", settingHint: "Met en lumière le bouton à toucher et dit quoi faire.", on: "Activé", off: "Désactivé",
    news: "Nouvelle fonctionnalité !", newsShow: "Me montrer", newsClose: "Fermer", newsSetting: "Nouvelles fonctionnalités", newsHint: "Vous montre chaque nouveauté à l'ouverture de Geardown.",
  },
  de: {
    title: "Tutorial", next: "Weiter", finish: "Fertig", skip: "Nächstes Kapitel", stop: "Ausschalten", show: "Zeigen", goOn: "Fortfahren",
    done: "Erledigt. Der Schritt ist abgehakt.", allDone: "Das war der Rundgang. Das Tutorial lässt sich im Konto neu starten.",
    start: "Führe mich", setting: "Tutorial-Modus", settingHint: "Hebt die richtige Schaltfläche hervor und sagt, was zu tun ist.", on: "Ein", off: "Aus",
    news: "Neue Funktion!", newsShow: "Zeigen", newsClose: "Schließen", newsSetting: "Neue Funktionen", newsHint: "Zeigt Ihnen jede neue Funktion beim Öffnen von Geardown.",
  },
  es: {
    title: "Tutorial", next: "Siguiente", finish: "Terminar", skip: "Capítulo siguiente", stop: "Desactivar", show: "Mostrar", goOn: "Continuar",
    done: "Hecho. El paso queda marcado.", allDone: "Eso es todo. Puede volver a iniciar el tutorial desde su cuenta.",
    start: "Guiarme", setting: "Modo tutorial", settingHint: "Resalta el botón que debe pulsar y le dice qué hacer.", on: "Activado", off: "Desactivado",
    news: "¡Nueva función!", newsShow: "Mostrar", newsClose: "Cerrar", newsSetting: "Nuevas funciones", newsHint: "Le muestra cada novedad al abrir Geardown.",
  },
};

const CHAPTER: Record<CoachLocale, Record<CoachChapter, string>> = {
  en: { profile: "Your profile", licences: "Licences and medical", import: "Past flights", flight: "A flight", roster: "Your roster", signature: "Your signature", roger: "Roger", tour: "Around the app" },
  fr: { profile: "Votre profil", licences: "Licences et médical", import: "Vols passés", flight: "Un vol", roster: "Votre planning", signature: "Votre signature", roger: "Roger", tour: "Tour de l'app" },
  de: { profile: "Ihr Profil", licences: "Lizenzen und Medical", import: "Frühere Flüge", flight: "Ein Flug", roster: "Ihr Dienstplan", signature: "Ihre Unterschrift", roger: "Roger", tour: "Rundgang" },
  es: { profile: "Su perfil", licences: "Licencias y certificado médico", import: "Vuelos anteriores", flight: "Un vuelo", roster: "Su programación", signature: "Su firma", roger: "Roger", tour: "Recorrido" },
};

/** target → [en, fr, de, es] */
const TEXT: Record<string, [string, string, string, string]> = {
  "start.profile": ["Start here: open your profile.", "Commencez ici : ouvrez votre profil.", "Beginnen Sie hier: Öffnen Sie Ihr Profil.", "Empiece aquí: abra su perfil."],
  "profile.edit": ["Open the form with this button.", "Ouvrez le formulaire avec ce bouton.", "Öffnen Sie das Formular mit dieser Schaltfläche.", "Abra el formulario con este botón."],
  "profile.name": ["Enter your name as it appears on your licence.", "Indiquez votre nom, comme sur votre licence.", "Geben Sie Ihren Namen wie in der Lizenz ein.", "Escriba su nombre tal como figura en su licencia."],
  "profile.types": ["Type a name, such as Latitude or A320, then pick your aircraft.", "Tapez un nom, par exemple Latitude ou A320, puis choisissez votre avion.", "Geben Sie einen Namen ein, etwa Latitude oder A320, und wählen Sie Ihr Muster.", "Escriba un nombre, por ejemplo Latitude o A320, y elija su aeronave."],
  "profile.base": ["Enter your home base: ICAO code, IATA code or name.", "Indiquez votre base : code OACI, IATA ou nom.", "Geben Sie Ihre Heimatbasis ein: ICAO-Code, IATA-Code oder Name.", "Indique su base: código OACI, IATA o nombre."],
  "profile.authority": ["Choose the authority of your licence: it sets the rules and formats.", "Choisissez l'autorité de votre licence : elle fixe les règles et les formats.", "Wählen Sie die Behörde Ihrer Lizenz: Sie bestimmt Regeln und Formate.", "Elija la autoridad de su licencia: determina las reglas y los formatos."],
  "profile.save": ["Save your profile.", "Enregistrez votre profil.", "Speichern Sie Ihr Profil.", "Guarde su perfil."],
  "start.licences": ["Now your licences and your medical.", "Passons à vos licences et à votre médical.", "Nun zu Ihren Lizenzen und Ihrem Medical.", "Ahora, sus licencias y su certificado médico."],
  "docs.add": ["Add a document with this button.", "Ajoutez un document avec ce bouton.", "Fügen Sie hiermit ein Dokument hinzu.", "Añada un documento con este botón."],
  "doc.kind": ["Choose what it is: licence, medical, rating…", "Choisissez de quoi il s'agit : licence, médical, qualification…", "Wählen Sie die Art: Lizenz, Medical, Berechtigung…", "Elija de qué se trata: licencia, certificado médico, habilitación…"],
  "doc.dates": ["Enter the dates. Geardown reminds you before a document expires.", "Entrez les dates. Geardown vous prévient avant l'échéance d'un document.", "Geben Sie die Daten ein. Geardown erinnert Sie, bevor ein Dokument abläuft.", "Introduzca las fechas. Geardown le avisa antes de que caduque un documento."],
  "doc.save": ["Save the document.", "Enregistrez le document.", "Speichern Sie das Dokument.", "Guarde el documento."],
  "start.import": ["Bring in your past flights. No earlier logbook? Go to the next chapter.", "Récupérez vos vols passés. Pas d'ancien carnet ? Passez au chapitre suivant.", "Übernehmen Sie Ihre bisherigen Flüge. Kein früheres Flugbuch? Weiter zum nächsten Kapitel.", "Recupere sus vuelos anteriores. ¿No tiene otro logbook? Pase al capítulo siguiente."],
  "import.file": ["Choose the file of your old logbook: PDF, spreadsheet or CSV.", "Choisissez le fichier de votre ancien carnet : PDF, tableur ou CSV.", "Wählen Sie die Datei Ihres alten Flugbuchs: PDF, Tabelle oder CSV.", "Elija el archivo de su antiguo logbook: PDF, hoja de cálculo o CSV."],
  "import.confirm": ["Check the flights that were read, then confirm.", "Vérifiez les vols lus, puis confirmez.", "Prüfen Sie die gelesenen Flüge und bestätigen Sie.", "Compruebe los vuelos leídos y confirme."],
  "flight.new": ["Press + to enter a flight. None to enter now? Go to the next chapter.", "Appuyez sur + pour saisir un vol. Aucun vol à saisir ? Passez au chapitre suivant.", "Drücken Sie +, um einen Flug einzutragen. Gerade keiner? Weiter zum nächsten Kapitel.", "Pulse + para introducir un vuelo. ¿Ninguno ahora? Pase al capítulo siguiente."],
  "flight.route": ["Enter the departure and the arrival.", "Indiquez le départ et l'arrivée.", "Geben Sie Start und Ziel ein.", "Indique la salida y la llegada."],
  "flight.clocks": ["Enter the times in UTC. Totals and night time are worked out for you.", "Entrez les heures en UTC. Les totaux et la nuit se calculent seuls.", "Geben Sie die Zeiten in UTC ein. Summen und Nachtzeit werden berechnet.", "Introduzca las horas en UTC. Los totales y la noche se calculan solos."],
  "flight.aircraft": ["Choose the aircraft, then check your function on board.", "Choisissez l'avion, puis vérifiez votre fonction à bord.", "Wählen Sie das Luftfahrzeug und prüfen Sie Ihre Funktion an Bord.", "Elija la aeronave y compruebe su función a bordo."],
  "flight.save": ["Save: the flight joins your logbook.", "Enregistrez : le vol rejoint votre carnet.", "Speichern: Der Flug kommt in Ihr Flugbuch.", "Guarde: el vuelo se añade a su logbook."],
  "start.roster": ["Import your roster with a link: your flights arrive by themselves.", "Importez votre planning avec un lien : vos vols arrivent tout seuls.", "Importieren Sie Ihren Dienstplan über einen Link: Ihre Flüge kommen von selbst.", "Importe su programación con un enlace: sus vuelos llegan solos."],
  "roster.open": ["Open this to import your roster with a link.", "Ouvrez ici l'import du planning par lien.", "Öffnen Sie hier den Import per Link.", "Abra aquí la importación por enlace."],
  "roster.how": ["No link yet? Here is where to find it: your crew portal or roster app, iCloud, Google or Outlook.", "Pas encore de lien ? Voici où le trouver : portail équipage ou app de planning, iCloud, Google ou Outlook.", "Noch kein Link? Hier finden Sie ihn: Crew-Portal oder Dienstplan-App, iCloud, Google oder Outlook.", "¿Aún no tiene el enlace? Aquí se indica dónde está: portal de tripulación o app de programación, iCloud, Google u Outlook."],
  "roster.url": ["Paste the link here. It starts with webcal:// or https://.", "Collez le lien ici. Il commence par webcal:// ou https://.", "Fügen Sie den Link hier ein. Er beginnt mit webcal:// oder https://.", "Pegue el enlace aquí. Empieza por webcal:// o https://."],
  "roster.subscribe": ["Connect: Geardown reads the link now, then every hour.", "Connectez : Geardown lit le lien maintenant, puis toutes les heures.", "Verbinden: Geardown liest den Link jetzt und danach jede Stunde.", "Conecte: Geardown lee el enlace ahora y después cada hora."],
  "start.signature": ["Now your signature, to sign your flights and pages.", "Votre signature, pour signer vos vols et vos pages.", "Nun Ihre Unterschrift, um Flüge und Seiten zu unterschreiben.", "Ahora su firma, para firmar sus vuelos y sus páginas."],
  "sig.draw": ["Sign in this box.", "Signez dans ce cadre.", "Unterschreiben Sie in diesem Feld.", "Firme en este recuadro."],
  "sig.save": ["Save your signature.", "Enregistrez votre signature.", "Speichern Sie Ihre Unterschrift.", "Guarde su firma."],
  "start.roger": ["Meet Roger, the assistant that knows your logbook.", "Voici Roger, l'assistant qui connaît votre carnet.", "Das ist Roger, der Assistent, der Ihr Flugbuch kennt.", "Este es Roger, el asistente que conoce su logbook."],
  "roger.ask": ["Ask a question, or press one of the examples.", "Posez une question, ou choisissez un exemple.", "Stellen Sie eine Frage oder wählen Sie ein Beispiel.", "Haga una pregunta o elija un ejemplo."],
  "coach.setting": ["It is here. Turn it on: Geardown lights up each button and guides you step by step.", "C'est ici. Activez-le : Geardown éclaire chaque bouton et vous guide pas à pas.", "Hier ist er. Schalten Sie ihn ein: Geardown hebt jede Schaltfläche hervor und führt Sie Schritt für Schritt.", "Está aquí. Actívelo: Geardown resalta cada botón y le guía paso a paso."],
  "ftl.margin": ["The limit closest to being reached, with the time left. The others are below. Indicative figures.", "La limite la plus proche, avec le temps restant. Les autres sont en dessous. Chiffres indicatifs.", "Die nächste Grenze mit der verbleibenden Zeit. Die anderen stehen darunter. Angaben unverbindlich.", "El límite más próximo, con el tiempo restante. Los demás están debajo. Cifras orientativas."],
  "activity.roster": ["Your next duties. Press to open the whole roster.", "Vos prochains services. Touchez pour ouvrir tout le roster.", "Ihre nächsten Dienste. Tippen Sie, um den ganzen Dienstplan zu öffnen.", "Sus próximos servicios. Pulse para abrir toda la programación."],
  "flight.more": ["Approaches, night, remarks and the rest are here. Leave it open and it stays open next time.", "Les approches, la nuit, les remarques et le reste sont ici. Laissez-le ouvert : il le restera la prochaine fois.", "Anflüge, Nacht, Bemerkungen und der Rest sind hier. Bleibt es offen, ist es auch beim nächsten Mal offen.", "Las aproximaciones, la noche, las observaciones y el resto están aquí. Si lo deja abierto, seguirá abierto la próxima vez."],
  "aircraft.edit": [
    "Open an aircraft to correct its registration, type or operator. Geardown asks whether its flights follow.",
    "Ouvrez un avion pour corriger son immatriculation, son type ou son exploitant. Geardown demande si ses vols suivent.",
    "Öffnen Sie ein Luftfahrzeug, um Kennzeichen, Muster oder Betreiber zu korrigieren. Geardown fragt, ob die Flüge folgen.",
    "Abra una aeronave para corregir su matrícula, tipo u operador. Geardown pregunta si sus vuelos se corrigen también.",
  ],
  "stats.crew": [
    "The Crew tab: the people you flew with, your hours together, and names to merge when one person is written two ways.",
    "L'onglet Équipage : les personnes avec qui vous avez volé, vos heures ensemble, et les noms à fusionner quand une personne est écrite de deux façons.",
    "Der Reiter Crew: mit wem Sie geflogen sind, Ihre gemeinsamen Stunden und Namen zum Zusammenführen, wenn eine Person zweimal vorkommt.",
    "La pestaña Tripulación: con quién ha volado, sus horas juntos y los nombres que fusionar cuando una persona aparece de dos formas.",
  ],
  "settings.widgets": [
    "How to add a widget to the home screen or the Lock Screen.",
    "Comment ajouter un widget à l'écran d'accueil ou à l'écran verrouillé.",
    "So fügen Sie dem Home-Bildschirm oder dem Sperrbildschirm ein Widget hinzu.",
    "Cómo añadir un widget a la pantalla de inicio o a la pantalla bloqueada.",
  ],
  "stats.byType": ["PIC, SIC, dual and cross-country on each type. Night, IFR and landings are here too.", "PIC, SIC, double commande et navigation sur chaque type. La nuit, l'IFR et les atterrissages y sont aussi.", "PIC, SIC, Dual und Überland je Muster. Nacht, IFR und Landungen stehen ebenfalls hier.", "PIC, SIC, doble mando y travesía en cada tipo. La noche, el IFR y los aterrizajes también están aquí."],
  "logbook.cards": ["Cards, compact list: choose here. Your choice is kept.", "Cartes ou liste compacte : choisissez ici. Votre choix est gardé.", "Karten oder kompakte Liste: Wählen Sie hier. Ihre Wahl bleibt erhalten.", "Tarjetas o lista compacta: elija aquí. Su elección se conserva."],
  "logbook.month": [
    "Filters: choose a month, in one year or in every year: the list and the totals follow.",
    "Filtres : choisissez un mois, dans une année ou dans toutes : la liste et les totaux suivent.",
    "Filter: Wählen Sie einen Monat, in einem Jahr oder in allen: Liste und Summen folgen.",
    "Filtros: elija un mes, de un año o de todos: la lista y los totales se adaptan.",
  ],
  "jobs.search": [
    "Search the offers here. Touch one to see its criteria against your logbook.",
    "Cherchez dans les offres ici. Touchez-en une pour voir ses critères face à votre carnet.",
    "Suchen Sie hier in den Angeboten. Tippen Sie eines an, um seine Kriterien mit Ihrem Flugbuch zu vergleichen.",
    "Busque aquí entre las ofertas. Toque una para ver sus requisitos frente a su logbook.",
  ],
  "stats.retro": [
    "Tap here to save your retrospective as a video.",
    "Touchez ici pour enregistrer votre rétrospective en vidéo.",
    "Tippen Sie hier, um Ihren Rückblick als Video zu sichern.",
    "Toque aquí para descargar su retrospectiva en vídeo.",
  ],
  "tab.home": ["Home: your hours, your expiries and your next flights at a glance.", "Accueil : vos heures, vos échéances et vos prochains vols d'un coup d'œil.", "Start: Stunden, Ablaufdaten und nächste Flüge auf einen Blick.", "Inicio: sus horas, sus vencimientos y sus próximos vuelos de un vistazo."],
  "tab.logbook": ["Logbook: all your flights, to search, filter and correct.", "Carnet : tous vos vols, à chercher, filtrer et corriger.", "Flugbuch: alle Flüge zum Suchen, Filtern und Korrigieren.", "Logbook: todos sus vuelos, para buscar, filtrar y corregir."],
  "tab.new": ["This button adds a flight.", "Ce bouton ajoute un vol.", "Diese Schaltfläche fügt einen Flug hinzu.", "Este botón añade un vuelo."],
  "tab.activity": ["Activity: roster, duty limits, layovers and time zones.", "Activité : planning, limites de temps de service, escales et fuseaux.", "Aktivität: Dienstplan, Dienstzeitgrenzen, Layovers und Zeitzonen.", "Actividad: programación, límites de actividad, escalas y husos horarios."],
  "tab.career": ["Career: statistics, experience and CV.", "Carrière : statistiques, expérience et CV.", "Karriere: Statistiken, Erfahrung und Lebenslauf.", "Carrera: estadísticas, experiencia y CV."],
  "tab.account": ["Your account: profile, licences, export and settings.", "Votre compte : profil, licences, export et réglages.", "Ihr Konto: Profil, Lizenzen, Export und Einstellungen.", "Su cuenta: perfil, licencias, exportación y ajustes."],
};

const LOCALES: CoachLocale[] = ["en", "fr", "de", "es"];
const lang = (l: string): CoachLocale => (LOCALES.includes(l as CoachLocale) ? (l as CoachLocale) : "en");
export const coachUi = (key: CoachUiKey, locale: string): string => UI[lang(locale)][key];
export const coachChapterName = (chapter: CoachChapter, locale: string): string => CHAPTER[lang(locale)][chapter];
export const coachText = (target: string, locale: string): string => TEXT[target]?.[LOCALES.indexOf(lang(locale))] ?? "";

const ROSTER_DONE: Record<CoachLocale, string> = {
  en: "Your roster is connected. New duties and changes come in by themselves.",
  fr: "Votre planning est connecté. Les nouveaux services et les changements arrivent tout seuls.",
  de: "Ihr Dienstplan ist verbunden. Neue Dienste und Änderungen kommen von selbst.",
  es: "Su programación está conectada. Los servicios nuevos y los cambios llegan solos.",
};
/** The closing message of a chapter. */
export const coachEnd = (chapter: CoachChapter, locale: string): string =>
  chapter === "tour" ? coachUi("allDone", locale) : chapter === "roster" ? ROSTER_DONE[lang(locale)] : coachUi("done", locale);

/* ------------------------------------------------------------- new features */

/**
 * A new feature, shown by the tutorial when the pilot opens Geardown: « New feature! », what it does, then « Show me »
 * opens its page and lights up the button. Each one is shown once per device.
 *
 * To announce a feature: add it at the END of COACH_NEWS, mark its elements (<Coach id> in the app, data-coach on the
 * website) and give their texts in TEXT.
 */
export interface CoachNews {
  /** kept on the device once seen: never reuse nor rename one */
  id: string;
  /** when it was published: a pilot who signed up later finds it as part of Geardown, not as news */
  since: string;
  /** the page to open; a platform left out does not announce it */
  open: { app?: string; web?: string };
  /** who can use it, the others would land on the paywall: "max", a plan with every feature; "write", any live plan */
  needs?: "max" | "write";
  steps: CoachStep[];
  /** [en, fr, de, es] */
  name: [string, string, string, string];
  text: [string, string, string, string];
}

export const COACH_NEWS: CoachNews[] = [
  {
    id: "tutorial",
    since: "2026-12-27T14:00:00Z",
    open: { app: "/more", web: "/app/parametres?s=display" },
    steps: [next("coach.setting")],
    name: ["Tutorial mode", "Le mode tutoriel", "Der Tutorial-Modus", "El modo tutorial"],
    text: [
      "Geardown can now guide you: the button to press lights up, and a message tells you what to do.",
      "Geardown peut maintenant vous guider : le bouton à toucher s'éclaire et un message vous dit quoi faire.",
      "Geardown kann Sie jetzt führen: Die richtige Schaltfläche leuchtet auf und ein Hinweis sagt, was zu tun ist.",
      "Geardown ahora puede guiarle: el botón que debe pulsar se ilumina y un mensaje le dice qué hacer.",
    ],
  },
  {
    id: "ftl.margin",
    since: "2026-12-27T21:48:00Z",
    open: { app: "/ftl", web: "/app/ftl" },
    needs: "max",
    steps: [next("ftl.margin")],
    name: ["What you can still fly", "Ce qu'il vous reste à voler", "Was Sie noch fliegen können", "Lo que aún puede volar"],
    text: [
      "The duty limits now show the hours you have left, and which limit comes first.",
      "Les limites FTL montrent maintenant les heures qu'il vous reste, et la limite qui arrive en premier.",
      "Die FTL-Grenzen zeigen jetzt die verbleibenden Stunden und welche Grenze zuerst erreicht wird.",
      "Los límites FTL muestran ahora las horas que le quedan y qué límite llega primero.",
    ],
  },
  {
    id: "activity.roster",
    since: "2026-12-27T22:22:00Z",
    open: { app: "/activity" },
    needs: "max",
    steps: [next("activity.roster")],
    name: ["Your roster in Activity", "Votre roster dans Activité", "Ihr Dienstplan unter Aktivität", "Su programación en Actividad"],
    text: [
      "Your next duties now show as soon as you open Activity.",
      "Vos prochains services s'affichent maintenant dès que vous ouvrez Activité.",
      "Ihre nächsten Dienste erscheinen jetzt, sobald Sie Aktivität öffnen.",
      "Sus próximos servicios aparecen ahora en cuanto abre Actividad.",
    ],
  },
  {
    id: "flight.more",
    since: "2026-12-27T22:22:00Z",
    open: { app: "/flight/new", web: "/app/carnet/nouveau" },
    needs: "write",
    steps: [next("flight.more")],
    name: ["A shorter flight form", "Une saisie de vol plus courte", "Ein kürzeres Flugformular", "Un formulario de vuelo más corto"],
    text: [
      "A new flight now shows the essentials, with the function of your last flight already chosen.",
      "Un nouveau vol montre maintenant l'essentiel, avec la fonction de votre dernier vol déjà choisie.",
      "Ein neuer Flug zeigt jetzt das Wesentliche, mit der Funktion Ihres letzten Fluges schon gewählt.",
      "Un vuelo nuevo muestra ahora lo esencial, con la función de su último vuelo ya elegida.",
    ],
  },
  {
    id: "stats.byType",
    since: "2026-12-28T09:32:00Z",
    open: { app: "/stats", web: "/app/statistiques" },
    steps: [next("stats.byType")],
    name: ["Your hours on each type", "Vos heures sur chaque type", "Ihre Stunden je Muster", "Sus horas en cada tipo"],
    text: [
      "Statistics now show PIC, SIC, dual and cross-country hours for each aircraft type.",
      "Les statistiques montrent maintenant vos heures PIC, SIC, double commande et navigation pour chaque type d'avion.",
      "Die Statistik zeigt jetzt PIC-, SIC-, Dual- und Überlandstunden für jedes Muster.",
      "Las estadísticas muestran ahora las horas PIC, SIC, doble mando y travesía de cada tipo de aeronave.",
    ],
  },
  {
    id: "logbook.cards",
    since: "2026-12-28T09:32:00Z",
    open: { app: "/logbook", web: "/app/carnet" },
    steps: [next("logbook.cards")],
    name: ["A new look for your logbook", "Votre carnet change de visage", "Ihr Flugbuch im neuen Look", "Su logbook estrena diseño"],
    text: [
      "Each month opens with its summary, and each flight has its card: distance, PF or PM, night.",
      "Chaque mois s'ouvre sur son bilan, et chaque vol a sa carte : distance, PF ou PM, nuit.",
      "Jeder Monat beginnt mit seiner Bilanz, und jeder Flug hat seine Karte: Strecke, PF oder PM, Nacht.",
      "Cada mes se abre con su resumen y cada vuelo tiene su tarjeta: distancia, PF o PM, noche.",
    ],
  },
  {
    id: "aircraft.edit",
    since: "2026-12-28T12:29:00Z",
    open: { app: "/aircraft", web: "/app/appareils" },
    steps: [next("aircraft.edit")],
    name: ["Your aircraft", "Vos appareils", "Ihre Luftfahrzeuge", "Sus aeronaves"],
    text: [
      "The list now shows each aircraft's type, and you can correct an aircraft and its flights in one go.",
      "La liste affiche maintenant le type de chaque avion, et vous pouvez corriger un avion et ses vols en une fois.",
      "Die Liste zeigt jetzt das Muster jedes Luftfahrzeugs, und Sie können ein Luftfahrzeug samt seinen Flügen in einem Schritt korrigieren.",
      "La lista muestra ahora el tipo de cada aeronave, y puede corregir una aeronave y sus vuelos de una vez.",
    ],
  },
  {
    id: "stats.crew",
    since: "2026-12-28T12:29:00Z",
    open: { app: "/stats", web: "/app/statistiques" },
    steps: [next("stats.crew")],
    name: ["Your crew", "Votre équipage", "Ihre Crew", "Su tripulación"],
    text: [
      "See who you flew with, and how many hours. As PIC, you can now enter your first officer in each flight.",
      "Voyez avec qui vous avez volé, et combien d'heures. En tant que PIC, vous pouvez maintenant indiquer votre copilote dans chaque vol.",
      "Sehen Sie, mit wem Sie geflogen sind und wie viele Stunden. Als PIC können Sie jetzt in jedem Flug Ihren Copiloten eintragen.",
      "Vea con quién ha volado y cuántas horas. Como PIC, ahora puede indicar su copiloto en cada vuelo.",
    ],
  },
  {
    id: "profile.types",
    since: "2026-12-29T12:49:00Z",
    open: { app: "/profile", web: "/app/profil" },
    steps: [tap("profile.edit", "web"), next("profile.types")],
    name: ["Find your aircraft by name", "Trouvez votre avion par son nom", "Ihr Muster nach Namen finden", "Encuentre su aeronave por el nombre"],
    text: [
      "In your profile, type the name of your aircraft: Geardown finds its ICAO code.",
      "Dans votre profil, tapez le nom de votre avion : Geardown trouve son code OACI.",
      "Geben Sie im Profil den Namen Ihres Musters ein: Geardown findet den ICAO-Code.",
      "En su perfil, escriba el nombre de su aeronave: Geardown encuentra su código OACI.",
    ],
  },
  {
    id: "flight.lifus",
    since: "2026-12-29T14:18:00Z",
    open: { app: "/flight/new", web: "/app/carnet/nouveau" },
    needs: "write",
    steps: [next("flight.more")],
    name: ["Your LIFUS time", "Votre temps LIFUS", "Ihre LIFUS-Zeit", "Su tiempo LIFUS"],
    text: [
      "Log your line flying under supervision in the flight details, and find it by type in the statistics.",
      "Notez votre vol en ligne sous supervision dans les détails du vol, et retrouvez-le par type dans les statistiques.",
      "Erfassen Sie Ihren Linienflug unter Aufsicht in den Flugdetails und finden Sie ihn je Muster in der Statistik.",
      "Anote su vuelo en línea bajo supervisión en los detalles del vuelo y encuéntrelo por tipo en las estadísticas.",
    ],
  },
  {
    id: "import.changes",
    since: "2026-12-29T15:52:00Z",
    open: { app: "/import", web: "/app/carnet/import" },
    needs: "write",
    steps: [next("import.file")],
    name: ["Imports that say what they add", "L'import dit ce qu'il ajoute", "Der Import sagt, was er ergänzt", "La importación dice lo que añade"],
    text: [
      "Before you confirm, an import now lists what it adds and completes: PF, PIC and SIC names, LIFUS, night…",
      "Avant de confirmer, l'import liste maintenant ce qu'il ajoute et complète : PF, noms de PIC et de SIC, LIFUS, nuit…",
      "Vor dem Bestätigen listet der Import jetzt auf, was er hinzufügt und ergänzt: PF, PIC- und SIC-Namen, LIFUS, Nacht…",
      "Antes de confirmar, la importación indica ahora lo que añade y completa: PF, nombres de PIC y SIC, LIFUS, noche…",
    ],
  },
  {
    // version 1.2 on the App Store
    id: "settings.widgets",
    since: "2026-12-29T19:16:43Z",
    open: { app: "/settings?s=display" },
    steps: [next("settings.widgets")],
    name: ["Home screen widgets", "Des widgets sur l'écran d'accueil", "Widgets auf dem Home-Bildschirm", "Widgets en la pantalla de inicio"],
    text: [
      "Ten widgets for your iPhone's home screen: roster, deadlines, duty limits, hours, last flight and more.",
      "Dix widgets pour l'écran d'accueil : planning, échéances, temps de service, heures, dernier vol et plus encore.",
      "Zehn Widgets für den Home-Bildschirm: Dienstplan, Fristen, Dienstzeiten, Stunden, letzter Flug und mehr.",
      "Diez widgets para la pantalla de inicio: programación, vencimientos, límites de actividad, horas, último vuelo y más.",
    ],
  },
  {
    id: "logbook.month",
    since: "2026-12-31T10:00:00Z",
    open: { app: "/logbook", web: "/app/carnet" },
    steps: [next("logbook.month")],
    name: ["Your logbook, month by month", "Votre carnet, mois par mois", "Ihr Flugbuch, Monat für Monat", "Su logbook, mes a mes"],
    text: [
      "A new filter shows the flights and totals of one month, in the year of your choice or in all of them.",
      "Un nouveau filtre affiche les vols et les totaux d'un mois, dans l'année de votre choix ou dans toutes.",
      "Ein neuer Filter zeigt Flüge und Summen eines Monats, im Jahr Ihrer Wahl oder in allen.",
      "Un nuevo filtro muestra los vuelos y totales de un mes, del año que elija o de todos.",
    ],
  },
  {
    id: "stats.retro",
    since: "2026-12-31T14:00:00Z",
    open: { app: "/stats", web: "/app/statistiques" },
    steps: [next("stats.retro")],
    name: ["Your 2026 as a video", "Votre année 2026 en vidéo", "Ihr 2026 als Video", "Su 2026 en vídeo"],
    text: [
      "Save your retrospective as a video file, ready to share.",
      "Téléchargez votre rétrospective en vidéo, prête à partager.",
      "Sichern Sie Ihren Rückblick als Videodatei, bereit zum Teilen.",
      "Descargue su retrospectiva en vídeo, lista para compartir.",
    ],
  },
  {
    id: "jobs.clear",
    since: "2027-01-01T21:09:00Z",
    open: { app: "/jobs", web: "/app/emplois" },
    needs: "max",
    steps: [next("jobs.search")],
    name: ["Job offers, made clear", "Des offres d'emploi plus claires", "Stellenangebote, klar dargestellt", "Ofertas de empleo más claras"],
    text: [
      "Each offer now says whether you meet its criteria and what is missing. Search by employer, aircraft or place, and save the ones you like.",
      "Chaque offre dit maintenant si vous remplissez ses critères et ce qu'il vous manque. Cherchez par employeur, avion ou lieu, et enregistrez celles qui vous plaisent.",
      "Jedes Angebot zeigt jetzt, ob Sie die Kriterien erfüllen und was fehlt. Suchen Sie nach Arbeitgeber, Muster oder Ort und speichern Sie Ihre Favoriten.",
      "Cada oferta indica ahora si cumple sus requisitos y qué le falta. Busque por empleador, avión o lugar, y guarde las que le interesen.",
    ],
  },
];

/** Past this, a feature is no longer news. */
export const NEWS_DAYS = 60;

/** The new feature to show at this opening: the latest one not seen yet, one per opening. */
export function coachNewsFor(
  p: { platform: "app" | "web"; seen: readonly string[]; accountSince: string | undefined; now: number; max?: boolean; write?: boolean },
  all: readonly CoachNews[] = COACH_NEWS,
): CoachNews | null {
  const joined = Date.parse(p.accountSince ?? "");
  if (Number.isNaN(joined)) return null;
  return (
    [...all].reverse().find((n) => {
      const out = Date.parse(n.since);
      return !!n.open[p.platform] && (!n.needs || !!p[n.needs]) && !p.seen.includes(n.id) && joined < out && p.now >= out && p.now - out < NEWS_DAYS * 86400_000;
    }) ?? null
  );
}
export const coachNews = (id: string | null): CoachNews | undefined => COACH_NEWS.find((n) => n.id === id);
export const newsText = (n: CoachNews, key: "name" | "text", locale: string): string => n[key][LOCALES.indexOf(lang(locale))]!;
