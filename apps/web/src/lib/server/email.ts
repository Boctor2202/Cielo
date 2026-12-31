import { renderEmail, type EmailContent } from "../../../../../supabase/functions/_shared/email.ts";
import { SITE_URL } from "@/lib/seo";

/** The Geardown look for the e-mails the site sends: the same template as the functions', so every e-mail matches. */
export const brandedEmail = (c: Omit<EmailContent, "appUrl">) => renderEmail({ ...c, appUrl: SITE_URL });

/** Text typed by someone, cut into paragraphs (single line breaks are kept inside each). */
export const paragraphsOf = (text: string): string[] => text.replace(/\r\n/g, "\n").split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
