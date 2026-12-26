// Tiny FR/EN message catalogue for server-sent notifications.
export type Locale = "fr" | "en";

/** `opens`: from today the document can be revalidated without shortening its validity; `opensOn`: when that will be. */
export function licenseAlertText(locale: Locale, code: string, daysLeft: number, validUntil: string, opens = false, opensOn?: string): { title: string; body: string } {
  if (locale === "en") {
    if (opens) {
      return { title: `${code}: you can revalidate from today`, body: `From today, you can revalidate your ${code} without shortening it: the new validity will run from ${validUntil}, not from the day of the examination or check.` };
    }
    if (daysLeft === 0) return { title: `${code} expires today`, body: `Your ${code} expires today (${validUntil}).` };
    const wait = opensOn ? ` Revalidate from ${opensOn}: any earlier would shorten the new validity.` : "";
    return { title: `${code} expires in ${daysLeft} days`, body: `Your ${code} is valid until ${validUntil} (${daysLeft} days left).${wait}` };
  }
  if (opens) {
    return { title: `${code} : revalidation possible dès aujourd'hui`, body: `Dès aujourd'hui, vous pouvez revalider votre ${code} sans écourter sa durée : la nouvelle validité partira du ${validUntil}, et non du jour de l'examen ou du contrôle.` };
  }
  if (daysLeft === 0) return { title: `${code} expire aujourd'hui`, body: `Votre ${code} expire aujourd'hui (${validUntil}).` };
  const wait = opensOn ? ` Revalidez à partir du ${opensOn} : plus tôt, la nouvelle validité serait écourtée.` : "";
  return { title: `${code} expire dans ${daysLeft} jours`, body: `Votre ${code} est valide jusqu'au ${validUntil} (encore ${daysLeft} jours).${wait}` };
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
