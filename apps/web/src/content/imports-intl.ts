/** Spanish and German texts of the import pages (imports.ts): same facts as the English, nothing added. */
type Text = { title: string; description: string; intro: string; file: string[] };

export const IMPORT_TEXT: Record<"es" | "de", Record<string, Text>> = {
  es: {
    foreflight: {
      title: "Importe su libro de vuelo de ForeFlight en Geardown",
      description: "Pase su libro de ForeFlight a Geardown: suelte la exportación CSV, los tipos de avión se toman de su tabla de aeronaves y usted comprueba cada total antes de guardar.",
      intro: "ForeFlight exporta su libro en un único archivo CSV. Geardown lo lee tal cual, aeronaves incluidas, y le muestra los totales antes de guardar nada.",
      file: [
        "Una exportación de ForeFlight contiene dos tablas en un mismo archivo CSV: una de aeronaves y después una de vuelos. Geardown reconoce el archivo, lee la tabla de vuelos y toma el tipo de cada avión de la tabla de aeronaves (código de tipo o, si no lo hay, modelo).",
        "Después se detectan las columnas habituales: fecha, aeródromos de salida y llegada, horas, tiempo total, PIC, SIC, noche, instrumental, aterrizajes y observaciones.",
      ],
    },
    "logten-pro": {
      title: "Importe su libro de vuelo de LogTen Pro en Geardown",
      description: "Pase su libro de LogTen Pro a Geardown: suelte la exportación en texto tabulado, sus nombres de columna se leen tal cual y usted comprueba cada total antes de guardar.",
      intro: "LogTen Pro exporta un archivo de texto tabulado. Geardown reconoce sus nombres de columna y le muestra los totales antes de guardar nada.",
      file: [
        "LogTen nombra las columnas de su exportación con un prefijo: flight_flightDate, flight_from, flight_to, flight_totalTime, aircraft_aircraftID… Geardown reconoce el archivo por esos nombres, quita los prefijos y detecta cada columna.",
        "Una exportación CSV funciona igual. Se leen los tiempos en horas y minutos y en horas decimales.",
      ],
    },
    mccpilotlog: {
      title: "Importe su libro de vuelo de mccPILOTLOG en Geardown",
      description: "Pase su libro de mccPILOTLOG a Geardown: suelte la exportación CSV o Excel, sus columnas se reconocen y usted comprueba cada total antes de guardar.",
      intro: "mccPILOTLOG exporta una tabla sencilla. Geardown reconoce sus nombres de columna y le muestra los totales antes de guardar nada.",
      file: [
        "Exporte su libro desde mccPILOTLOG en CSV o Excel. Geardown reconoce los nombres de columna de mccPILOTLOG y detecta fecha, aeródromos, horas, total, tiempos por función (PIC, PICUS, copiloto, doble mando, instructor), noche, IFR y aterrizajes.",
        "Las líneas de título por encima del encabezado se omiten: la primera fila que parece de nombres de columna se toma como encabezado.",
      ],
    },
    flylog: {
      title: "Importe su libro de vuelo de Flylog en Geardown",
      description: "Pase su libro de Flylog a Geardown: suelte el archivo exportado, se reconocen las horas bloque y las duraciones y usted comprueba cada total antes de guardar.",
      intro: "Flylog exporta una tabla sencilla con horas bloque y duraciones. Geardown la reconoce y le muestra los totales antes de guardar nada.",
      file: [
        "Geardown reconoce una exportación de Flylog por sus nombres de columna (inicio de bloque, duración de bloque…) y detecta fecha, aeródromos, horas, total y tiempos por función.",
        "Cada fila que Geardown no puede leer aparece con su motivo en la pantalla de comprobación: usted ve exactamente qué se ha quedado fuera.",
      ],
    },
    crewlounge: {
      title: "Importe su libro de vuelo de CrewLounge PILOTLOG en Geardown",
      description: "Pase su libro de CrewLounge PILOTLOG a Geardown: suelte la exportación CSV o Excel, sus columnas se reconocen y usted comprueba cada total antes de guardar.",
      intro: "CrewLounge PILOTLOG exporta una tabla sencilla. Geardown reconoce sus nombres de columna y le muestra los totales antes de guardar nada.",
      file: [
        "Geardown reconoce una exportación de CrewLounge por sus nombres de columna (PILOTLOG_DATE, IS_PREVEXP…) y detecta fecha, aeródromos, horas, total, tiempos por función, noche, IFR y aterrizajes.",
        "Se leen los tiempos en horas y minutos y en horas decimales.",
      ],
    },
    myflightbook: {
      title: "Importe su libro de vuelo de MyFlightbook en Geardown",
      description: "Pase su libro de MyFlightbook a Geardown: suelte la exportación CSV, la columna de ruta se separa en salida y llegada y usted comprueba cada total antes de guardar.",
      intro: "MyFlightbook exporta un archivo CSV con una sola columna de ruta. Geardown la separa en salida y llegada y le muestra los totales antes de guardar nada.",
      file: [
        "Geardown reconoce una exportación de MyFlightbook por sus columnas (Category/Class, Tail Number…). Cuando los aeródromos están en una sola columna Route («KPAO KSQL» o «KPAO-KSQL»), el primero es la salida y el último la llegada.",
        "Después se detectan total, PIC, SIC, doble mando, CFI, noche, IMC, travesía y aterrizajes.",
      ],
    },
    safelog: {
      title: "Importe su libro de vuelo de Safelog en Geardown",
      description: "Pase su libro de Safelog a Geardown: las columnas de día, noche, monomotor y multimotor se suman por función y usted comprueba cada total antes de guardar.",
      intro: "El formato EASA de Safelog divide cada tiempo por función en día y noche, monomotor y multimotor. Geardown vuelve a sumar las partes y le muestra los totales antes de guardar nada.",
      file: [
        "En una exportación de Safelog, una columna como «Night Multi-Engine (ME) Co-Pilot» contiene solo una parte del tiempo de copiloto. Geardown suma las partes de día, noche, monomotor y multimotor en una columna por función (PIC, PICUS, doble mando, copiloto), calcula la noche a partir de las columnas nocturnas y elimina las columnas divididas para que ninguna parte se lea como el todo.",
        "También se detectan los despegues y aterrizajes de día y de noche.",
      ],
    },
    "logbook-pro": {
      title: "Importe su libro de vuelo de Logbook Pro en Geardown",
      description: "Pase su libro de Logbook Pro a Geardown: suelte la exportación CSV o Excel, las columnas se detectan y usted comprueba cada total antes de guardar.",
      intro: "Logbook Pro exporta una tabla sencilla. Geardown detecta sus columnas y le muestra los totales antes de guardar nada.",
      file: [
        "Exporte su libro en CSV o Excel. Geardown encuentra la fila de encabezado (omite las líneas de título anteriores) y detecta fecha, aeródromos o ruta, horas, total, tiempos por función, noche, instrumental y aterrizajes.",
        "Se leen los tiempos en horas y minutos y en horas decimales.",
      ],
    },
    apdl: {
      title: "Importe su libro de vuelo de APDL en Geardown",
      description: "Pase su libro de APDL a Geardown: suelte la exportación CSV o Excel, sus columnas se reconocen y usted comprueba cada total antes de guardar.",
      intro: "APDL exporta una tabla sencilla. Geardown reconoce sus columnas y le muestra los totales antes de guardar nada.",
      file: [
        "Exporte su libro en CSV o Excel. Geardown reconoce los nombres de columna de APDL y detecta fecha, aeródromos, horas, total, tiempos por función, noche, IFR y aterrizajes.",
        "Las líneas de título por encima del encabezado se omiten.",
      ],
    },
  },
  de: {
    foreflight: {
      title: "Ihr ForeFlight-Flugbuch in Geardown importieren",
      description: "Wechseln Sie mit Ihrem ForeFlight-Flugbuch zu Geardown: CSV-Export ablegen, die Flugzeugmuster kommen aus der Flugzeugtabelle, und Sie prüfen jede Summe vor dem Speichern.",
      intro: "ForeFlight exportiert das Flugbuch als eine CSV-Datei. Geardown liest sie unverändert, samt Flugzeugen, und zeigt Ihnen die Summen, bevor etwas gespeichert wird.",
      file: [
        "Ein ForeFlight-Export enthält zwei Tabellen in einer CSV-Datei: eine Flugzeugtabelle und dann eine Flugtabelle. Geardown erkennt die Datei, liest die Flugtabelle und übernimmt das Muster jedes Flugzeugs aus der Flugzeugtabelle (Typkennung, sonst Modell).",
        "Danach werden die üblichen Spalten erkannt: Datum, Start- und Zielflugplatz, Uhrzeiten, Gesamtzeit, PIC, SIC, Nacht, Instrumentenzeit, Landungen und Bemerkungen.",
      ],
    },
    "logten-pro": {
      title: "Ihr LogTen-Pro-Flugbuch in Geardown importieren",
      description: "Wechseln Sie mit Ihrem LogTen-Pro-Flugbuch zu Geardown: tabulatorgetrennten Export ablegen, die Spaltennamen werden unverändert gelesen, und Sie prüfen jede Summe vor dem Speichern.",
      intro: "LogTen Pro exportiert eine tabulatorgetrennte Textdatei. Geardown erkennt die Spaltennamen und zeigt Ihnen die Summen, bevor etwas gespeichert wird.",
      file: [
        "LogTen benennt die Spalten seines Exports mit einem Präfix: flight_flightDate, flight_from, flight_to, flight_totalTime, aircraft_aircraftID… Geardown erkennt die Datei an diesen Namen, entfernt die Präfixe und erkennt jede Spalte.",
        "Ein CSV-Export funktioniert genauso. Zeiten in Stunden und Minuten oder in Dezimalstunden werden beide gelesen.",
      ],
    },
    mccpilotlog: {
      title: "Ihr mccPILOTLOG-Flugbuch in Geardown importieren",
      description: "Wechseln Sie mit Ihrem mccPILOTLOG-Flugbuch zu Geardown: CSV- oder Excel-Export ablegen, die Spalten werden erkannt, und Sie prüfen jede Summe vor dem Speichern.",
      intro: "mccPILOTLOG exportiert eine einfache Tabelle. Geardown erkennt die Spaltennamen und zeigt Ihnen die Summen, bevor etwas gespeichert wird.",
      file: [
        "Exportieren Sie Ihr Flugbuch aus mccPILOTLOG als CSV oder Excel. Geardown erkennt die Spaltennamen von mccPILOTLOG und findet Datum, Flugplätze, Uhrzeiten, Gesamtzeit, Funktionszeiten (PIC, PICUS, Kopilot, Doppelsteuer, Lehrer), Nacht, IFR und Landungen.",
        "Titelzeilen über der Kopfzeile werden übersprungen: Die erste Zeile, die wie Spaltennamen aussieht, gilt als Kopfzeile.",
      ],
    },
    flylog: {
      title: "Ihr Flylog-Flugbuch in Geardown importieren",
      description: "Wechseln Sie mit Ihrem Flylog-Flugbuch zu Geardown: Exportdatei ablegen, Blockzeiten und Dauern werden erkannt, und Sie prüfen jede Summe vor dem Speichern.",
      intro: "Flylog exportiert eine einfache Tabelle mit Blockzeiten und Dauern. Geardown erkennt sie und zeigt Ihnen die Summen, bevor etwas gespeichert wird.",
      file: [
        "Geardown erkennt einen Flylog-Export an seinen Spaltennamen (Blockbeginn, Blockdauer…) und findet Datum, Flugplätze, Uhrzeiten, Gesamtzeit und Funktionszeiten.",
        "Jede Zeile, die Geardown nicht lesen kann, steht mit ihrem Grund auf dem Prüfbildschirm: Sie sehen genau, was weggelassen wurde.",
      ],
    },
    crewlounge: {
      title: "Ihr CrewLounge-PILOTLOG-Flugbuch in Geardown importieren",
      description: "Wechseln Sie mit Ihrem CrewLounge-PILOTLOG-Flugbuch zu Geardown: CSV- oder Excel-Export ablegen, die Spalten werden erkannt, und Sie prüfen jede Summe vor dem Speichern.",
      intro: "CrewLounge PILOTLOG exportiert eine einfache Tabelle. Geardown erkennt die Spaltennamen und zeigt Ihnen die Summen, bevor etwas gespeichert wird.",
      file: [
        "Geardown erkennt einen CrewLounge-Export an seinen Spaltennamen (PILOTLOG_DATE, IS_PREVEXP…) und findet Datum, Flugplätze, Uhrzeiten, Gesamtzeit, Funktionszeiten, Nacht, IFR und Landungen.",
        "Zeiten in Stunden und Minuten oder in Dezimalstunden werden beide gelesen.",
      ],
    },
    myflightbook: {
      title: "Ihr MyFlightbook-Flugbuch in Geardown importieren",
      description: "Wechseln Sie mit Ihrem MyFlightbook-Flugbuch zu Geardown: CSV-Export ablegen, die Routenspalte wird in Start und Ziel getrennt, und Sie prüfen jede Summe vor dem Speichern.",
      intro: "MyFlightbook exportiert eine CSV-Datei mit einer einzigen Routenspalte. Geardown trennt sie in Start und Ziel und zeigt Ihnen die Summen, bevor etwas gespeichert wird.",
      file: [
        "Geardown erkennt einen MyFlightbook-Export an seinen Spalten (Category/Class, Tail Number…). Stehen die Flugplätze in einer Spalte Route („KPAO KSQL“ oder „KPAO-KSQL“), wird der erste zum Start und der letzte zum Ziel.",
        "Danach werden Gesamtzeit, PIC, SIC, Doppelsteuer, CFI, Nacht, IMC, Überlandflug und Landungen erkannt.",
      ],
    },
    safelog: {
      title: "Ihr Safelog-Flugbuch in Geardown importieren",
      description: "Wechseln Sie mit Ihrem Safelog-Flugbuch zu Geardown: Die Spalten für Tag, Nacht, ein- und mehrmotorig werden je Funktion addiert, und Sie prüfen jede Summe vor dem Speichern.",
      intro: "Das EASA-Layout von Safelog teilt jede Funktionszeit in Tag und Nacht, ein- und mehrmotorig auf. Geardown addiert die Teile wieder und zeigt Ihnen die Summen, bevor etwas gespeichert wird.",
      file: [
        "In einem Safelog-Export enthält eine Spalte wie „Night Multi-Engine (ME) Co-Pilot“ nur einen Teil der Kopilotenzeit. Geardown addiert die Anteile für Tag, Nacht, ein- und mehrmotorig zu einer Spalte je Funktion (PIC, PICUS, Doppelsteuer, Kopilot), berechnet die Nachtzeit aus den Nachtspalten und entfernt die aufgeteilten Spalten, damit kein Teil als Ganzes gelesen wird.",
        "Starts und Landungen bei Tag und Nacht werden ebenfalls erkannt.",
      ],
    },
    "logbook-pro": {
      title: "Ihr Logbook-Pro-Flugbuch in Geardown importieren",
      description: "Wechseln Sie mit Ihrem Logbook-Pro-Flugbuch zu Geardown: CSV- oder Excel-Export ablegen, die Spalten werden erkannt, und Sie prüfen jede Summe vor dem Speichern.",
      intro: "Logbook Pro exportiert eine einfache Tabelle. Geardown erkennt die Spalten und zeigt Ihnen die Summen, bevor etwas gespeichert wird.",
      file: [
        "Exportieren Sie Ihr Flugbuch als CSV oder Excel. Geardown findet die Kopfzeile (Titelzeilen darüber werden übersprungen) und erkennt Datum, Flugplätze oder Route, Uhrzeiten, Gesamtzeit, Funktionszeiten, Nacht, Instrumentenzeit und Landungen.",
        "Zeiten in Stunden und Minuten oder in Dezimalstunden werden beide gelesen.",
      ],
    },
    apdl: {
      title: "Ihr APDL-Flugbuch in Geardown importieren",
      description: "Wechseln Sie mit Ihrem APDL-Flugbuch zu Geardown: CSV- oder Excel-Export ablegen, die Spalten werden erkannt, und Sie prüfen jede Summe vor dem Speichern.",
      intro: "APDL exportiert eine einfache Tabelle. Geardown erkennt die Spalten und zeigt Ihnen die Summen, bevor etwas gespeichert wird.",
      file: [
        "Exportieren Sie Ihr Flugbuch als CSV oder Excel. Geardown erkennt die Spaltennamen von APDL und findet Datum, Flugplätze, Uhrzeiten, Gesamtzeit, Funktionszeiten, Nacht, IFR und Landungen.",
        "Titelzeilen über der Kopfzeile werden übersprungen.",
      ],
    },
  },
};

