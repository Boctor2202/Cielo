import React, { useEffect, useRef, useState } from "react";
import { Linking, Platform, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import * as AppleAuthentication from "expo-apple-authentication";
import { Button, Card, Field, Row, Screen, Txt, tap } from "../src/components/ui";
import { GoogleButton } from "../src/components/GoogleButton";
import { GEAR_DONE_MS, GearButton, useGear } from "../src/components/GearButton";
import { ThreeGreensO } from "../src/components/Logo";
import { enabledProviders, isAppleSignInAvailable, isCloudEnabled, signInWithApple, signInWithGoogle, supabase } from "../src/auth";
import { useApp } from "../src/state";
import { useTheme } from "../src/theme";
import type { I18nKey } from "../src/i18n";
import { API_URL } from "../src/api";

type Step = "form" | "verify" | "forgot" | "reset";

/** Sign in with e-mail and password, create an account confirmed by a 6-digit code, or reset the password by code. */
export default function AuthScreen() {
  const { t, session, locale } = useApp();
  const c = useTheme();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<"login" | "signup">(params.mode === "signup" ? "signup" : "login");
  const [step, setStep] = useState<Step>("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  /** sign-up only: the terms of use and the privacy policy accepted */
  const [agreed, setAgreed] = useState(false);
  const gear = useGear();
  /** the e-mail button is running: its lights tell the outcome */
  const emailGear = useRef(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [apple, setApple] = useState(false);
  const [google, setGoogle] = useState(false);

  useEffect(() => {
    void enabledProviders().then(async (p) => {
      setApple(p.apple && (await isAppleSignInAvailable()));
      setGoogle(p.google);
    });
  }, []);
  useEffect(() => {
    if (session) {
      // signed in with the e-mail button: its three greens first
      if (!emailGear.current) tap("success");
      const back = () => router.canGoBack() && router.back();
      if (emailGear.current) setTimeout(back, GEAR_DONE_MS);
      else back();
    }
  }, [session]);

  /** The auth provider's errors in our words: its messages and name never reach the screen. */
  const fail = (e: { message?: string; code?: string } | null) => {
    const m = `${e?.code ?? ""} ${e?.message ?? ""}`.toLowerCase();
    const key = /invalid login|invalid_credentials/.test(m)
      ? "errCredentials"
      : /not confirmed/.test(m)
        ? "errNotConfirmed"
        : /already registered|already exists/.test(m)
          ? "errExists"
          : /expired|invalid.*(otp|token)/.test(m)
            ? "errCode"
            : /rate|too many|security purposes/.test(m)
              ? "errRate"
              : /weak_password|pwned|known to be weak|easy to guess/.test(m)
                ? "errPwned"
              : /password/.test(m)
                ? "errPassword"
                : "errGeneric";
    setError(t(`auth.${key}` as I18nKey));
    if (emailGear.current) {
      emailGear.current = false;
      gear.fail(t(`auth.${key}` as I18nKey));
    }
  };
  const go = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      await fn();
    } catch (e) {
      fail(e as Error);
    } finally {
      setBusy(false);
    }
  };
  const sb = () => {
    if (!supabase) throw new Error("unavailable");
    return supabase;
  };

  const signIn = () =>
    go(async () => {
      emailGear.current = true;
      gear.busy();
      const { error: e } = await sb().auth.signInWithPassword({ email: email.trim(), password });
      if (!e) void sb().auth.updateUser({ data: { locale } }).catch(() => null);
      if (!e) return void gear.done();
      if (/not confirmed/i.test(e.message)) {
        emailGear.current = false;
        gear.reset();
        await sb().auth.resend({ type: "signup", email: email.trim() });
        setStep("verify");
        setInfo(t("auth.codeSent", { email }));
        return;
      }
      fail(e);
    });
  const signUp = () =>
    go(async () => {
      if (password.length < 8) return (setError(t("auth.errPassword")), gear.fail(t("auth.errPassword")));
      emailGear.current = true;
      gear.busy();
      const { data, error: e } = await sb().auth.signUp({ email: email.trim(), password, options: { data: { locale } } });
      if (e) return fail(e);
      if (data.session) return void gear.done();
      emailGear.current = false;
      gear.reset();
      if (!data.session) {
        setStep("verify");
        setInfo(t("auth.codeSent", { email }));
      }
    });
  const verify = () =>
    go(async () => {
      const { error: e } = await sb().auth.verifyOtp({ email: email.trim(), token: code, type: "signup" });
      if (e) fail(e);
    });
  const sendReset = () =>
    go(async () => {
      const { error: e } = await sb().auth.resetPasswordForEmail(email.trim());
      if (e) return fail(e);
      setStep("reset");
      setInfo(t("auth.codeSent", { email }));
    });
  const reset = () =>
    go(async () => {
      if (password.length < 8) return setError(t("auth.errPassword"));
      const v = await sb().auth.verifyOtp({ email: email.trim(), token: code, type: "recovery" });
      if (v.error) return fail(v.error);
      const u = await sb().auth.updateUser({ password });
      if (u.error) fail(u.error);
    });
  const back = () => (setStep("form"), setError(""), setInfo(""), setCode(""));

  if (!isCloudEnabled)
    return (
      <Screen backdrop>
        <Txt variant="muted">{t("auth.unavailable")}</Txt>
      </Screen>
    );

  const emailField = (
    <Field label={t("auth.email")} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
  );
  const codeField = (
    <Field
      label={t("auth.code")}
      value={code}
      onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
      keyboardType="number-pad"
      textContentType="oneTimeCode"
      autoComplete="one-time-code"
      monoValue
      style={{ alignSelf: "stretch" }}
    />
  );
  const feedback = (
    <>
      {info ? <Txt color={c.success}>{info}</Txt> : null}
      {error && !(step === "form" && gear.phase === "error") ? <Txt color={c.warning}>{error}</Txt> : null}
    </>
  );
  const validEmail = /^\S+@\S+\.\S+$/.test(email.trim());

  const legalUrl = (k: "terms" | "privacy") => `${API_URL}/${locale === "fr" ? (k === "terms" ? "fr/legal/cgu" : "fr/legal/confidentialite") : k === "terms" ? "en/legal/terms" : "en/legal/privacy"}`;
  /** in sign-up mode an account is only created once the terms and the privacy policy are accepted */
  const needAgree = () => {
    if (mode !== "signup" || agreed) return false;
    setError(t("auth.mustAgree"));
    return true;
  };
  const legalLinks = (
    <Txt variant="small" color={c.muted}>
      {t(mode === "signup" ? "auth.agreePrefix" : "auth.continuePrefix")}
      <Text style={{ color: c.accent, fontWeight: "600" }} onPress={() => void Linking.openURL(legalUrl("terms"))}>{t("auth.terms")}</Text>
      {t("auth.agreeAnd")}
      <Text style={{ color: c.accent, fontWeight: "600" }} onPress={() => void Linking.openURL(legalUrl("privacy"))}>{t("auth.privacy")}</Text>
      .
    </Txt>
  );
  const consent =
    mode === "signup" ? (
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
        hitSlop={6}
        onPress={() => (setAgreed(!agreed), setError(""))}
        style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}
      >
        <Ionicons name={agreed ? "checkbox" : "square-outline"} size={22} color={agreed ? c.success : c.muted} />
        <View style={{ flex: 1 }}>{legalLinks}</View>
      </Pressable>
    ) : (
      legalLinks
    );

  return (
    <Screen backdrop>
      {step === "form" ? (
        <View style={{ gap: 14 }}>
          <View style={{ gap: 6, marginBottom: 4 }}>
            <View style={{ width: 60, height: 60, borderRadius: 16, backgroundColor: "#0F1B2D", alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
              <ThreeGreensO size={40} color="#0F1B2D" />
            </View>
            <Txt variant="title">{t(mode === "login" ? "auth.tabLogin" : "auth.tabSignup")}</Txt>
            <Txt variant="muted">{t(mode === "login" ? "auth.lead" : "auth.leadSignup")}</Txt>
          </View>
          {mode === "signup" ? consent : null}
          {apple && Platform.OS === "ios" ? (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={mode === "login" ? AppleAuthentication.AppleAuthenticationButtonType.CONTINUE : AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP}
              buttonStyle={c.scheme === "dark" ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={14}
              style={{ height: 50 }}
              onPress={() => (needAgree() ? undefined : void go(async () => void (await signInWithApple())))}
            />
          ) : null}
          {google ? <GoogleButton title={t("auth.google")} onPress={() => (needAgree() ? undefined : void go(async () => void (await signInWithGoogle())))} /> : null}
          {(apple && Platform.OS === "ios") || google ? (
            <Row style={{ alignItems: "center", gap: 12, marginVertical: 4 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: c.border }} />
              <Txt variant="small" color={c.muted}>{t("auth.orEmail")}</Txt>
              <View style={{ flex: 1, height: 1, backgroundColor: c.border }} />
            </Row>
          ) : null}
          {emailField}
          <Field
            label={t("auth.password")}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType={mode === "login" ? "password" : "newPassword"}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            hint={mode === "signup" ? t("auth.passwordRule") : undefined}
          />
          <GearButton
            phase={gear.phase}
            message={gear.message}
            label={mode === "login" ? t("auth.signIn") : t("auth.register")}
            doneLabel={t("gear.signedIn")}
            disabled={!validEmail || !password || busy || (mode === "signup" && !agreed)}
            onPress={() => void (mode === "login" ? signIn() : signUp())}
          />
          {feedback}
          {mode === "login" ? consent : null}
          <Row style={{ justifyContent: mode === "login" ? "space-between" : "center", flexWrap: "wrap" }}>
            {mode === "login" ? (
              <Pressable hitSlop={8} onPress={() => (setStep("forgot"), setError(""), setInfo(""))}>
                <Txt style={{ fontWeight: "600" }} color={c.accent}>{t("auth.forgot")}</Txt>
              </Pressable>
            ) : null}
            <Pressable hitSlop={8} onPress={() => (setMode(mode === "login" ? "signup" : "login"), setAgreed(false), setError(""), setInfo(""))}>
              <Txt style={{ fontWeight: "600" }} color={c.accent}>{t(mode === "login" ? "auth.toSignup" : "auth.toLogin")}</Txt>
            </Pressable>
          </Row>
        </View>
      ) : (
        <Card>
          {step === "verify" ? <Txt variant="muted">{t("auth.verifyIntro")}</Txt> : null}
          {step === "forgot" ? <Txt variant="muted">{t("auth.forgotIntro")}</Txt> : null}
          {step === "forgot" ? emailField : codeField}
          {step === "reset" ? (
            <Field label={t("auth.newPassword")} value={password} onChangeText={setPassword} secureTextEntry textContentType="newPassword" hint={t("auth.passwordRule")} />
          ) : null}
          <Button
            title={step === "verify" ? t("auth.verify") : step === "forgot" ? t("auth.sendCode") : t("auth.savePassword")}
            loading={busy}
            disabled={step === "forgot" ? !validEmail : code.length < 6}
            onPress={() => void (step === "verify" ? verify() : step === "forgot" ? sendReset() : reset())}
          />
          {feedback}
          <Button kind="ghost" small title={t("auth.back")} onPress={back} />
          {step !== "forgot" ? (
            <Button
              kind="ghost"
              small
              title={t("auth.resend")}
              onPress={() =>
                void go(async () => {
                  const { error: e } = step === "verify" ? await sb().auth.resend({ type: "signup", email: email.trim() }) : await sb().auth.resetPasswordForEmail(email.trim());
                  if (e) return fail(e);
                  setInfo(t("auth.codeSent", { email }));
                })
              }
            />
          ) : null}
        </Card>
      )}
    </Screen>
  );
}
