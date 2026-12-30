"use client";
import type { Locale } from "@/lib/seo";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { isCloudEnabled, SITE, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/config/site";
import { supabase } from "@/lib/supabase";
import { ensurePilot } from "@/lib/repo";
import { loadAirports } from "@/lib/airports";
import { loadDemo } from "@/lib/demo";
import { track } from "@/lib/metrics";
import { AD_PARAM, adSource } from "@/lib/ad-source";
import { db } from "@/lib/db";
import { LogoMark } from "./Logo";
import { GearButton, useGear } from "./app/GearButton";

export function AuthCard({ mode }: { mode: "login" | "signup" }) {
  const t = useTranslations("auth");
  const tg = useTranslations("gear");
  const gear = useGear();
  const locale = useLocale() as Locale;
  const router = useRouter();
  const search = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [code, setCode] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  /** form → (sign-up) verify the e-mail code; forgot → code + new password */
  const [step, setStep] = useState<"form" | "verify" | "forgot" | "reset" | "newPassword">(search.get("reset") === "1" ? "newPassword" : "form");
  const cloud = isCloudEnabled();
  // only the sign-in methods actually switched on in Supabase (Apple / Google need their own setup)
  const [providers, setProviders] = useState<{ apple: boolean; google: boolean }>({ apple: false, google: false });
  useEffect(() => {
    if (!cloud) return;
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })
      .then((r) => r.json())
      .then((d: { external?: Record<string, boolean> }) => setProviders({ apple: !!d.external?.apple, google: !!d.external?.google }))
      .catch(() => undefined);
  }, [cloud]);
  // Google refuses its sign-in inside the browser of Instagram or Facebook: its button is left out there
  const [embedded, setEmbedded] = useState(false);
  useEffect(() => setEmbedded(/Instagram|FBAN|FBAV|FB_IAB/.test(navigator.userAgent)), []);
  const google = providers.google && !embedded;
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/${locale}/app${adSource() ? `?${AD_PARAM}` : ""}` : undefined;
  const resetTo = typeof window !== "undefined" ? `${window.location.origin}/${locale}/${locale === "en" ? "login" : "connexion"}?reset=1` : undefined;
  // plan picked on the pricing page: the 7-day trial checkout opens right after the first sign-in
  useEffect(() => {
    const plan = search.get("plan");
    if (mode === "signup" && (plan === "basic" || plan === "premium")) {
      try {
        localStorage.setItem("geardown-plan", plan);
        localStorage.setItem("geardown-interval", search.get("interval") === "yearly" ? "yearly" : "monthly");
      } catch {}
    }
  }, [mode, search]);

  async function local(withDemo: boolean) {
    setState("busy");
    await ensurePilot(locale);
    if (withDemo && (await db().t("flights").count()) === 0) {
      await loadDemo(await loadAirports(), locale);
      track("demo_open");
    }
    router.push("/app");
  }

  /** Supabase errors in the pilot's words; its own messages (and its name) never reach the screen. */
  function fail(e: { message?: string; code?: string } | null) {
    const m = `${e?.code ?? ""} ${e?.message ?? ""}`.toLowerCase();
    const key = /invalid login|invalid_credentials/.test(m)
      ? "errCredentials"
      : /not confirmed|email_not_confirmed/.test(m)
        ? "errNotConfirmed"
        : /already registered|already exists|user_already_exists/.test(m)
          ? "errExists"
          : /expired|invalid.*(otp|token)|otp_expired/.test(m)
            ? "errCode"
            : /rate|too many|over_email_send_rate_limit|security purposes/.test(m)
              ? "errRate"
              : /weak_password|pwned|known to be weak|easy to guess/.test(m)
                ? "errPwned"
              : /password/.test(m)
                ? "errPassword"
                : "errGeneric";
    setError(t(key));
    setState("error");
    gear.fail(t(key));
  }
  const busy = () => (setState("busy"), setError(""), setInfo(""));
  const enter = () => router.push("/app");

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    const sb = supabase();
    if (!sb) return;
    busy();
    gear.busy();
    const { error } = await sb.auth.signInWithPassword({ email, password });
    // the language of the e-mails sent later (password, address change): the one the pilot uses now
    if (!error) void sb.auth.updateUser({ data: { locale } }).catch(() => null);
    // the three greens, then the logbook
    if (!error) return void gear.done().then(enter);
    if (/not confirmed/i.test(error.message)) {
      gear.reset();
      await sb.auth.resend({ type: "signup", email });
      setStep("verify");
      setInfo(t("codeSent", { email }));
      setState("idle");
      return;
    }
    fail(error);
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    const sb = supabase();
    if (!sb) return;
    if (password.length < 8) return (setError(t("errPassword")), setState("error"));
    busy();
    const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo, data: { locale, ...(adSource() ? { source: adSource() } : {}) } } });
    if (error) return fail(error);
    if (data.session) return enter();
    setStep("verify");
    setInfo(t("codeSent", { email }));
    setState("idle");
  }

  async function verifySignup(e: React.FormEvent) {
    e.preventDefault();
    const sb = supabase();
    if (!sb) return;
    busy();
    const { error } = await sb.auth.verifyOtp({ email, token: code.trim(), type: "signup" });
    if (error) return fail(error);
    enter();
  }

  async function sendReset(e: React.FormEvent) {
    e.preventDefault();
    const sb = supabase();
    if (!sb) return;
    busy();
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: resetTo });
    if (error) return fail(error);
    setStep("reset");
    setInfo(t("codeSent", { email }));
    setState("idle");
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    const sb = supabase();
    if (!sb) return;
    if (password.length < 8) return (setError(t("errPassword")), setState("error"));
    busy();
    const v = await sb.auth.verifyOtp({ email, token: code.trim(), type: "recovery" });
    if (v.error) return fail(v.error);
    const u = await sb.auth.updateUser({ password });
    if (u.error) return fail(u.error);
    enter();
  }

  /** Signed in by the reset link: only the new password is missing. */
  async function setNewPassword(e: React.FormEvent) {
    e.preventDefault();
    const sb = supabase();
    if (!sb) return;
    if (password.length < 8) return (setError(t("errPassword")), setState("error"));
    busy();
    const u = await sb.auth.updateUser({ password });
    if (u.error) return fail(u.error);
    enter();
  }

  async function resend(type: "signup" | "recovery") {
    const sb = supabase();
    if (!sb) return;
    busy();
    const { error } = type === "signup" ? await sb.auth.resend({ type: "signup", email, options: { emailRedirectTo: redirectTo } }) : await sb.auth.resetPasswordForEmail(email, { redirectTo: resetTo });
    if (error) return fail(error);
    setInfo(t("codeSent", { email }));
    setState("idle");
  }

  async function oauth(provider: "apple" | "google") {
    await supabase()?.auth.signInWithOAuth({ provider, options: { redirectTo } });
  }

  const demo = search.get("demo") === "1";

  return (
    <div className={mode === "signup" ? "mx-auto w-full max-w-md" : "mx-auto w-full max-w-md px-4 py-16"}>
      <div className={mode === "signup" ? "card p-6 shadow-[0_40px_90px_-30px_rgba(0,0,0,.7)] sm:p-8" : "card p-7 sm:p-8"}>
        {mode === "login" && <LogoMark size={36} />}
        <h1 className={`${mode === "login" ? "mt-5 " : ""}text-2xl font-bold tracking-tight`}>{mode === "login" ? t("loginTitle") : t("signupTitle")}</h1>
        {mode === "signup" && step === "form" && <p className="mt-2 text-[15px] text-muted">{t("signupLead").replace("%TRIAL%", String(SITE.pricing.trialDays))}</p>}

        {demo && (
          <button type="button" className="btn btn-primary mt-6 w-full" onClick={() => local(true)} disabled={state === "busy"}>
            {t("demo")}
          </button>
        )}

        {cloud ? (
          <>
            {step === "form" && (providers.apple || google) && (
            <div className="mt-6 grid gap-2.5">
              {providers.apple && (
              <button type="button" className="btn btn-secondary w-full" onClick={() => oauth("apple")}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9-.1 0-2.7-1-2.7-4.1zM13.9 5c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.1 1.1.1 2.3-.6 3-1.5z" /></svg>
                {t("apple")}
              </button>
              )}
              {google && (
              <button type="button" className="btn btn-secondary w-full" onClick={() => oauth("google")}>
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden><path fill="#4285F4" d="M22.6 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2-1.9 3.3-4.7 3.3-8.1z" /><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9z" /><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" /></svg>
                {t("google")}
              </button>
              )}
            </div>
            )}
            {step === "form" && (providers.apple || google) && (
            <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wider text-muted">
              <span className="h-px flex-1 bg-border" /> {t("or")} <span className="h-px flex-1 bg-border" />
            </div>
            )}
            {(() => {
              const field = (label: string, input: React.ReactNode) => (
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">{label}</span>
                  {input}
                </label>
              );
              const emailInput = field(t("email"), <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" autoComplete="email" />);
              const codeInput = field(
                t("code"),
                <input inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} className="input num text-center text-xl tracking-[0.4em]" placeholder="••••••" />,
              );
              const feedback = (
                <>
                  {info && <p className="text-sm text-success">{info}</p>}
                  {state === "error" && <p className="text-sm text-warning">{error}</p>}
                </>
              );
              const back = (
                <button type="button" className="text-sm font-semibold text-muted underline" onClick={() => (setStep("form"), setError(""), setInfo(""), setState("idle"))}>
                  {t("back")}
                </button>
              );
              if (step === "verify")
                return (
                  <form onSubmit={verifySignup} className="mt-4 space-y-3">
                    <p className="text-sm text-muted">{t("verifyIntro")}</p>
                    {codeInput}
                    <button className="btn btn-primary w-full" disabled={state === "busy" || code.length < 6}>{t("verify")}</button>
                    {feedback}
                    <div className="flex justify-between">
                      {back}
                      <button type="button" className="text-sm font-semibold text-accent" onClick={() => resend("signup")}>{t("resend")}</button>
                    </div>
                  </form>
                );
              if (step === "newPassword")
                return (
                  <form onSubmit={setNewPassword} className="space-y-3">
                    <p className="text-sm text-muted">{t("newPasswordIntro")}</p>
                    {field(t("newPassword"), <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="new-password" />)}
                    <button className="btn btn-primary w-full" disabled={state === "busy"}>{t("savePassword")}</button>
                    {feedback}
                  </form>
                );
              if (step === "forgot")
                return (
                  <form onSubmit={sendReset} className="space-y-3">
                    <p className="text-sm text-muted">{t("forgotIntro")}</p>
                    {emailInput}
                    <button className="btn btn-primary w-full" disabled={state === "busy"}>{t("sendCode")}</button>
                    {feedback}
                    {back}
                  </form>
                );
              if (step === "reset")
                return (
                  <form onSubmit={reset} className="space-y-3">
                    {codeInput}
                    {field(t("newPassword"), <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="new-password" />)}
                    <button className="btn btn-primary w-full" disabled={state === "busy" || code.length < 6}>{t("savePassword")}</button>
                    {feedback}
                    <div className="flex justify-between">
                      {back}
                      <button type="button" className="text-sm font-semibold text-accent" onClick={() => resend("recovery")}>{t("resend")}</button>
                    </div>
                  </form>
                );
              return mode === "login" ? (
                <form onSubmit={signIn} className="space-y-3">
                  {emailInput}
                  {field(t("password"), <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="current-password" />)}
                  <GearButton type="submit" phase={gear.phase} message={gear.message} label={t("signIn")} doneLabel={tg("signedIn")} disabled={state === "busy"} />
                  {gear.phase !== "error" && feedback}
                  <button type="button" className="text-sm font-semibold text-accent" onClick={() => (setStep("forgot"), setError(""), setState("idle"))}>
                    {t("forgot")}
                  </button>
                  <p className="text-xs text-muted">{t("firstPasswordHint")}</p>
                </form>
              ) : (
                <form onSubmit={signUp} className="space-y-3">
                  {emailInput}
                  <div>
                    <div className="mb-1.5 flex items-baseline justify-between">
                      <label htmlFor="signup-password" className="text-sm font-medium">{t("password")}</label>
                      <button type="button" aria-pressed={shown} aria-controls="signup-password" className="text-sm font-semibold text-accent" onClick={() => setShown((v) => !v)}>
                        {shown ? t("hidePassword") : t("showPassword")}
                      </button>
                    </div>
                    <input id="signup-password" type={shown ? "text" : "password"} required minLength={8} placeholder={t("passwordRule")} value={password} onChange={(e) => setPassword(e.target.value)} className="input" autoComplete="new-password" />
                  </div>
                  <button type="submit" className="btn btn-primary !mt-5 min-h-12 w-full text-base" disabled={state === "busy"}>
                    {state === "busy" && <LoaderCircle size={18} className="animate-spin" aria-hidden />}
                    {t("start")}
                  </button>
                  {feedback}
                  <p className="text-xs leading-relaxed text-muted">
                    {t.rich("agreeNote", {
                      terms: (c) => <Link href="/legal/cgu" className="underline underline-offset-2 hover:text-text" target="_blank">{c}</Link>,
                      privacy: (c) => <Link href="/legal/confidentialite" className="underline underline-offset-2 hover:text-text" target="_blank">{c}</Link>,
                    })}
                  </p>
                </form>
              );
            })()}
          </>
        ) : (
          <>
            <p className="mt-4 rounded-lg bg-surface-2 p-3 text-sm text-muted">{t("localInfo")}</p>
            <button type="button" className="btn btn-primary mt-5 w-full" onClick={() => local(false)} disabled={state === "busy"}>
              {t("local")}
            </button>
            {!demo && (
              <button type="button" className="btn btn-secondary mt-2.5 w-full" onClick={() => local(true)} disabled={state === "busy"}>
                {t("demo")}
              </button>
            )}
          </>
        )}

        <p className="mt-6 text-center text-sm text-muted">
          {mode === "login" ? t("noAccount") : t("hasAccount")}{" "}
          <Link href={mode === "login" ? "/inscription" : "/connexion"} className="font-semibold text-accent">
            {mode === "login" ? t("signupTitle") : t("loginTitle")}
          </Link>
        </p>
        {mode === "login" && <p className="mt-3 text-center text-xs text-muted">{t("terms")}</p>}
      </div>
    </div>
  );
}