export const importFaq = {
  es: (app: string) => [
    { q: `¿Pierdo algo al dejar ${app}?`, a: `Su archivo de ${app} queda como está: Geardown solo lee una copia. Guarde la exportación como archivo. Antes de guardar, Geardown muestra los totales del archivo junto a los que va a registrar, columna por columna, y enumera cada fila descartada con su motivo.` },
    { q: "¿Puedo probar la importación antes de pagar?", a: "Sí. La importación funciona durante la prueba gratuita de 30 días, sin tarjeta. Si sus totales no coinciden, no ha pagado nada. Los archivos CSV y Excel se leen con todos los planes." },
    { q: "¿Y si mi archivo no se lee correctamente?", a: "Puede elegir usted cada columna antes de importar. Si el archivo sigue sin leerse, envíelo a contact@geardown.app y añadiremos su formato." },
    { q: "¿Tendré duplicados si importo dos veces?", a: "No. Los vuelos que ya están en su libro (mismo día, aeródromos y hora de salida, o mismo día, aeródromos y total) se descartan y se cuentan en la pantalla de comprobación, igual que las filas repetidas en el archivo." },
  ],
  de: (app: string) => [
    { q: `Verliere ich etwas, wenn ich ${app} verlasse?`, a: `Ihre Datei aus ${app} bleibt, wie sie ist: Geardown liest nur eine Kopie. Bewahren Sie den Export als Archiv auf. Vor dem Speichern zeigt Geardown die Summen der Datei neben den Summen, die erfasst werden, Spalte für Spalte, und listet jede weggelassene Zeile mit dem Grund auf.` },
    { q: "Kann ich den Import vor dem Bezahlen testen?", a: "Ja. Der Import funktioniert während der 30-tägigen Testphase, ohne Karte. Stimmen Ihre Summen nicht, haben Sie nichts bezahlt. CSV- und Excel-Dateien werden mit jedem Tarif gelesen." },
    { q: "Was, wenn meine Datei nicht richtig gelesen wird?", a: "Sie können jede Spalte vor dem Import selbst wählen. Lässt sich die Datei trotzdem nicht lesen, senden Sie sie an contact@geardown.app, und wir ergänzen ihr Format." },
    { q: "Bekomme ich Doppeleinträge, wenn ich zweimal importiere?", a: "Nein. Flüge, die schon in Ihrem Flugbuch stehen (gleicher Tag, gleiche Flugplätze und Off-Block-Zeit, oder gleicher Tag, Flugplätze und Gesamtzeit), werden ausgelassen und auf dem Prüfbildschirm gezählt, ebenso doppelte Zeilen in der Datei." },
  ],
};

