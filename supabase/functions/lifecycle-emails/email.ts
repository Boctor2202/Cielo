// The getting-started e-mails: subject and content, kept apart from the function so they can be previewed and tested.
import { greeting, renderEmail, type EmailLocale } from "../_shared/email.ts";
import type { LifecycleKind } from "./plan.ts";

export interface LifecycleEmail {
  kind: LifecycleKind;
  locale: EmailLocale;
  /** first name, "" when unknown */
  name: string;
  /** days left in the trial, null for a subscribed pilot */
  trialDaysLeft: number | null;
  unsubscribeUrl: string;
}

const IMPORT_FORMATS = {
  fr: [
    "Un fichier : LogTen, Flylog, CrewLounge, mccPILOTLOG, Excel ou CSV.",
    "Un relevé d'heures de votre compagnie, en PDF.",
    "Un carnet papier : quelques photos des pages suffisent.",
  ],
  en: [
    "A file: LogTen, Flylog, CrewLounge, mccPILOTLOG, Excel or CSV.",
    "Your airline's flight-hours statement, as a PDF.",
    "A paper logbook: a few photos of its pages are enough.",
  ],
};

export function lifecycleEmail(e: LifecycleEmail, appUrl: string): { subject: string; html: string; text: string } {
  const fr = e.locale === "fr";
  const L = (f: string, en: string) => (fr ? f : en);
  const who = e.name ? `${e.name}, ` : "";
  // the subject reads "Marie, importez…" or "Importez…"
  const lead = (f: string, en: string) => (e.name ? `${who}${L(f, en)}` : L(f, en).charAt(0).toUpperCase() + L(f, en).slice(1));
  const importUrl = `${appUrl}/${e.locale}/app/${fr ? "carnet" : "logbook"}/import`;
  const importCta = { label: L("Importer mon carnet", "Import my logbook"), url: importUrl };
  const reply = L("Une question ? Répondez simplement à cet e-mail, nous lisons tout.", "Any question? Just reply to this e-mail, we read everything.");
  const tipsReason = L(
    "Vous recevez ces conseils car vous avez créé un compte Geardown avec cette adresse.",
    "You are receiving these tips because you created a Geardown account with this address.",
  );
  const base = { locale: e.locale, appUrl, greeting: greeting(e.locale, e.name), unsubscribeUrl: e.unsubscribeUrl };
  let subject: string;
  let content: Omit<Parameters<typeof renderEmail>[0], keyof typeof base>;

  switch (e.kind) {
    case "welcome":
      subject = L(`Bienvenue sur Geardown${e.name ? `, ${e.name}` : ""}`, `Welcome to Geardown${e.name ? `, ${e.name}` : ""}`);
      content = {
        preheader: L("Trois gestes pour que votre carnet travaille pour vous dès aujourd'hui.", "Three steps to make your logbook work for you today."),
        paragraphs: [L("Votre carnet de vol est prêt. Trois gestes pour qu'il travaille pour vous dès aujourd'hui :", "Your logbook is ready. Three steps to make it work for you today:")],
        bullets: [
          L(
            "Importez votre carnet actuel : LogTen, Flylog, CrewLounge, Excel, relevé d'heures de votre compagnie ou photos d'un carnet papier.",
            "Import your current logbook: LogTen, Flylog, CrewLounge, Excel, your airline's hours statement or photos of a paper logbook.",
          ),
          L("Connectez votre planning : vos vols arrivent tout seuls, prêts à valider.", "Connect your roster: your flights arrive on their own, ready to confirm."),
          L("Enregistrez votre signature : vos vols peuvent se signer automatiquement le lendemain.", "Save your signature: your flights can be signed automatically the day after."),
        ],
        cta: importCta,
        after: reply,
        reason: L(
          "Vous recevez cet e-mail car vous venez de créer un compte Geardown avec cette adresse.",
          "You are receiving this e-mail because you just created a Geardown account with this address.",
        ),
      };
      break;

    case "import_d2":
      subject = lead("importez vos heures en 2 minutes", "import your hours in 2 minutes");
      content = {
        preheader: L("Geardown reconnaît votre ancien carnet et recalcule vos totaux.", "Geardown reads your old logbook and works out your totals."),
        paragraphs: [
          L(
            "Votre carnet Geardown est encore vide. Le plus rapide : importez celui que vous tenez déjà. Geardown reconnaît les colonnes et recalcule vos totaux.",
            "Your Geardown logbook is still empty. The quickest way: import the one you already keep. Geardown recognises its columns and works out your totals.",
          ),
          L("Vous vérifiez chaque vol avant l'enregistrement, et un import s'annule en un clic.", "You check every flight before it is saved, and an import can be undone in one click."),
        ],
        bullets: IMPORT_FORMATS[e.locale],
        cta: importCta,
        after: reply,
        reason: tipsReason,
      };
      break;

    case "roster_d5":
      subject = lead("vos vols arrivent sans les saisir", "your flights, without typing them");
      content = {
        preheader: L("Connectez votre planning : chaque vol terminé arrive déjà rempli.", "Connect your roster: every flight flown arrives already filled in."),
        paragraphs: [
          L(
            "Vous volez en compagnie ? Connectez votre planning : chaque vol terminé arrive dans Geardown déjà rempli (date, numéro de vol, aéroports, horaires). Il ne reste qu'à le valider.",
            "Flying for an airline? Connect your roster: every flight flown arrives in Geardown already filled in (date, flight number, airports, times). You just confirm it.",
          ),
        ],
        bullets: [
          L(
            "Abonnez Geardown au calendrier de votre compagnie ou de votre portail équipage (Leon, AIMS, Netline…) : il se met à jour tout seul.",
            "Subscribe Geardown to your airline's or crew portal's calendar (Leon, AIMS, Netline…): it stays up to date on its own.",
          ),
          L("Ou importez votre planning en PDF ou en fichier .ics.", "Or import your roster as a PDF or an .ics file."),
          L(
            "Le planning donne les horaires prévus. En fin de mois, importez le relevé d'heures que vous envoie votre compagnie : Geardown remplace les horaires prévus par vos heures réelles et vous signale les vols qui n'ont pas eu lieu.",
            "Your roster gives the planned times. At the end of the month, import the hours statement your airline sends you: Geardown replaces the planned times with your actual hours and points out the flights that did not happen.",
          ),
        ],
        cta: { label: L("Connecter mon planning", "Connect my roster"), url: `${appUrl}/${e.locale}/app/roster` },
        after: reply,
        reason: tipsReason,
      };
      break;

    case "import_d10":
      subject = lead("besoin d'un coup de main pour importer votre carnet ?", "need a hand importing your logbook?");
      content = {
        preheader: L("Dites-nous ce que vous utilisez, on vous indique comment l'importer.", "Tell us what you use, we'll show you how to import it."),
        paragraphs: [
          L(
            "Votre carnet Geardown est toujours vide. Souvent, c'est le format de l'ancien carnet qui pose question.",
            "Your Geardown logbook is still empty. Often, it's the format of the old logbook that raises questions.",
          ),
          L(
            "Répondez simplement à cet e-mail avec le nom de votre application ou une photo d'une page de votre carnet : nous vous indiquons comment l'importer.",
            "Just reply to this e-mail with the name of your app or a photo of a page of your logbook: we'll tell you how to import it.",
          ),
          L(
            "Vous pouvez aussi commencer par vos derniers vols seulement, et reporter les totaux de votre carnet précédent.",
            "You can also start with your latest flights only, and carry over the totals of your previous logbook.",
          ),
        ],
        cta: importCta,
        reason: tipsReason,
      };
      break;

    case "import_d18": {
      const n = e.trialDaysLeft;
      const onTrial = n !== null && n > 0;
      subject = onTrial
        ? L(`${who}${n} ${n === 1 ? "jour" : "jours"} d'essai restant${n === 1 ? "" : "s"} : voyez ce que Geardown fait de vos heures`, `${who}${n} trial ${n === 1 ? "day" : "days"} left: see what Geardown does with your hours`)
        : lead("voyez ce que Geardown fait de vos heures", "see what Geardown does with your hours");
      content = {
        preheader: L("Totaux, expérience récente, échéances et export PDF, dès vos vols importés.", "Totals, recency, expiry dates and a PDF export, as soon as your flights are in."),
        paragraphs: [
          onTrial
            ? L(`Il vous reste ${n} ${n === 1 ? "jour" : "jours"} d'essai et votre carnet est encore vide. Une fois vos vols importés, Geardown vous montre tout de suite :`, `You have ${n} trial ${n === 1 ? "day" : "days"} left and your logbook is still empty. Once your flights are in, Geardown shows you right away:`)
            : L("Votre carnet est encore vide. Une fois vos vols importés, Geardown vous montre tout de suite :", "Your logbook is still empty. Once your flights are in, Geardown shows you right away:"),
        ],
        bullets: [
          L("Vos totaux par fonction, par type et de nuit, au format EASA ou FAA.", "Your totals by function, by type and at night, in EASA or FAA format."),
          L(
            "Votre expérience récente (3 décollages et atterrissages en 90 jours) et les échéances de votre licence et de votre médical.",
            "Your recency (3 takeoffs and landings in 90 days) and your licence and medical expiry dates.",
          ),
          L("Un carnet exportable en PDF, signé, prêt pour un contrôle ou un recrutement.", "A logbook you can export as a signed PDF, ready for a check or a job application."),
        ],
        cta: importCta,
        after: L("Pas le temps ? Commencez par vos vols du dernier mois, le reste peut attendre.", "No time? Start with last month's flights, the rest can wait."),
        reason: tipsReason,
      };
      break;
    }
  }
  const { html, text } = renderEmail({ ...base, ...content });
  return { subject, html, text };
}
