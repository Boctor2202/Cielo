import React, { useEffect, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import * as Speech from "expo-speech";
import Storage from "expo-sqlite/kv-store";
import { airports } from "../src/airports";
import { applyProposal, flightsToDelete, lookFromProposal, askRoger, buildRogerContext, describeProposal, speakable, textLocale, emptyRogerSession, type RogerFlightDraft, type RogerProposal, type RogerReply, type RogerSession } from "@cielo/core";
import { router, useLocalSearchParams } from "expo-router";
import { API_URL } from "../src/api";
import { Button, Txt, tap } from "../src/components/ui";
import { lookupAirport } from "../src/airports";
import { sendReport } from "../src/api";
import { useFtlSettings } from "../src/ftlSettings";
import { postRoger, useRogerStatus } from "../src/roger";
import { rogerSpeechOptions } from "../src/voice";
import { markStart } from "../src/startSteps";
import { Coach, CoachLayer } from "../src/coach";
import { applyLook, currentLook, useLook, useScheme, useThemePref } from "../src/appearance";
import { DICTATION_LANGS, initialDictationLang, saveDictationLang, useDictation, type DictationLang } from "../src/dictation";
import { todayUtc, useApp } from "../src/state";
import { font, glass, radius, space, useTheme } from "../src/theme";
import type { I18nKey } from "../src/i18n";

type Line = { who: "me" | "roger"; text: string; sources?: string[]; idea?: string; error?: boolean; refused?: boolean; draft?: RogerFlightDraft; proposal?: RogerProposal };

/**
 * Roger, the assistant: questions about the logbook, Geardown and aviation. The conversation stays in memory on
 * the phone; the logbook tools run here, with the app's own calculations. The keyboard's microphone dictates.
 */
export default function Roger() {
  const { t, session, savePilot, putMany, pilot, flights, balances, licenses, aircraftTypes, rosterEvents, access, locale } = useApp();
  const c = useTheme();
  const { settings: ftlSettings } = useFtlSettings();
  const token = session?.access_token;
  const [status, setStatus] = useRogerStatus(token);
  const [lines, setLines] = useState<Line[]>([]);
  const [conv, setConv] = useState<RogerSession>(emptyRogerSession);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [ideaSent, setIdeaSent] = useState<number | null>(null);
  const [applied, setApplied] = useState<number[]>([]);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [autoRead, setAutoRead] = useState(() => {
    try {
      return Storage.getItemSync("rogerAutoRead") === "1";
    } catch {
      return false;
    }
  });
  /** Says an answer with the voice chosen in Plus (else the best iOS voice of the app's language) (airports by name, raw reports left out). */
  const speak = (i: number, text: string) => {
    void Speech.stop();
    if (speaking === i) return setSpeaking(null);
    const idx = airports();
    setSpeaking(i);
    const said = speakable(text, { locale: textLocale(text, locale), name: (c) => (idx.get(c) ? idx.shortName(c) : undefined) });
    void rogerSpeechOptions(locale, said).then((o) =>
      Speech.speak(said, {
        ...o,
        onDone: () => setSpeaking((s) => (s === i ? null : s)),
        onStopped: () => setSpeaking((s) => (s === i ? null : s)),
      }),
    );
  };
  const [reported, setReported] = useState<number[]>([]);
  const [dictLang, setDictLang] = useState<DictationLang>(initialDictationLang);
  // opened by Siri or "Hey Roger": a question to ask at once (q), or listen hands-free for it (listen); voice: say the answer
  const params = useLocalSearchParams<{ q?: string; listen?: string; voice?: string }>();
  const handsFree = useRef(false);
  const askRef = useRef<(q: string, voice?: boolean) => void>(() => undefined);
  const dictation = useDictation(dictLang, (said, final) => {
    setText(said);
    if (final && handsFree.current) {
      handsFree.current = false;
      if (said.trim()) askRef.current(said, true);
    }
  });
  const nextDictLang = () => {
    const next = DICTATION_LANGS[(DICTATION_LANGS.indexOf(dictLang) + 1) % DICTATION_LANGS.length]!;
    setDictLang(next);
    saveDictationLang(next);
  };
  const scroll = useRef<{ scrollToEnd: (o?: { animated?: boolean }) => void } | null>(null);

  // the look of the app on this iPhone, which Roger may change
  const look = useLook();
  const themePref = useThemePref();
  const scheme = useScheme();
  const appearance = useMemo(() => ({ platform: "ios" as const, theme: themePref, accent: look.accent, backdrop: scheme === "light" ? look.light : look.backdrop }), [themePref, look, scheme]);
  const ctx = useMemo(
    () =>
      buildRogerContext({
        appearance,
        pilot,
        flights,
        balances,
        licences: licenses,
        types: aircraftTypes,
        today: todayUtc(),
        locale,
        airports: lookupAirport,
        max: access.has("ftl"),
        ftlSettings,
        rosterEvents,
        lookupFlights: async (reg, date) => {
          const r = await fetch(`${API_URL}/api/flight-lookup?reg=${encodeURIComponent(reg)}&date=${date}`, { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` } });
          return r.json();
        },
      }),
    [pilot, flights, balances, licenses, aircraftTypes, rosterEvents, locale, access, ftlSettings, session?.access_token, appearance],
  );

  const errorText = (e: RogerReply["error"], u?: RogerReply["usage"]) =>
    e === "quota"
      ? `${t("roger.err.quota", { limit: u?.limit ?? 0 })}${(u?.limit ?? 0) < 50 ? ` ${t("roger.err.quotaBasic", { limit: u?.limit ?? 0 })}` : ""}`
      : e === "paused" || e === "plan" || e === "conversation_full" || e === "busy"
        ? t(`roger.err.${e}` as I18nKey)
        : t("roger.err.generic");

  const ask = async (q: string, voice = false) => {
    const question = q.trim();
    if (!question || busy || !token) return;
    tap();
    setText("");
    setLines((l) => [...l, { who: "me", text: question }]);
    setBusy(true);
    markStart("gd-start-roger");
    try {
      const { reply, session: next } = await askRoger(question, conv, ctx, (body) => postRoger(token, body));
      setConv(next);
      if (reply.usage) setStatus({ enabled: true, usage: reply.usage });
      const a = reply.answer;
      if (a && (autoRead || voice)) speak(lines.length + 1, a.text);
      setLines((l) => [...l, a ? { who: "roger", text: a.text, sources: a.sources, idea: a.ideaForTeam, refused: a.refused, draft: a.flightDraft, proposal: a.proposal } : { who: "roger", text: errorText(reply.error, reply.usage), error: true }]);
    } catch {
      setLines((l) => [...l, { who: "roger", text: t("roger.err.generic"), error: true }]);
    } finally {
      setBusy(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    }
  };

  askRef.current = (q, voice) => void ask(q, voice);
  // once per arrival from Siri or the wake phrase
  const handled = useRef("");
  useEffect(() => {
    const key = `${params.q ?? ""}|${params.listen ?? ""}`;
    if (key === "|" || handled.current === key || !token) return;
    handled.current = key;
    if (params.q) void ask(String(params.q), params.voice === "1");
    else if (params.listen === "1") {
      handsFree.current = true;
      // a moment for the screen (and the audio session) to settle before the microphone opens
      setTimeout(() => {
        tap("medium"); // felt on the wrist / in the hand: Roger is listening
        void dictation.start("", true);
      }, 300);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.q, params.listen, token]);

  if (!token || status?.enabled === false)
    return (
      <View style={{ flex: 1, padding: space.lg, backgroundColor: c.bg }}>
        <Txt variant="muted">{t("roger.err.plan")}</Txt>
      </View>
    );

  const bubble = { borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 10, maxWidth: "88%" as const };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <ScrollView ref={scroll as never} contentContainerStyle={{ padding: space.lg, gap: 12 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
            <Txt style={{ fontWeight: "800", fontSize: 18 }} color={c.onAccent}>R</Txt>
          </View>
          <View style={{ flex: 1 }}>
            <Txt style={{ fontWeight: "700" }}>{t("roger.title")}</Txt>
            <Txt variant="small">{t("roger.subtitle")}</Txt>
          </View>
          <Pressable
            hitSlop={8}
            accessibilityRole="switch"
            accessibilityState={{ checked: autoRead }}
            accessibilityLabel={t("roger.autoRead")}
            onPress={() => {
              const next = !autoRead;
              setAutoRead(next);
              if (!next) void Speech.stop();
              try {
                Storage.setItemSync("rogerAutoRead", next ? "1" : "0");
              } catch {
                /* not kept */
              }
            }}
            style={{ marginRight: 14 }}
          >
            <Ionicons name={autoRead ? "volume-high" : "volume-mute-outline"} size={20} color={autoRead ? c.accent : c.muted} />
          </Pressable>
          {lines.length ? (
            <Pressable
              hitSlop={8}
              accessibilityLabel={t("roger.newChat")}
              onPress={() => (setLines([]), setConv(emptyRogerSession()), setIdeaSent(null))}
            >
              <Ionicons name="refresh" size={20} color={c.muted} />
            </Pressable>
          ) : null}
        </View>

        {!lines.length ? (
          <Coach id="roger.ask" style={{ gap: 8 }}>
            {(["roger.suggest1", "roger.suggest2", "roger.suggest3"] as const).map((k) => (
              <Pressable key={k} onPress={() => void ask(t(k))} style={{ borderWidth: 1, borderColor: glass(c).edge, backgroundColor: glass(c).input, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 11 }}>
                <Txt>{t(k)}</Txt>
              </Pressable>
            ))}
            <Txt variant="small">{t("roger.privacy")}</Txt>
          </Coach>
        ) : null}

        {lines.map((l, i) =>
          l.who === "me" ? (
            <View key={i} style={[bubble, { alignSelf: "flex-end", backgroundColor: c.accent, borderBottomRightRadius: 6 }]}>
              <Txt color={c.onAccent}>{l.text}</Txt>
            </View>
          ) : (
            <View key={i} style={[bubble, { alignSelf: "flex-start", backgroundColor: c.surface, borderWidth: 1, borderColor: l.error ? c.caution : glass(c).edge, borderBottomLeftRadius: 6, gap: 6 }]}>
              <Txt>{l.text}</Txt>
              {l.sources?.length ? <Txt variant="small">{`${t("roger.sources")}: ${l.sources.join(" · ")}`}</Txt> : null}
              {l.proposal ? (
                <View style={{ gap: 4, borderWidth: 1, borderColor: glass(c).edge, borderRadius: radius.md, padding: 8 }}>
                  {describeProposal(l.proposal, pilot, locale, appearance, flights).map((row) => (
                    <Txt key={row.label} variant="small">{row.after === "" ? `${row.label} ${row.before}` : `${row.label}: ${row.before} → ${row.after}`}</Txt>
                  ))}
                  {l.proposal.kind === "export" ? (
                    <Button title={t("roger.openExport")} onPress={() => {
                        if (l.proposal!.kind !== "export") return;
                        // the export page opens with Roger's format and part of the logbook chosen
                        router.push({ pathname: "/settings", params: { s: "export", format: l.proposal!.exportFormat, scope: l.proposal!.exportScope } } as never);
                      }} />
                  ) : applied.includes(i) ? (
                    <Txt variant="small" color={c.success}>{`✓ ${t("roger.applied")}`}</Txt>
                  ) : (
                    <Button
                      title={l.proposal.kind === "deleteFlights" ? t("roger.deleteApply", { n: flightsToDelete(l.proposal.deleteFlights, flights).remove.length }) : t("roger.apply")}
                      onPress={() => {
                        if (l.proposal!.kind === "deleteFlights") {
                          // worked out again here, on the logbook as it is now; locked flights stay
                          const { remove } = flightsToDelete(l.proposal!.deleteFlights, flights);
                          const at = new Date().toISOString();
                          void putMany("flights", remove.map((f) => ({ ...f, deletedAt: at }))).then(() => setApplied((x) => [...x, i]));
                          return;
                        }
                        if (l.proposal!.kind === "appearance") {
                          applyLook(lookFromProposal(l.proposal!.appearance, currentLook()));
                          setApplied((x) => [...x, i]);
                          return;
                        }
                        const patch = applyProposal(l.proposal!, pilot);
                        if (patch) void savePilot(patch).then(() => setApplied((a) => [...a, i]));
                      }}
                    />
                  )}
                </View>
              ) : null}
              {l.draft ? (
                <Button
                  title={t("roger.openDraft")}
                  onPress={() =>
                    router.push({
                      pathname: "/flight/[id]",
                      params: {
                        id: "new",
                        draft: "1",
                        liveDate: l.draft!.date,
                        liveDep: l.draft!.depIcao ?? "",
                        liveArr: l.draft!.arrIcao ?? "",
                        liveOut: l.draft!.out ?? "",
                        liveOff: l.draft!.off ?? "",
                        liveOn: l.draft!.on ?? "",
                        liveIn: l.draft!.in ?? "",
                        liveReg: l.draft!.registration ?? "",
                        liveNumber: l.draft!.flightNumber ?? "",
                        ...(l.draft!.rosterEventId ? { rosterEventId: l.draft!.rosterEventId } : {}),
                      },
                    })
                  }
                />
              ) : null}
              {!l.error ? (
                <Pressable hitSlop={6} onPress={() => speak(i, l.text)} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Ionicons name={speaking === i ? "stop-circle-outline" : "volume-high-outline"} size={13} color={c.accent} />
                  <Txt variant="small" style={{ fontSize: 11 }} color={c.accent}>{speaking === i ? t("roger.stopVoice") : t("roger.listen")}</Txt>
                </Pressable>
              ) : null}
              {!l.error && !l.refused ? (
                reported.includes(i) ? (
                  <Txt variant="small" style={{ fontSize: 11 }}>{t("roger.reported")}</Txt>
                ) : (
                  <Pressable
                    hitSlop={6}
                    onPress={() =>
                      void sendReport("bug", `Roger answer reported:\n\nQ: ${lines[i - 1]?.text ?? ""}\n\nA: ${l.text}`.slice(0, 3900), Platform.OS === "android" ? "android" : "ios", Constants.expoConfig?.version ?? "0", token)
                        .then(() => setReported((r) => [...r, i]))
                        .catch(() => undefined)
                    }
                    style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                  >
                    <Ionicons name="flag-outline" size={11} color={c.muted} />
                    <Txt variant="small" style={{ fontSize: 11 }}>{t("roger.report")}</Txt>
                  </Pressable>
                )
              ) : null}
              {l.idea ? (
                ideaSent === i ? (
                  <Txt variant="small" color={c.success}>{t("roger.ideaSent")}</Txt>
                ) : (
                  <Button
                    kind="secondary"
                    title={t("roger.sendIdea")}
                    onPress={() =>
                      void sendReport("idea", l.idea!, Platform.OS === "android" ? "android" : "ios", Constants.expoConfig?.version ?? "0", token)
                        .then(() => setIdeaSent(i))
                        .catch(() => undefined)
                    }
                  />
                )
              ) : null}
            </View>
          ),
        )}
        {busy ? <Txt variant="muted">{t("roger.thinking")}</Txt> : null}
      </ScrollView>

      <View style={{ paddingHorizontal: space.lg, paddingTop: 8, paddingBottom: 24, gap: 6, borderTopWidth: 1, borderTopColor: glass(c).edge }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t("roger.placeholder")}
            placeholderTextColor={c.muted}
            multiline
            maxLength={2000}
            style={{ flex: 1, minHeight: 44, maxHeight: 120, borderRadius: radius.md, borderWidth: 1, borderColor: glass(c).edge, backgroundColor: glass(c).input, color: c.text, paddingHorizontal: 12, paddingTop: 11, paddingBottom: 11, fontSize: 15, ...font.regular }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t("roger.dictLang")}: ${dictLang}`}
            onPress={nextDictLang}
            disabled={dictation.listening}
            hitSlop={6}
            style={{ height: 44, minWidth: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 6, borderWidth: 1, borderColor: glass(c).edge, backgroundColor: glass(c).input }}
          >
            <Txt style={{ fontWeight: "800", fontSize: 12 }}>{dictLang.slice(0, 2).toUpperCase()}</Txt>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("roger.holdToTalk")}
            disabled={busy}
            onPressIn={() => (tap(), void dictation.start(text))}
            onPressOut={() => dictation.stop()}
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: dictation.listening ? c.caution : glass(c).input, borderWidth: 1, borderColor: dictation.listening ? c.caution : glass(c).edge, transform: [{ scale: dictation.listening ? 1.12 : 1 }] }}
          >
            <Ionicons name={dictation.listening ? "mic" : "mic-outline"} size={22} color={dictation.listening ? c.onAccent : c.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("roger.send")}
            disabled={busy || !text.trim()}
            onPress={() => void ask(text)}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.accent, alignItems: "center", justifyContent: "center", opacity: busy || !text.trim() ? 0.4 : 1 }}
          >
            <Ionicons name="arrow-up" size={22} color={c.onAccent} />
          </Pressable>
        </View>
        {dictation.listening ? <Txt variant="small" color={c.caution} style={{ fontWeight: "700" }}>{t("roger.listening")}</Txt> : dictation.denied ? <Txt variant="small" color={c.caution}>{t("roger.micDenied")}</Txt> : <Txt variant="small" style={{ fontSize: 11 }}>{t("roger.holdToTalk")}</Txt>}
        <Txt variant="small" style={{ fontSize: 11 }}>{t("roger.disclaimer")}</Txt>
        {status?.usage ? <Txt variant="small" style={{ fontSize: 11 }}>{t("roger.counter", { used: status.usage.used, limit: status.usage.limit })}</Txt> : null}
      </View>
      <CoachLayer />
    </KeyboardAvoidingView>
  );
}