export const IMPORT_STEPS_INTL = {
  es: {
    title: "La importación, paso a paso",
    steps: [
      "Exporte todo su libro desde la otra aplicación como archivo CSV, texto tabulado o Excel (.xlsx).",
      "En Geardown, abra Libro de vuelo › Importar (en la web o en la app de iPhone) y suelte el archivo.",
      "Geardown indica qué aplicación ha reconocido y detecta las columnas. Revise la vista previa y cambie una columna si hace falta.",
      "Compruebe sus totales: los del archivo junto a lo que Geardown va a registrar, columna por columna, con cada diferencia fila por fila y cada fila descartada con su motivo.",
      "Importe. Los vuelos que ya están en su libro se descartan, así que puede volver a importar sin duplicados.",
    ],
    fileTitle: "Qué hace Geardown con este archivo",
    others: "Otras aplicaciones",
    vs: "Comparativa completa",
    cta: "Pruébelo 30 días gratis",
  },
  de: {
    title: "Der Import, Schritt für Schritt",
    steps: [
      "Exportieren Sie Ihr gesamtes Flugbuch aus der anderen App als CSV-, tabulatorgetrennte Text- oder Excel-Datei (.xlsx).",
      "Öffnen Sie in Geardown Flugbuch › Import (im Web oder in der iPhone-App) und legen Sie die Datei ab.",
      "Geardown nennt die erkannte App und erkennt die Spalten. Prüfen Sie die Vorschau und ändern Sie bei Bedarf eine Spalte.",
      "Prüfen Sie Ihre Summen: die der Datei neben dem, was Geardown erfassen wird, Spalte für Spalte, mit jeder Abweichung Zeile für Zeile und jeder weggelassenen Zeile mit Grund.",
      "Importieren. Flüge, die schon in Ihrem Flugbuch stehen, werden ausgelassen: Sie können erneut importieren, ohne Doppeleinträge zu erzeugen.",
    ],
    fileTitle: "Was Geardown mit dieser Datei macht",
    others: "Andere Apps",
    vs: "Vollständiger Vergleich",
    cta: "30 Tage kostenlos testen",
  },
};

