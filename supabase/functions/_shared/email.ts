// The Geardown look of every e-mail sent by the functions and by the site (apps/web/src/lib/server/email.ts): the logo on the navy band, a white card, a green button,
// the team's signature and a footer saying why the pilot gets it. Tables and inline styles only (e-mail clients).
import { escapeHtml } from "./i18n.ts";

export type EmailLocale = "fr" | "en";

const NAVY = "#132845";
const GREEN = "#15803d";
const INK = "#0f172a";
const MUTED = "#64748b";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export interface EmailContent {
  locale: EmailLocale;
  /** shown in the inbox next to the subject, not in the message */
  preheader: string;
  /** "Bonjour Marie," */
  greeting: string;
  /** paragraphs of plain text (escaped here) */
  paragraphs: string[];
  /** a short list after the paragraphs, plain text */
  bullets?: string[];
  cta?: { label: string; url: string };
  /** a line under the button, plain text */
  after?: string;
  /** the team's signature; false for a message the team receives */
  signed?: boolean;
  /** why the pilot gets this e-mail, plain text */
  reason: string;
  /** a link that stops this kind of e-mail, shown in the footer: every e-mail we send on our own initiative has one */
  unsubscribeUrl?: string;
  appUrl: string;
}

/** The pilot's first name from their full name ("Marie Dupont" → "Marie"), or "" when unknown. */
export function firstName(fullName: string | null | undefined): string {
  const first = (fullName ?? "").trim().split(/\s+/)[0] ?? "";
  // an e-mail address or a single letter is no name to greet with
  return first.length > 1 && !first.includes("@") ? first.charAt(0).toUpperCase() + first.slice(1) : "";
}

export function greeting(locale: EmailLocale, name: string): string {
  return locale === "fr" ? (name ? `Bonjour ${name},` : "Bonjour,") : name ? `Hi ${name},` : "Hi,";
}

const p = (text: string, style = "") =>
  `<p style="margin:0 0 16px;font:16px/1.6 ${FONT};color:${INK};white-space:pre-line;${style}">${escapeHtml(text)}</p>`;

export function renderEmail(c: EmailContent): { html: string; text: string } {
  const fr = c.locale === "fr";
  const logo = `${c.appUrl}/email/geardown-logo.png`;
  const mark = `${c.appUrl}/email/geardown-mark.png`;
  const bullets = c.bullets?.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px">${c.bullets
        .map(
          (b) =>
            `<tr><td style="padding:0 10px 8px 0;vertical-align:top;font:16px/1.6 ${FONT};color:${GREEN}">&#10003;</td><td style="padding:0 0 8px;font:16px/1.6 ${FONT};color:${INK}">${escapeHtml(b)}</td></tr>`,
        )
        .join("")}</table>`
    : "";
  const cta = c.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td style="border-radius:10px;background:${GREEN}"><a href="${escapeHtml(c.cta.url)}" style="display:inline-block;padding:14px 26px;font:600 16px/1 ${FONT};color:#ffffff;text-decoration:none;border-radius:10px">${escapeHtml(c.cta.label)}</a></td></tr></table>`
    : "";
  const html = `<!doctype html>
<html lang="${c.locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Geardown</title></head>
<body style="margin:0;padding:0;background:#eef2f6">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(c.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="background:${NAVY};border-radius:16px 16px 0 0;padding:22px 28px">
<a href="${escapeHtml(c.appUrl)}"><img src="${escapeHtml(logo)}" width="200" height="37" alt="Geardown" style="display:block;border:0;width:200px;height:auto"></a>
</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 16px 16px;padding:32px 28px 28px">
${p(c.greeting)}
${c.paragraphs.map((x) => p(x)).join("\n")}
${bullets}${cta}${c.after ? p(c.after, `font-size:14px;color:${MUTED}`) : ""}
${c.signed === false ? "" : `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:12px"><tr>
<td style="padding-right:12px;vertical-align:middle"><img src="${escapeHtml(mark)}" width="40" height="40" alt="" style="display:block;border:0;border-radius:10px"></td>
<td style="vertical-align:middle;font:15px/1.5 ${FONT};color:${INK}">${fr ? "Bons vols," : "Blue skies,"}<br><strong>${fr ? "L'équipe Geardown" : "The Geardown team"}</strong></td>
</tr></table>`}
</td></tr>
<tr><td style="padding:20px 28px;font:13px/1.6 ${FONT};color:${MUTED};text-align:center">
${escapeHtml(c.reason)}<br>
${c.unsubscribeUrl ? `<a href="${escapeHtml(c.unsubscribeUrl)}" style="color:${MUTED};text-decoration:underline">${fr ? "Se désabonner" : "Unsubscribe"}</a><br>` : ""}<a href="${escapeHtml(c.appUrl)}" style="color:${MUTED}">geardown.app</a> · <a href="mailto:contact@geardown.app" style="color:${MUTED}">contact@geardown.app</a>
</td></tr>
</table></td></tr></table>
</body></html>`;
  const text = [
    c.greeting,
    "",
    ...c.paragraphs.flatMap((x) => [x, ""]),
    ...(c.bullets?.length ? [...c.bullets.map((b) => `- ${b}`), ""] : []),
    ...(c.cta ? [`${c.cta.label}: ${c.cta.url}`, ""] : []),
    ...(c.after ? [c.after, ""] : []),
    ...(c.signed === false ? [] : [fr ? "Bons vols," : "Blue skies,", fr ? "L'équipe Geardown" : "The Geardown team", ""]),
    "--",
    c.reason,
    ...(c.unsubscribeUrl ? [`${fr ? "Se désabonner" : "Unsubscribe"}: ${c.unsubscribeUrl}`] : []),
    "geardown.app · contact@geardown.app",
  ].join("\n");
  return { html, text };
}
