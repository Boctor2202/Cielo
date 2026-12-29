import type { Locale } from "@/lib/seo";

/** The free logbook converter: its page and its interface, in each language. */
export const CONVERTER: Record<Locale, { title: string; intro: string; faq: { q: string; a: string }[] }> = {
  "en": {
    "title": "Pilot logbook converter: LogTen, CSV or Excel to EASA",
    "intro": "Turn the export of another logbook app into an EASA logbook you can print. Drop your file, compare the totals, download the PDF: free, no account, and the file never leaves your browser.",
    "faq": [
      {
        "q": "Which files can it convert?",
        "a": "CSV, tab-separated text and Excel (.xlsx) files with a header line. The exports of LogTen, ForeFlight, Logger, CrewLounge PILOTLOG (mccPILOTLOG), Flylog, MyFlightbook, Logbook Pro, APDL and Safelog are recognised. It also reads the EASA PDF of LogTen and Logger."
      },
      {
        "q": "Is my logbook sent to Geardown?",
        "a": "No. The file is read and the PDF is made inside your browser. Neither the file, nor your name, nor your licence number is sent to us or stored."
      },
      {
        "q": "What does the EASA PDF contain?",
        "a": "The columns of the EASA paper logbook (AMC1 FCL.050): date, departure and arrival, aircraft, single-pilot or multi-pilot time, total, PIC name, landings, night, IFR, function and simulator sessions. Each page ends with its totals, those of the previous pages and a place for your signature."
      },
      {
        "q": "Is a converted logbook accepted by an authority?",
        "a": "EASA rules allow electronic records, but each authority decides how it wants to receive them, often printed and signed. The converter does not certify anything: you remain responsible for your entries, so compare the totals and keep your original file."
      },
      {
        "q": "How are night and multi-pilot times found?",
        "a": "The figures written in your file are kept. When a file has no night column, night is worked out along the route from the end of evening civil twilight to the beginning of morning civil twilight. When it does not say whether the flight was multi-pilot, the aircraft type decides."
      }
    ]
  },
  "fr": {
    "title": "Convertisseur de carnet de vol : LogTen, CSV ou Excel vers EASA",
    "intro": "Transformez l'export d'une autre application en carnet de vol EASA prêt à imprimer. Déposez votre fichier, comparez les totaux, téléchargez le PDF : c'est gratuit, sans compte, et le fichier ne quitte pas votre navigateur.",
    "faq": [
      {
        "q": "Quels fichiers peut-il convertir ?",
        "a": "Les fichiers CSV, texte avec tabulations et Excel (.xlsx) qui ont une ligne de titres. Les exports de LogTen, ForeFlight, Logger, CrewLounge PILOTLOG (mccPILOTLOG), Flylog, MyFlightbook, Logbook Pro, APDL et Safelog sont reconnus. Il lit aussi le PDF EASA de LogTen et de Logger."
      },
      {
        "q": "Mon carnet est-il envoyé à Geardown ?",
        "a": "Non. Le fichier est lu et le PDF est créé dans votre navigateur. Ni le fichier, ni votre nom, ni votre numéro de licence ne nous sont envoyés ou ne sont conservés."
      },
      {
        "q": "Que contient le PDF EASA ?",
        "a": "Les colonnes du carnet papier EASA (AMC1 FCL.050) : date, départ et arrivée, avion, temps monopilote ou multipilote, total, nom du commandant, atterrissages, nuit, IFR, fonction et séances de simulateur. Chaque page se termine par ses totaux, ceux des pages précédentes et un emplacement pour votre signature."
      },
      {
        "q": "Un carnet converti est-il accepté par une autorité ?",
        "a": "Les règles EASA autorisent les enregistrements électroniques, mais chaque autorité décide comment elle veut les recevoir, souvent imprimés et signés. Le convertisseur ne certifie rien : vous restez responsable de vos vols. Comparez les totaux et gardez votre fichier d'origine."
      },
      {
        "q": "Comment sont trouvés la nuit et le temps multipilote ?",
        "a": "Les chiffres écrits dans votre fichier sont gardés. Sans colonne de nuit, elle est calculée le long de la route, de la fin du crépuscule civil du soir au début du crépuscule civil du matin. Si le fichier ne dit pas que le vol était multipilote, le type d'avion décide."
      }
    ]
  },
  "es": {
    "title": "Convertidor de libro de vuelo: LogTen, CSV o Excel a EASA",
    "intro": "Convierta la exportación de otra aplicación en un libro de vuelo EASA listo para imprimir. Suelte su archivo, compare los totales y descargue el PDF: gratis, sin cuenta, y el archivo no sale de su navegador.",
    "faq": [
      {
        "q": "¿Qué archivos puede convertir?",
        "a": "Archivos CSV, texto con tabulaciones y Excel (.xlsx) con una línea de títulos. Se reconocen las exportaciones de LogTen, ForeFlight, Logger, CrewLounge PILOTLOG (mccPILOTLOG), Flylog, MyFlightbook, Logbook Pro, APDL y Safelog. También lee el PDF EASA de LogTen y de Logger."
      },
      {
        "q": "¿Se envía mi libro de vuelo a Geardown?",
        "a": "No. El archivo se lee y el PDF se crea en su navegador. Ni el archivo, ni su nombre, ni su número de licencia se nos envían ni se guardan."
      },
      {
        "q": "¿Qué contiene el PDF EASA?",
        "a": "Las columnas del libro en papel EASA (AMC1 FCL.050): fecha, salida y llegada, avión, tiempo monopiloto o multipiloto, total, nombre del piloto al mando, aterrizajes, noche, IFR, función y sesiones de simulador. Cada página termina con sus totales, los de las páginas anteriores y un espacio para su firma."
      },
      {
        "q": "¿Acepta una autoridad un libro convertido?",
        "a": "Las normas EASA permiten los registros electrónicos, pero cada autoridad decide cómo quiere recibirlos, a menudo impresos y firmados. El convertidor no certifica nada: usted sigue siendo responsable de sus vuelos. Compare los totales y conserve el archivo original."
      },
      {
        "q": "¿Cómo se obtienen la noche y el tiempo multipiloto?",
        "a": "Se conservan las cifras escritas en su archivo. Si no hay columna de noche, se calcula a lo largo de la ruta, desde el fin del crepúsculo civil vespertino hasta el inicio del crepúsculo civil matutino. Si el archivo no dice que el vuelo era multipiloto, decide el tipo de avión."
      }
    ]
  },
  "de": {
    "title": "Flugbuch-Konverter: LogTen, CSV oder Excel nach EASA",
    "intro": "Machen Sie aus dem Export einer anderen App ein druckfertiges EASA-Flugbuch. Datei ablegen, Summen vergleichen, PDF herunterladen: kostenlos, ohne Konto, und die Datei verlässt Ihren Browser nicht.",
    "faq": [
      {
        "q": "Welche Dateien kann er umwandeln?",
        "a": "CSV-Dateien, Text mit Tabulatoren und Excel (.xlsx) mit einer Titelzeile. Die Exporte von LogTen, ForeFlight, Logger, CrewLounge PILOTLOG (mccPILOTLOG), Flylog, MyFlightbook, Logbook Pro, APDL und Safelog werden erkannt. Er liest auch das EASA-PDF von LogTen und Logger."
      },
      {
        "q": "Wird mein Flugbuch an Geardown gesendet?",
        "a": "Nein. Die Datei wird in Ihrem Browser gelesen, dort entsteht auch das PDF. Weder die Datei noch Ihr Name oder Ihre Lizenznummer werden an uns gesendet oder gespeichert."
      },
      {
        "q": "Was enthält das EASA-PDF?",
        "a": "Die Spalten des EASA-Papierflugbuchs (AMC1 FCL.050): Datum, Abflug und Ankunft, Flugzeug, Einpiloten- oder Mehrpilotenzeit, Gesamtzeit, Name des PIC, Landungen, Nacht, IFR, Funktion und Simulatorsitzungen. Jede Seite endet mit ihren Summen, denen der vorherigen Seiten und einem Platz für Ihre Unterschrift."
      },
      {
        "q": "Akzeptiert eine Behörde ein umgewandeltes Flugbuch?",
        "a": "Die EASA-Regeln erlauben elektronische Aufzeichnungen, aber jede Behörde entscheidet, wie sie diese erhalten will, oft gedruckt und unterschrieben. Der Konverter bescheinigt nichts: Sie bleiben für Ihre Einträge verantwortlich. Vergleichen Sie die Summen und behalten Sie die Originaldatei."
      },
      {
        "q": "Wie werden Nacht- und Mehrpilotenzeit ermittelt?",
        "a": "Die Zahlen in Ihrer Datei bleiben erhalten. Fehlt eine Nachtspalte, wird die Nacht entlang der Strecke berechnet, vom Ende der bürgerlichen Abenddämmerung bis zum Beginn der bürgerlichen Morgendämmerung. Sagt die Datei nicht, dass es ein Mehrpilotenflug war, entscheidet das Flugzeugmuster."
      }
    ]
  }
};

