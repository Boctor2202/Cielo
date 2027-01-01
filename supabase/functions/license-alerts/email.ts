// The document alert e-mail: subject and content, kept apart from the function so it can be previewed and tested.
import { greeting, renderEmail } from "../_shared/email.ts";
import { licenseAlertText, type Locale } from "../_shared/i18n.ts";

export interface Alert {
  licenseId: string;
  code: string;
  validUntil: string;
  daysLeft: number;
  opens?: boolean;
  opensOn?: string;
}

export function alertEmail(locale: Locale, name: string, alerts: Alert[], appUrl: string, unsubscribeUrl: string): { subject: string; html: string; text: string } {
  const fr = locale === "fr";
  const lines = alerts.map((a) => licenseAlertText(locale, a.code, a.daysLeft, a.validUntil, a.opens, a.opensOn));
  const subject = lines.length === 1 ? lines[0]!.title : fr ? `${lines.length} documents à prévoir` : `${lines.length} documents to plan for`;
  const { html, text } = renderEmail({
    locale,
    appUrl,
    unsubscribeUrl,
    preheader: lines.length === 1 ? lines[0]!.body : lines.map((l) => l.title).join(" · "),
    greeting: greeting(locale, name),
    paragraphs: lines.map((l) => l.body),
    cta: { label: fr ? "Voir mes documents" : "See my documents", url: `${appUrl}/${locale}/app/documents` },
    after: fr ? "Une fois le document renouvelé, mettez sa date à jour dans Geardown : les prochains rappels suivront." : "Once it is renewed, update its date in Geardown: the next reminders will follow.",
    reason: fr
      ? "Vous recevez cet e-mail car ce document est suivi dans votre compte Geardown."
      : "You are receiving this e-mail because this document is tracked in your Geardown account.",
  });
  return { subject, html, text };
}
