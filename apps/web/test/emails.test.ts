import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderEmail } from "../../../supabase/functions/_shared/email";
import { lifecycleEmail } from "../../../supabase/functions/lifecycle-emails/email";
import { trialEmail } from "../../../supabase/functions/trial-reminders/email";
import { alertEmail } from "../../../supabase/functions/license-alerts/email";

const ROOT = join(__dirname, "../../..");
const files = (d: string): string[] =>
  readdirSync(d).flatMap((f) => (f === "node_modules" || f.startsWith(".") ? [] : statSync(join(d, f)).isDirectory() ? files(join(d, f)) : /\.tsx?$/.test(f) ? [join(d, f)] : []));

describe("every e-mail wears the Geardown look", () => {
  it("no sender writes its own HTML: all go through the shared template", () => {
    const senders = [...files(join(ROOT, "apps/web/src")), ...files(join(ROOT, "supabase/functions"))].filter((f) => readFileSync(f, "utf8").includes("api.resend.com/emails"));
    expect(senders.length).toBeGreaterThanOrEqual(6);
    for (const f of senders) {
      const s = readFileSync(f, "utf8");
      expect(s, f).toMatch(/brandedEmail\(|alertEmail\(|trialEmail\(|lifecycleEmail\(/);
      expect(s, f).not.toMatch(/`<p|"<p/);
    }
  });

  it("document alert: logo, first name, a date to read, a button; what is typed is escaped", () => {
    const one = { licenseId: "1", code: "IR(ME)", validUntil: "2027-03-31", daysLeft: 90, opens: true };
    const en = alertEmail("en", "Marie", [one], "https://geardown.app", "https://x.test/off");
    expect(en.subject).toBe("IR(ME): you can revalidate from today");
    expect(en.html).toContain("/email/geardown-logo.png");
    expect(en.html).toContain("Hi Marie,");
    expect(en.html).toContain("31 March 2027");
    expect(en.html).toContain("https://geardown.app/en/app/documents");
    const fr = alertEmail("fr", "", [{ ...one, code: "<b>x</b>", opens: false, daysLeft: 30, validUntil: "2027-04-01" }, one], "https://geardown.app", "https://x.test/off");
    expect(fr.subject).toBe("2 documents à prévoir");
    expect(fr.html).not.toContain("<b>x</b>");
    expect(fr.text).toContain("1er avril 2027");
  });

  it("every e-mail we send on our own initiative can be stopped: a link in the footer and the mail app's own button", () => {
    const unsubscribeUrl = "https://x.test/off?u=1&t=2";
    for (const locale of ["fr", "en"] as const) {
      for (const m of [
        alertEmail(locale, "Marie", [{ licenseId: "1", code: "IR(ME)", validUntil: "2027-03-31", daysLeft: 90 }], "https://geardown.app", unsubscribeUrl),
        trialEmail({ to: "x@example.com", locale, daysLeft: 7, name: "Marie", endsOn: new Date("2027-01-31T00:00:00Z"), flights: 3, unsubscribeUrl }, "https://geardown.app"),
        lifecycleEmail({ kind: "welcome", locale, name: "Marie", trialDaysLeft: 30, unsubscribeUrl }, "https://geardown.app"),
      ]) {
        expect(m.html).toContain('href="https://x.test/off?u=1&amp;t=2"');
        expect(m.html).toContain(locale === "fr" ? ">Se désabonner</a>" : ">Unsubscribe</a>");
        expect(m.text).toContain(unsubscribeUrl);
      }
    }
    for (const f of ["license-alerts", "trial-reminders", "lifecycle-emails"]) expect(readFileSync(join(ROOT, "supabase/functions", f, "index.ts"), "utf8"), f).toContain("headers: unsubscribeHeaders(");
  });

  it("a message to the team carries no signature", () => {
    const m = renderEmail({ locale: "fr", preheader: "", greeting: "Message de X", paragraphs: ["a\nb"], signed: false, reason: "r", appUrl: "https://geardown.app" });
    expect(m.html).not.toContain("L&#39;équipe Geardown");
    expect(m.html).not.toContain("L'équipe Geardown");
    expect(m.text).not.toContain("Bons vols");
  });
});