export const CONVERTER_UI = {
  en: {
    drop: "Drop your logbook file here, or click to choose it (CSV, TXT, Excel .xlsx or PDF)",
    reading: "Reading your file…",
    privacy: "Your file stays on your device: it is read and converted in your browser and never sent to us.",
    sample: "Try with a sample file",
    sampleName: "Sample file (made-up flights)",
    check: "1. Check the totals",
    dateOrder: "Dates in the file",
    orders: {"dmy": "Day / month / year", "mdy": "Month / day / year", "ymd": "Year / month / day"},
    functions: {"FILE": "Leave as in the file", "PIC": "PIC", "SIC": "Co-pilot", "DUAL": "Dual (student)"},
    inFile: "In the file",
    converted: "Converted",
    absent: "not given",
    fields: {"total": "Total time", "pic": "PIC", "picus": "PICUS", "copilot": "Co-pilot", "dual": "Dual", "instructor": "Instructor", "multiPilot": "Multi-pilot", "night": "Night", "ifr": "IFR", "landings": "Landings", "fstd": "Simulator"},
    differs: "Highlighted figures differ from the file. A few minutes usually come from hours rounded in the file; check anything larger before using the PDF.",
    computed: "Times are read as UTC. What the file does not give is worked out: night time from the route and the times, multi-pilot time from the aircraft type.",
    reasons: {"date": "unreadable date", "route": "missing airport", "times": "no time", "duplicate": "duplicate", "other": "unreadable"},
    get: "2. Download",
    pilot: "Your name (printed on the PDF)",
    licence: "Licence number (optional)",
    making: "Preparing…",
    pdf: "EASA logbook (PDF)",
    xlsx: "Excel file",
    done: "Your file is downloaded. Compare its last page with your logbook.",
    responsible: "You remain responsible for the accuracy of your logbook. Read the PDF before you print, sign or send it.",
    cta: "In Geardown, these flights would keep adding up on iPhone, iPad and the web, with your licence dates and duty limits.",
    try: "Try 30 days free",
    errors: {"xls": "This is an old Excel file (.xls). Save it as .xlsx or CSV and drop it again.", "unreadable": "This file could not be opened. It may be damaged or protected by a password.", "pdf": "This PDF is not one the converter can read. It reads the EASA layout PDF of LogTen, Logger and Geardown, and Air France EP4 / EP5 statements. From LogTen, the tab-separated text export of the flights is read too.", "columns": "No flights were recognised. The file needs a header line with at least the date, the departure and arrival airports, and a total or block times.", "photo": "The converter does not read photos. Use a CSV, Excel or PDF export.", "too_big": "This file is over 40 MB. Split it by year and convert each part.", "error": "Something went wrong while converting this file."},
    help: "You can also write to contact@geardown.app.",
    summary: (n: number, a: string, b: string) => `${n} ${n === 1 ? "entry" : "entries"} read, from ${a} to ${b}.`,
    noFunction: (n: number) => `${n} ${n === 1 ? "flight does" : "flights do"} not say your function. You were:`,
    simInTotal: (h: string) => `The file also counts ${h} of simulator in its total flight time. EASA keeps it apart, on its own line.`,
    noTime: (n: number) => `${n} ${n === 1 ? "flight has" : "flights have"} no flight time in the file: printed without time, as in the file.`,
    carried: (h: string) => `Included above: ${h} carried forward from a previous logbook, printed as "Total from previous pages".`,
    rejected: (n: number) => `${n} ${n === 1 ? "line" : "lines"} left out`,
    row: (n: number) => `Line ${n}:`,
  },
  fr: {
    drop: "Déposez votre carnet ici, ou cliquez pour le choisir (CSV, TXT, Excel .xlsx ou PDF)",
    reading: "Lecture du fichier…",
    privacy: "Votre fichier reste sur votre appareil : il est lu et converti dans votre navigateur, il ne nous est jamais envoyé.",
    sample: "Essayer avec un fichier d'exemple",
    sampleName: "Fichier d'exemple (vols inventés)",
    check: "1. Vérifiez les totaux",
    dateOrder: "Dates du fichier",
    orders: {"dmy": "Jour / mois / année", "mdy": "Mois / jour / année", "ymd": "Année / mois / jour"},
    functions: {"FILE": "Laisser comme dans le fichier", "PIC": "Commandant de bord", "SIC": "Copilote", "DUAL": "Double commande (élève)"},
    inFile: "Dans le fichier",
    converted: "Converti",
    absent: "non indiqué",
    fields: {"total": "Temps total", "pic": "CDB", "picus": "PICUS", "copilot": "Copilote", "dual": "Double commande", "instructor": "Instructeur", "multiPilot": "Multipilote", "night": "Nuit", "ifr": "IFR", "landings": "Atterrissages", "fstd": "Simulateur"},
    differs: "Les chiffres en couleur diffèrent du fichier. Quelques minutes viennent souvent d'heures arrondies dans le fichier ; vérifiez tout écart plus grand avant d'utiliser le PDF.",
    computed: "Les heures sont lues en UTC. Ce que le fichier n'indique pas est calculé : la nuit d'après la route et les heures, le temps multipilote d'après le type d'avion.",
    reasons: {"date": "date illisible", "route": "aérodrome manquant", "times": "aucune heure", "duplicate": "doublon", "other": "illisible"},
    get: "2. Téléchargez",
    pilot: "Votre nom (imprimé sur le PDF)",
    licence: "Numéro de licence (facultatif)",
    making: "Préparation…",
    pdf: "Carnet EASA (PDF)",
    xlsx: "Fichier Excel",
    done: "Votre fichier est téléchargé. Comparez sa dernière page avec votre carnet.",
    responsible: "Vous restez responsable de l'exactitude de votre carnet. Relisez le PDF avant de l'imprimer, de le signer ou de l'envoyer.",
    cta: "Dans Geardown, ces vols continueraient de s'additionner sur iPhone, iPad et le web, avec vos échéances de licence et vos limites de service.",
    try: "Essayer 30 jours gratuits",
    errors: {"xls": "C'est un ancien fichier Excel (.xls). Enregistrez-le en .xlsx ou en CSV, puis déposez-le à nouveau.", "unreadable": "Ce fichier n'a pas pu être ouvert. Il est peut-être abîmé ou protégé par un mot de passe.", "pdf": "Le convertisseur ne sait pas lire ce PDF. Il lit le PDF au format EASA de LogTen, de Logger et de Geardown, et les relevés EP4 / EP5 d'Air France. Depuis LogTen, l'export des vols en texte (tabulations) est lu aussi.", "columns": "Aucun vol reconnu. Le fichier doit avoir une ligne de titres avec au moins la date, les aérodromes de départ et d'arrivée, et un total ou des heures bloc.", "photo": "Le convertisseur ne lit pas les photos. Utilisez un export CSV, Excel ou PDF.", "too_big": "Ce fichier dépasse 40 Mo. Découpez-le par année et convertissez chaque partie.", "error": "La conversion de ce fichier a échoué."},
    help: "Vous pouvez aussi écrire à contact@geardown.app.",
    summary: (n: number, a: string, b: string) => `${n} ${n === 1 ? "ligne lue" : "lignes lues"}, du ${a} au ${b}.`,
    noFunction: (n: number) => (n === 1 ? "1 vol n'indique pas votre fonction. Vous étiez :" : `${n} vols n'indiquent pas votre fonction. Vous étiez :`),
    simInTotal: (h: string) => `Le fichier compte aussi ${h} de simulateur dans son temps de vol total. L'EASA les compte à part, sur leur propre ligne.`,
    noTime: (n: number) => `${n} ${n === 1 ? "vol n'a" : "vols n'ont"} pas de temps de vol dans le fichier : imprimé${n === 1 ? "" : "s"} sans durée, comme dans le fichier.`,
    carried: (h: string) => `Compris ci-dessus : ${h} reportées d'un carnet précédent, imprimées dans « Total from previous pages ».`,
    rejected: (n: number) => `${n} ${n === 1 ? "ligne écartée" : "lignes écartées"}`,
    row: (n: number) => `Ligne ${n} :`,
  },
  es: {
    drop: "Suelte aquí el archivo de su libro de vuelo o haga clic para elegirlo (CSV, TXT, Excel .xlsx o PDF)",
    reading: "Leyendo el archivo…",
    privacy: "Su archivo se queda en su dispositivo: se lee y se convierte en su navegador y nunca se nos envía.",
    sample: "Probar con un archivo de ejemplo",
    sampleName: "Archivo de ejemplo (vuelos inventados)",
    check: "1. Compruebe los totales",
    dateOrder: "Fechas del archivo",
    orders: {"dmy": "Día / mes / año", "mdy": "Mes / día / año", "ymd": "Año / mes / día"},
    functions: {"FILE": "Dejar como en el archivo", "PIC": "Piloto al mando", "SIC": "Copiloto", "DUAL": "Doble mando (alumno)"},
    inFile: "En el archivo",
    converted: "Convertido",
    absent: "no indicado",
    fields: {"total": "Tiempo total", "pic": "PIC", "picus": "PICUS", "copilot": "Copiloto", "dual": "Doble mando", "instructor": "Instructor", "multiPilot": "Multipiloto", "night": "Noche", "ifr": "IFR", "landings": "Aterrizajes", "fstd": "Simulador"},
    differs: "Las cifras en color difieren del archivo. Unos minutos suelen venir de horas redondeadas en el archivo; compruebe cualquier diferencia mayor antes de usar el PDF.",
    computed: "Las horas se leen en UTC. Lo que el archivo no indica se calcula: la noche a partir de la ruta y las horas, el tiempo multipiloto a partir del tipo de avión.",
    reasons: {"date": "fecha ilegible", "route": "falta un aeródromo", "times": "sin horas", "duplicate": "duplicado", "other": "ilegible"},
    get: "2. Descargue",
    pilot: "Su nombre (impreso en el PDF)",
    licence: "Número de licencia (opcional)",
    making: "Preparando…",
    pdf: "Libro de vuelo EASA (PDF)",
    xlsx: "Archivo Excel",
    done: "Su archivo se ha descargado. Compare la última página con su libro de vuelo.",
    responsible: "Usted sigue siendo responsable de la exactitud de su libro de vuelo. Revise el PDF antes de imprimirlo, firmarlo o enviarlo.",
    cta: "En Geardown, estos vuelos seguirían sumándose en iPhone, iPad y la web, con los vencimientos de su licencia y sus límites de actividad.",
    try: "Pruébelo gratis 30 días",
    errors: {"xls": "Es un archivo Excel antiguo (.xls). Guárdelo como .xlsx o CSV y suéltelo de nuevo.", "unreadable": "No se ha podido abrir este archivo. Puede estar dañado o protegido con contraseña.", "pdf": "El convertidor no puede leer este PDF. Lee el PDF EASA de LogTen, Logger y Geardown, y los extractos EP4 / EP5 de Air France. Desde LogTen, la exportación de los vuelos en texto (tabulaciones) también se lee.", "columns": "No se ha reconocido ningún vuelo. El archivo necesita una línea de títulos con al menos la fecha, los aeródromos de salida y llegada, y un total o las horas calzo.", "photo": "El convertidor no lee fotos. Use una exportación CSV, Excel o PDF.", "too_big": "Este archivo supera los 40 MB. Divídalo por años y convierta cada parte.", "error": "La conversión de este archivo ha fallado."},
    help: "También puede escribir a contact@geardown.app.",
    summary: (n: number, a: string, b: string) => `${n} ${n === 1 ? "línea leída" : "líneas leídas"}, del ${a} al ${b}.`,
    noFunction: (n: number) => (n === 1 ? "1 vuelo no indica su función. Usted era:" : `${n} vuelos no indican su función. Usted era:`),
    simInTotal: (h: string) => `El archivo también cuenta ${h} de simulador en su tiempo de vuelo total. La EASA las cuenta aparte, en su propia línea.`,
    noTime: (n: number) => `${n} ${n === 1 ? "vuelo no tiene" : "vuelos no tienen"} tiempo de vuelo en el archivo: se imprime${n === 1 ? "" : "n"} sin duración, como en el archivo.`,
    carried: (h: string) => `Incluido arriba: ${h} de un libro anterior, impresas en «Total from previous pages».`,
    rejected: (n: number) => `${n} ${n === 1 ? "línea descartada" : "líneas descartadas"}`,
    row: (n: number) => `Línea ${n}:`,
  },
  de: {
    drop: "Legen Sie Ihre Flugbuchdatei hier ab oder klicken Sie, um sie auszuwählen (CSV, TXT, Excel .xlsx oder PDF)",
    reading: "Datei wird gelesen…",
    privacy: "Ihre Datei bleibt auf Ihrem Gerät: Sie wird in Ihrem Browser gelesen und umgewandelt und nie an uns gesendet.",
    sample: "Mit einer Beispieldatei testen",
    sampleName: "Beispieldatei (erfundene Flüge)",
    check: "1. Summen prüfen",
    dateOrder: "Datumsformat der Datei",
    orders: {"dmy": "Tag / Monat / Jahr", "mdy": "Monat / Tag / Jahr", "ymd": "Jahr / Monat / Tag"},
    functions: {"FILE": "Wie in der Datei lassen", "PIC": "PIC", "SIC": "Co-Pilot", "DUAL": "Mit Lehrer (Flugschüler)"},
    inFile: "In der Datei",
    converted: "Umgewandelt",
    absent: "nicht angegeben",
    fields: {"total": "Gesamtzeit", "pic": "PIC", "picus": "PICUS", "copilot": "Co-Pilot", "dual": "Mit Lehrer", "instructor": "Lehrberechtigter", "multiPilot": "Mehrpiloten", "night": "Nacht", "ifr": "IFR", "landings": "Landungen", "fstd": "Simulator"},
    differs: "Farbige Zahlen weichen von der Datei ab. Wenige Minuten entstehen meist durch gerundete Stunden in der Datei; prüfen Sie größere Abweichungen, bevor Sie das PDF verwenden.",
    computed: "Zeiten werden als UTC gelesen. Was die Datei nicht angibt, wird berechnet: die Nachtzeit aus Strecke und Zeiten, die Mehrpilotenzeit aus dem Flugzeugmuster.",
    reasons: {"date": "Datum nicht lesbar", "route": "Flugplatz fehlt", "times": "keine Zeit", "duplicate": "doppelt", "other": "nicht lesbar"},
    get: "2. Herunterladen",
    pilot: "Ihr Name (auf dem PDF gedruckt)",
    licence: "Lizenznummer (optional)",
    making: "Wird erstellt…",
    pdf: "EASA-Flugbuch (PDF)",
    xlsx: "Excel-Datei",
    done: "Ihre Datei wurde heruntergeladen. Vergleichen Sie die letzte Seite mit Ihrem Flugbuch.",
    responsible: "Sie bleiben für die Richtigkeit Ihres Flugbuchs verantwortlich. Lesen Sie das PDF, bevor Sie es drucken, unterschreiben oder versenden.",
    cta: "In Geardown würden diese Flüge auf iPhone, iPad und im Web weiter addiert, mit Ihren Lizenzfristen und Dienstzeitgrenzen.",
    try: "30 Tage kostenlos testen",
    errors: {"xls": "Dies ist eine alte Excel-Datei (.xls). Speichern Sie sie als .xlsx oder CSV und legen Sie sie erneut ab.", "unreadable": "Diese Datei konnte nicht geöffnet werden. Sie ist vielleicht beschädigt oder passwortgeschützt.", "pdf": "Dieses PDF kann der Konverter nicht lesen. Er liest das EASA-PDF von LogTen, Logger und Geardown sowie EP4- / EP5-Abrechnungen von Air France. Aus LogTen funktioniert der Textexport der Flüge (mit Tabulatoren) ebenfalls.", "columns": "Es wurden keine Flüge erkannt. Die Datei braucht eine Titelzeile mit mindestens Datum, Start- und Zielflugplatz sowie einer Gesamtzeit oder Blockzeiten.", "photo": "Der Konverter liest keine Fotos. Verwenden Sie einen CSV-, Excel- oder PDF-Export.", "too_big": "Diese Datei ist größer als 40 MB. Teilen Sie sie nach Jahren auf und wandeln Sie jeden Teil um.", "error": "Die Umwandlung dieser Datei ist fehlgeschlagen."},
    help: "Sie können auch an contact@geardown.app schreiben.",
    summary: (n: number, a: string, b: string) => `${n} ${n === 1 ? "Eintrag" : "Einträge"} gelesen, vom ${a} bis ${b}.`,
    noFunction: (n: number) => (n === 1 ? "Bei 1 Flug fehlt Ihre Funktion. Sie waren:" : `Bei ${n} Flügen fehlt Ihre Funktion. Sie waren:`),
    simInTotal: (h: string) => `Die Datei zählt auch ${h} Simulator zur gesamten Flugzeit. Die EASA führt sie getrennt, in einer eigenen Zeile.`,
    noTime: (n: number) => `${n} ${n === 1 ? "Flug hat" : "Flüge haben"} in der Datei keine Flugzeit: ohne Dauer gedruckt, wie in der Datei.`,
    carried: (h: string) => `Oben enthalten: ${h} Übertrag aus einem früheren Flugbuch, gedruckt als „Total from previous pages“.`,
    rejected: (n: number) => `${n} ${n === 1 ? "Zeile" : "Zeilen"} ausgelassen`,
    row: (n: number) => `Zeile ${n}:`,
  },
} satisfies Record<Locale, unknown>;
