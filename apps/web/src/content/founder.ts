/** The founder's portrait (about page) and its short version (home page). Facts given by the founder himself. */
type Text = { heading: string; role: string; short: string; more: string; bio: string[] };

export const FOUNDER: { photo: string; width: number; height: number; text: Record<"fr" | "en" | "es" | "de", Text> } = {
  photo: "/founder.webp",
  width: 1040,
  height: 959,
  text: {
    fr: {
      heading: "Le pilote derrière Geardown",
      role: "Pilote professionnel en aviation d'affaires, fondateur de Geardown",
      short: "À 32 ans, après dix ans dans le marketing automobile, j'ai tout repris de zéro pour devenir pilote. Aujourd'hui je vole en aviation d'affaires, et j'ai créé le carnet de vol que j'avais envie d'utiliser.",
      more: "Lire mon parcours",
      bio: [
        "Rien ne me destinait au cockpit. Personne dans ma famille n'est pilote. J'ai passé un master en finance d'entreprise à Paris, puis dix ans dans le marketing automobile. Une belle carrière, bien tracée, les deux pieds au sol.",
        "À 32 ans, j'ai changé de cap. J'ai quitté ce que je savais faire pour repartir de la première page : les cours, les examens, les premières heures de vol. Se reconvertir à cet âge, c'est accepter de redevenir débutant. C'est aussi savoir exactement pourquoi on est là.",
        "Aujourd'hui, je suis pilote professionnel dans une compagnie d'aviation d'affaires. Aucun jour ne ressemble au précédent : les destinations changent, les horaires aussi, et chaque vol finit au même endroit, dans le carnet.",
        "C'est là que mes deux vies se rejoignent. La finance m'a appris à exiger des chiffres justes, le marketing à écouter ceux qui utilisent un produit, et le métier de pilote m'a montré ce qui manquait : un carnet qui calcule, vérifie et prévient, au lieu d'un tableau de plus à remplir après le vol.",
        "Geardown est ce carnet. Je m'en sers, je le fais évoluer, et je lis ce que vous m'écrivez.",
      ],
    },
    en: {
      heading: "The pilot behind Geardown",
      role: "Professional business aviation pilot, founder of Geardown",
      short: "At 32, after ten years in automotive marketing, I started again from zero to become a pilot. Today I fly in business aviation, and I built the logbook I wanted to use.",
      more: "Read my story",
      bio: [
        "Nothing pointed me towards a cockpit. Nobody in my family is a pilot. I took a master's degree in corporate finance in Paris, then spent ten years in automotive marketing. A good career, clearly mapped out, with both feet on the ground.",
        "At 32, I changed heading. I left what I knew how to do and went back to page one: the classes, the exams, the first flying hours. Changing careers at that age means accepting to be a beginner again. It also means knowing exactly why you are there.",
        "Today I am a professional pilot with a business aviation company. No two days look alike: the destinations change, so do the hours, and every flight ends in the same place, the logbook.",
        "That is where my two lives meet. Finance taught me to insist on figures that are right, marketing to listen to the people who use a product, and flying showed me what was missing: a logbook that calculates, checks and warns, instead of one more table to fill in after the flight.",
        "Geardown is that logbook. I use it, I keep improving it, and I read what you write to me.",
      ],
    },
    es: {
      heading: "El piloto detrás de Geardown",
      role: "Piloto profesional de aviación ejecutiva, fundador de Geardown",
      short: "A los 32 años, tras diez años en el marketing del automóvil, empecé de cero para ser piloto. Hoy vuelo en aviación ejecutiva y he creado el libro de vuelo que quería usar.",
      more: "Leer mi historia",
      bio: [
        "Nada me destinaba a una cabina. Nadie en mi familia es piloto. Hice un máster en finanzas corporativas en París y después pasé diez años en el marketing del automóvil. Una buena carrera, bien trazada, con los dos pies en el suelo.",
        "A los 32 años cambié de rumbo. Dejé lo que sabía hacer para volver a la primera página: las clases, los exámenes, las primeras horas de vuelo. Cambiar de profesión a esa edad es aceptar ser principiante otra vez. También es saber exactamente por qué se está ahí.",
        "Hoy soy piloto profesional en una compañía de aviación ejecutiva. Ningún día se parece al anterior: cambian los destinos, cambian los horarios, y cada vuelo termina en el mismo sitio, el libro de vuelo.",
        "Ahí se unen mis dos vidas. Las finanzas me enseñaron a exigir cifras correctas, el marketing a escuchar a quienes usan un producto, y volar me mostró lo que faltaba: un libro que calcula, comprueba y avisa, en lugar de otra tabla que rellenar después del vuelo.",
        "Geardown es ese libro. Lo uso, lo sigo mejorando y leo lo que me escriben.",
      ],
    },
    de: {
      heading: "Der Pilot hinter Geardown",
      role: "Berufspilot in der Business Aviation, Gründer von Geardown",
      short: "Mit 32, nach zehn Jahren im Automobilmarketing, habe ich noch einmal bei null angefangen, um Pilot zu werden. Heute fliege ich in der Business Aviation und habe das Flugbuch gebaut, das ich selbst nutzen wollte.",
      more: "Meine Geschichte lesen",
      bio: [
        "Nichts deutete auf ein Cockpit hin. Niemand in meiner Familie ist Pilot. Ich habe in Paris einen Master in Unternehmensfinanzierung gemacht und danach zehn Jahre im Automobilmarketing gearbeitet. Eine gute, klar vorgezeichnete Laufbahn, mit beiden Beinen auf dem Boden.",
        "Mit 32 habe ich den Kurs geändert. Ich habe aufgegeben, was ich konnte, und wieder auf Seite eins begonnen: Unterricht, Prüfungen, die ersten Flugstunden. Ein Berufswechsel in diesem Alter heißt, wieder Anfänger zu sein. Er heißt auch, genau zu wissen, warum man da ist.",
        "Heute bin ich Berufspilot bei einem Unternehmen der Business Aviation. Kein Tag gleicht dem anderen: Die Ziele wechseln, die Zeiten auch, und jeder Flug endet am selben Ort, im Flugbuch.",
        "Dort treffen sich meine beiden Leben. Die Finanzwelt hat mich gelehrt, auf richtige Zahlen zu bestehen, das Marketing, den Nutzern eines Produkts zuzuhören, und das Fliegen hat mir gezeigt, was fehlte: ein Flugbuch, das rechnet, prüft und warnt, statt einer weiteren Tabelle nach dem Flug.",
        "Geardown ist dieses Flugbuch. Ich nutze es, entwickle es weiter und lese, was Sie mir schreiben.",
      ],
    },
  },
};