export const IMPORT_INDEX_INTL = {
  es: {
    title: "Importe su libro de vuelo desde otra aplicación",
    description: "Traiga su libro a Geardown desde ForeFlight, LogTen Pro, mccPILOTLOG, Flylog, CrewLounge, MyFlightbook, Safelog y más, con cada total comprobado antes de guardar.",
    intro: "Geardown lee las exportaciones de las principales aplicaciones de libro de vuelo, cualquier libro en CSV o Excel, extractos PDF de compañías y fotos de páginas de libro en papel. Elija su aplicación para ver cómo se lee su archivo.",
    other: "¿Otra aplicación, una hoja de cálculo o un libro en papel? Cualquier archivo CSV o Excel con un vuelo por fila se puede importar: usted elige las columnas que Geardown no haya reconocido. Los extractos PDF de compañías (la mayoría de formatos) y las páginas fotografiadas (en beta) se leen con el plan Max.",
  },
  de: {
    title: "Ihr Flugbuch aus einer anderen App importieren",
    description: "Holen Sie Ihr Flugbuch aus ForeFlight, LogTen Pro, mccPILOTLOG, Flylog, CrewLounge, MyFlightbook, Safelog und weiteren zu Geardown, jede Summe vor dem Speichern geprüft.",
    intro: "Geardown liest die Exporte der wichtigsten Flugbuch-Apps, jedes Flugbuch in CSV oder Excel, PDF-Auszüge von Airlines und Fotos von Papierflugbuchseiten. Wählen Sie Ihre App, um zu sehen, wie ihre Datei gelesen wird.",
    other: "Eine andere App, eine Tabelle oder ein Papierflugbuch? Jede CSV- oder Excel-Datei mit einem Flug pro Zeile lässt sich importieren: Sie wählen die Spalten, die Geardown nicht erkannt hat. PDF-Auszüge von Airlines (die meisten Formate) und fotografierte Flugbuchseiten (Beta) werden mit dem Tarif Max gelesen.",
  },
};
