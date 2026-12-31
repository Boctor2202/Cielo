// Tiny FR/EN message catalogue for server-sent notifications.
export type Locale = "fr" | "en";

/** 2027-03-31 → "31 March 2027" / "31 mars 2027" (1er in French). */
export function longDate(locale: Locale, iso: string): string {
  const s = new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString(locale === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return locale === "fr" ? s.replace(/^1 /, "1er ") : s;
}

/** `opens`: from today the document can be revalidated without shortening its validity; `opensOn`: when that will be. */
export function licenseAlertText(locale: Locale, code: string, daysLeft: number, validUntil: string, opens = false, opensOn?: string): { title: string; body: string } {
  const until = longDate(locale, validUntil);
  const from = opensOn ? longDate(locale, opensOn) : "";
  if (locale === "en") {
    if (opens) {
      return { title: `${code}: you can revalidate from today`, body: `From today, you can revalidate your ${code} without shortening it: the new validity will run from ${until}, not from the day of the examination or check.` };
    }
    if (daysLeft === 0) return { title: `${code} expires today`, body: `Your ${code} expires today (${until}).` };
    const wait = opensOn ? ` Revalidate from ${from}: any earlier would shorten the new validity.` : "";
    return { title: `${code} expires in ${daysLeft} days`, body: `Your ${code} is valid until ${until} (${daysLeft} days left).${wait}` };
  }
  if (opens) {
    return { title: `${code} : revalidation possible dès aujourd'hui`, body: `Dès aujourd'hui, vous pouvez revalider votre ${code} sans écourter sa durée : la nouvelle validité partira du ${until}, et non du jour de l'examen ou du contrôle.` };
  }
  if (daysLeft === 0) return { title: `${code} expire aujourd'hui`, body: `Votre ${code} expire aujourd'hui (${until}).` };
  const wait = opensOn ? ` Revalidez à partir du ${from} : plus tôt, la nouvelle validité serait écourtée.` : "";
  return { title: `${code} expire dans ${daysLeft} jours`, body: `Votre ${code} est valide jusqu'au ${until} (encore ${daysLeft} jours).${wait}` };
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
