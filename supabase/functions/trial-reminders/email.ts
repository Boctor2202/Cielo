// The trial reminder e-mail: subject and content, kept apart from the function so it can be previewed and tested.
import { greeting, renderEmail, type EmailLocale } from "../_shared/email.ts";

export interface TrialEmail {
  to: string;
  locale: EmailLocale;
  daysLeft: 7 | 1;
  /** first name, "" when unknown */
  name: string;
  endsOn: Date;
  /** flights in the logbook, null when unknown */
  flights: number | null;
  unsubscribeUrl: string;
}

/** The reminder's subject and content, in the pilot's language (French for French pilots, English otherwise). */
export function trialEmail(e: TrialEmail, appUrl: string): { subject: string; html: string; text: string } {
  const fr = e.locale === "fr";
  const day = e.endsOn.toLocaleDateString(fr ? "fr-FR" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
  const when = fr ? (e.daysLeft === 7 ? "dans 7 jours" : "demain") : e.daysLeft === 7 ? "in 7 days" : "tomorrow";
  const who = e.name ? `${e.name}, ` : "";
  const subject = fr ? `${who}${e.name ? "votre" : "Votre"} essai Geardown se termine ${when}` : `${who}${e.name ? "your" : "Your"} Geardown trial ends ${when}`;
  const n = e.flights;
  const logged =
    n === null
      ? null
      : n === 0
        ? fr
          ? "Votre carnet est encore vide : importez votre ancien carnet (LogTen, Flylog, CrewLounge, Excel ou photo d'un carnet papier) pour voir vos heures en quelques minutes."
          : "Your logbook is still empty: import your old one (LogTen, Flylog, CrewLounge, Excel or a photo of a paper logbook) to see your hours in minutes."
        : fr
          ? `Depuis le début de l'essai, votre carnet compte ${n} vol${n > 1 ? "s" : ""}.`
          : `Your logbook now holds ${n} flight${n > 1 ? "s" : ""}.`;
  const { html, text } = renderEmail({
    locale: e.locale,
    appUrl,
    unsubscribeUrl: e.unsubscribeUrl,
    preheader: fr ? `Votre carnet reste à vous : rien n'est supprimé à la fin de l'essai, le ${day}.` : `Your logbook stays yours: nothing is deleted when the trial ends on ${day}.`,
    greeting: greeting(e.locale, e.name),
    paragraphs: [
      fr ? `Votre essai gratuit de Geardown se termine ${when}, le ${day}.` : `Your free Geardown trial ends ${when}, on ${day}.`,
      ...(logged ? [logged] : []),
      fr
        ? "À la fin de l'essai, rien n'est supprimé : votre carnet reste consultable et exportable. Pour continuer à saisir vos vols, choisissez la formule qui vous convient :"
        : "When the trial ends, nothing is deleted: your logbook stays readable and exportable. To keep logging flights, choose the plan that suits you:",
    ],
    bullets: fr
      ? ["Basic : le carnet, les imports, les exports EASA et FAA, les signatures et l'expérience récente.", "Max : en plus le roster, la FTL, les escales, le radar, l'audit, les offres d'emploi, le CV et Roger, votre assistant."]
      : ["Basic: the logbook, imports, EASA and FAA exports, signatures and recency.", "Max: adds the roster, FTL, layovers, radar, audit, pilot jobs, the CV and Roger, your assistant."],
    cta: { label: fr ? "Choisir ma formule" : "Choose my plan", url: `${appUrl}/${e.locale}/app/${fr ? "parametres" : "settings"}` },
    after: fr ? "Une question ? Répondez simplement à cet e-mail, nous lisons tout." : "Any question? Just reply to this e-mail, we read everything.",
    reason: fr
      ? "Vous recevez cet e-mail car vous avez commencé un essai gratuit de Geardown avec cette adresse."
      : "You are receiving this e-mail because you started a free Geardown trial with this address.",
  });
  return { subject, html, text };
}
