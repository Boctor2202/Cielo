"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Flag, Lightbulb, Mic, MicOff, Play, Plane, RotateCcw, Send, Settings2, Square, Volume2, VolumeX, X } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { RogerFab, RogerIcon } from "./RogerFab";
import { applyProposal, DEFAULT_LOOK, flightsToDelete, lookFromProposal, type Look, askRoger, buildRogerContext, describeProposal, emptyRogerSession, INTL_TAG, pickRogerVoice, ROGER_VOICE_RATE, rogerVoices, speakable, textLocale, voiceRegion, type RogerVoice, type RogerVoiceRate, toLocale, type RogerFlightDraft, type RogerProposal, type RogerReply, type RogerSession } from "@cielo/core";
import { useAirports } from "@/lib/airports";
import { useCloud } from "@/lib/cloud";
import { useFlights, usePilot, useTable, useToday } from "@/lib/hooks";
import { deleteFlights, REFERENCE_TYPES, updatePilot } from "@/lib/repo";
import { useAccess } from "@/lib/access";
import { apiFetch, sendReport } from "@/lib/report";
import { applyLook, onLookChange, storedLook } from "@/lib/look";

type Usage = NonNullable<RogerReply["usage"]>;

/** The browser's speech recogniser (Chrome, Edge, Safari), when it has one. */
type Recognition = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
const recognitionCtor = (): (new () => Recognition) | undefined =>
  typeof window === "undefined" ? undefined : ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => Recognition) | undefined;
type Line = { who: "me" | "roger"; text: string; sources?: string[]; idea?: string; refused?: boolean; error?: boolean; draft?: RogerFlightDraft; proposal?: RogerProposal };

/**
 * Roger, the assistant, as a side panel of the web app. Shown only when the server says Roger is on for this
 * account. The conversation lives in this tab's memory only; the logbook tools run here, on the pilot's own data.
 */
export function RogerPanel() {
  const t = useTranslations("app.roger");
  const locale = toLocale(useLocale());
  const cloud = useCloud();
  const [status, setStatus] = useState<{ enabled: boolean; usage?: Usage } | null>(null);
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [session, setSession] = useState<RogerSession>(emptyRogerSession);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [ideaSent, setIdeaSent] = useState<number | null>(null);
  const [applied, setApplied] = useState<number[]>([]);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const [autoRead, setAutoRead] = useState(false);
  // whether this account has Roger, for the « Getting started » steps (they leave the Roger step out when it has not)
  useEffect(() => {
    if (!status) return;
    try {
      sessionStorage.setItem("gd-roger", status.enabled ? "1" : "0");
      window.dispatchEvent(new Event("gd-start"));
    } catch {
      /* the step stays */
    }
  }, [status]);
  // opened from elsewhere (the « Getting started » steps)
  useEffect(() => {
    const show = () => setOpen(true);
    const hide = () => setOpen(false);
    window.addEventListener("open-roger", show);
    window.addEventListener("close-roger", hide);
    return () => (window.removeEventListener("open-roger", show), window.removeEventListener("close-roger", hide));
  }, []);
  useEffect(() => {
    try {
      setAutoRead(localStorage.getItem("rogerAutoRead") === "1");
    } catch {
      /* off */
    }
  }, []);
  // Roger's voice: one of the browser's voices ("" = the best of the language) and the pace, kept in this browser
  const [voiceSet, setVoiceSet] = useState<{ voice: string; rate: RogerVoiceRate }>({ voice: "", rate: "normal" });
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceOpen, setVoiceOpen] = useState(false);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("rogerVoice") ?? "{}");
      setVoiceSet({ voice: typeof v.voice === "string" ? v.voice : "", rate: v.rate in ROGER_VOICE_RATE ? v.rate : "normal" });
    } catch {
      /* defaults */
    }
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => setBrowserVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);
  const voices: RogerVoice[] = useMemo(
    () => rogerVoices(browserVoices.map((v) => ({ id: v.voiceURI, name: v.name, language: v.lang })), locale),
    [browserVoices, locale],
  );
  const saveVoice = (patch: Partial<typeof voiceSet>) => {
    const next = { ...voiceSet, ...patch };
    setVoiceSet(next);
    try {
      localStorage.setItem("rogerVoice", JSON.stringify(next));
    } catch {
      /* not kept */
    }
  };
  /** A SpeechSynthesisUtterance with the chosen (or best) voice and pace. */
  const utterance = (text: string, voiceId?: string) => {
    const u = new SpeechSynthesisUtterance(text);
    // a voice of the language the text is in: Roger answers in the pilot's language, not always the site's
    const lang = voiceId ? locale : textLocale(text, locale);
    const inLang = lang === locale ? voices : rogerVoices(browserVoices.map((b) => ({ id: b.voiceURI, name: b.name, language: b.lang })), lang);
    const v = voiceId ? voices.find((x) => x.id === voiceId) : pickRogerVoice(inLang, voiceSet.voice);
    u.lang = v?.language ?? INTL_TAG[lang];
    const native = v && browserVoices.find((b) => b.voiceURI === v.id);
    if (native) u.voice = native;
    u.rate = ROGER_VOICE_RATE[voiceSet.rate];
    return u;
  };
  const [sampling, setSampling] = useState<string | null>(null);
  const sample = (id: string) => {
    window.speechSynthesis.cancel();
    if (sampling === id) return setSampling(null);
    const u = utterance(t("voiceSample"), id || undefined);
    u.onend = () => setSampling((s) => (s === id ? null : s));
    setSampling(id);
    window.speechSynthesis.speak(u);
  };

  // on a computer the panel can be moved by its header (kept in this browser; a double click puts it back on the right)
  const panel = useRef<HTMLElement>(null);
  const grab = useRef<{ dx: number; dy: number; w: number; h: number } | null>(null);
  const [wide, setWide] = useState(false);
  const [place, setPlaceRaw] = useState<{ x: number; y: number } | null>(null);
  const setPlace = (p: { x: number; y: number } | null) => setPlaceRaw(p && wide ? p : null);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => {
      setWide(mq.matches);
      if (!mq.matches) return setPlaceRaw(null);
      try {
        const p = JSON.parse(localStorage.getItem("rogerPanelPlace") ?? "null");
        if (p && typeof p.x === "number" && typeof p.y === "number")
          setPlaceRaw({ x: Math.max(8, Math.min(window.innerWidth - 428, p.x)), y: Math.max(8, Math.min(window.innerHeight - 200, p.y)) });
      } catch {
        /* default place */
      }
    };
    sync();
    mq.addEventListener("change", sync);
    window.addEventListener("resize", sync);
    return () => {
      mq.removeEventListener("change", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  const [reported, setReported] = useState<number[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const rec = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [micDenied, setMicDenied] = useState(false);
  const canDictate = !!recognitionCtor();

  const flights = useFlights();
  const balances = useTable("opening_balances");
  const licences = useTable("licenses");
  const custom = useTable("aircraft_types");
  const roster = useTable("roster_events");
  const router = useRouter();
  const pilot = usePilot();
  const airports = useAirports();
  const today = useToday();
  const access = useAccess();

  useEffect(() => {
    if (!cloud.session) return setStatus(null);
    apiFetch("/api/roger")
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then(setStatus)
      .catch(() => setStatus({ enabled: false }));
  }, [cloud.session]);
  // braces: recent browsers make scrollIntoView return a Promise, which React would take for a clean-up and crash on
  useEffect(() => {
    void end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [lines, busy]);

  // the look of the app (theme, accent, backgrounds), which Roger may change
  const [look, setLook] = useState<Look>({ theme: "system" });
  useEffect(() => {
    const read = () => setLook({ ...DEFAULT_LOOK, ...storedLook() });
    read();
    return onLookChange(read);
  }, []);
  const shownBackdrop = (look.theme === "light" || (look.theme === "system" && typeof window !== "undefined" && !matchMedia("(prefers-color-scheme: dark)").matches)) ? look.light : look.dark;
  const ctx = useMemo(() => {
    if (!flights || !balances || !licences || !pilot) return null;
    return buildRogerContext({
      pilot,
      flights,
      balances,
      licences,
      types: [...REFERENCE_TYPES, ...(custom ?? [])],
      today,
      locale,
      airports: airports ? (c) => airports.get(c) : undefined,
      max: access.has("ftl"),
      rosterEvents: roster ?? [],
      appearance: { platform: "web", theme: look.theme, accent: look.accent, backdrop: shownBackdrop },
      lookupFlights: async (reg, date) => {
        const r = await apiFetch(`/api/flight-lookup?reg=${encodeURIComponent(reg)}&date=${date}`);
        return r.json();
      },
    });
  }, [flights, balances, licences, custom, roster, pilot, airports, today, locale, access, look]);

  if (!status?.enabled) return null;
  const usage = status.usage;

  const errorText = (e: RogerReply["error"], u?: Usage) =>
    e === "quota"
      ? `${t("err.quota", { limit: u?.limit ?? 0 })}${(u?.limit ?? 0) < 50 ? ` ${t("err.quotaBasic", { limit: u?.limit ?? 0 })}` : ""}`
      : e === "paused" || e === "plan" || e === "conversation_full" || e === "busy"
        ? t(`err.${e}`)
        : t("err.generic");

  async function ask(q: string) {
    const question = q.trim();
    if (!question || busy || !ctx) return;
    rec.current?.stop();
    setText("");
    setLines((l) => [...l, { who: "me", text: question }]);
    setBusy(true);
    try {
      localStorage.setItem("gd-start-roger", "1");
      window.dispatchEvent(new Event("gd-start"));
    } catch {
      /* the step stays to do */
    }
    try {
      const { reply, session: next } = await askRoger(question, session, ctx, async (body) => {
        const r = await apiFetch("/api/roger", { method: "POST", body: JSON.stringify(body) });
        return (await r.json().catch(() => ({ error: "upstream" }))) as RogerReply;
      });
      setSession(next);
      if (reply.usage) setStatus((s) => (s ? { ...s, usage: reply.usage } : s));
      if (reply.answer && autoRead) setTimeout(() => speak(lines.length + 1, reply.answer!.text), 50);
      if (reply.answer) setLines((l) => [...l, { who: "roger", text: reply.answer!.text, sources: reply.answer!.sources, idea: reply.answer!.ideaForTeam, refused: reply.answer!.refused, draft: reply.answer!.flightDraft, proposal: reply.answer!.proposal }]);
      else setLines((l) => [...l, { who: "roger", text: errorText(reply.error, reply.usage), error: true }]);
    } catch {
      setLines((l) => [...l, { who: "roger", text: t("err.generic"), error: true }]);
    } finally {
      setBusy(false);
    }
  }

  const dictate = () => {
    if (listening) return rec.current?.stop();
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    const r = new Ctor();
    // the language the pilot speaks (the browser's), not necessarily the app's
    r.lang = navigator.language || INTL_TAG[locale];
    r.interimResults = true;
    r.continuous = true;
    const base = text.trim();
    r.onresult = (e) => {
      const said = Array.from(e.results).map((x) => x[0]?.transcript ?? "").join(" ").trim();
      setText([base, said].filter(Boolean).join(" "));
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setMicDenied(true);
    };
    r.onend = () => setListening(false);
    rec.current = r;
    setMicDenied(false);
    setListening(true);
    r.start();
  };

  /** Says an answer with the chosen browser voice (else the best one of the app's language) (airports by name, raw reports left out). */
  const speak = (i: number, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (speaking === i) return setSpeaking(null);
    const u = utterance(speakable(text, { locale: textLocale(text, locale), name: (c) => (airports?.get(c) ? airports.shortName(c) : undefined) }));
    u.onend = () => setSpeaking((s) => (s === i ? null : s));
    setSpeaking(i);
    window.speechSynthesis.speak(u);
  };

  const reset = () => {
    setLines([]);
    setSession(emptyRogerSession());
    setIdeaSent(null);
  };

  return (
    <>
      {!open && <RogerFab label={t("ask")} onOpen={() => setOpen(true)} />}
      {open && (
        <aside
          ref={panel}
          aria-label={t("title")}
          // "!fixed": .app-glass sets position: relative, which would put the panel back in the page flow
          className="app-glass !fixed inset-x-2 bottom-[96px] top-16 z-50 flex flex-col overflow-hidden rounded-[24px] lg:inset-x-auto lg:bottom-auto lg:right-4 lg:top-4 lg:h-[min(720px,calc(100vh-32px))] lg:w-[420px]"
          style={place ? { left: place.x, top: place.y, right: "auto" } : undefined}
        >
          <header
            className={`flex items-center gap-3 border-b border-[var(--border)] px-4 py-3 ${wide ? "cursor-grab touch-none select-none active:cursor-grabbing" : ""}`}
            onPointerDown={(e) => {
              if (!wide || (e.target as HTMLElement).closest("button")) return;
              const r = panel.current!.getBoundingClientRect();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              grab.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width, h: r.height };
            }}
            onPointerMove={(e) => {
              const g = grab.current;
              if (!g) return;
              setPlace({
                x: Math.max(8, Math.min(window.innerWidth - g.w - 8, e.clientX - g.dx)),
                y: Math.max(8, Math.min(window.innerHeight - g.h - 8, e.clientY - g.dy)),
              });
            }}
            onPointerUp={() => {
              grab.current = null;
              try {
                if (place) localStorage.setItem("rogerPanelPlace", JSON.stringify(place));
              } catch {
                /* not kept */
              }
            }}
            onDoubleClick={(e) => {
              if ((e.target as HTMLElement).closest("button")) return;
              setPlace(null);
              try {
                localStorage.removeItem("rogerPanelPlace");
              } catch {
                /* nothing kept */
              }
            }}
          >
            <span className="grid size-10 place-items-center rounded-full" style={{ background: "#0B1A2E", border: "2px solid #22C55E" }}>
              <RogerIcon size={24} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-tight">{t("title")}</p>
              <p className="truncate text-xs text-muted">{t("subtitle")}</p>
            </div>
            {typeof window !== "undefined" && "speechSynthesis" in window && (
              <button
                type="button"
                onClick={() => {
                  const next = !autoRead;
                  setAutoRead(next);
                  if (!next) window.speechSynthesis.cancel();
                  try {
                    localStorage.setItem("rogerAutoRead", next ? "1" : "0");
                  } catch {
                    /* not kept */
                  }
                }}
                className={`btn btn-ghost btn-sm !px-2 ${autoRead ? "text-accent" : ""}`}
                title={t("autoRead")}
                aria-label={t("autoRead")}
                aria-pressed={autoRead}
              >
                {autoRead ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
            )}
            {typeof window !== "undefined" && "speechSynthesis" in window && (
              <button
                type="button"
                onClick={() => setVoiceOpen((o) => !o)}
                className={`btn btn-ghost btn-sm !px-2 ${voiceOpen ? "text-accent" : ""}`}
                title={t("voiceTitle")}
                aria-label={t("voiceTitle")}
                aria-expanded={voiceOpen}
              >
                <Settings2 size={16} />
              </button>
            )}
            {lines.length > 0 && (
              <button type="button" onClick={reset} className="btn btn-ghost btn-sm !px-2" title={t("newChat")} aria-label={t("newChat")}>
                <RotateCcw size={16} />
              </button>
            )}
            <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm !px-2" aria-label={t("close")}>
              <X size={18} />
            </button>
          </header>
          {voiceOpen && (
            <div className="max-h-[55%] space-y-3 overflow-y-auto border-b border-[var(--border)] px-4 py-3 text-sm">
              <p className="font-semibold">{t("voiceTitle")}</p>
              <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                {[{ id: "", label: t("voiceAuto"), sub: t("voiceAutoHint"), tier: null as RogerVoice["tier"] | null }, ...voices.map((v) => ({ id: v.id, label: v.name, sub: voiceRegion(v.language, locale), tier: v.tier }))].map((o) => (
                  <li key={o.id || "auto"} className="flex items-center gap-2 px-2 py-1.5">
                    <button type="button" onClick={() => sample(o.id)} className="btn btn-ghost btn-sm !px-2 text-accent" aria-label={t("voiceListen")} title={t("voiceListen")}>
                      {sampling === o.id ? <Square size={14} /> : <Play size={14} />}
                    </button>
                    <button type="button" onClick={() => saveVoice({ voice: o.id })} aria-pressed={voiceSet.voice === o.id} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">
                          {o.label}
                          {o.tier && o.tier !== "standard" && (
                            <span className={`ml-1.5 rounded px-1 py-px text-[10px] font-semibold uppercase ${o.tier === "premium" ? "bg-accent text-[var(--accent-contrast)]" : "bg-[#2E5E8C] text-white"}`}>
                              {t(o.tier === "premium" ? "tierPremium" : "tierEnhanced")}
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-xs text-muted">{o.sub}</span>
                      </span>
                      {voiceSet.voice === o.id && <span className="text-accent">✓</span>}
                    </button>
                  </li>
                ))}
              </ul>
              {voices.length === 0 && <p className="text-xs text-muted">{t("voiceNone")}</p>}
              <div className="flex items-center justify-between gap-2">
                <span>{t("voiceRate")}</span>
                <div className="flex rounded-lg border border-[var(--border)] p-0.5">
                  {(["slow", "normal", "fast"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => saveVoice({ rate: r })}
                      aria-pressed={voiceSet.rate === r}
                      className={`rounded-md px-2.5 py-1 text-xs ${voiceSet.rate === r ? "bg-accent text-[var(--accent-contrast)]" : "text-muted"}`}
                    >
                      {t(r === "slow" ? "rateSlow" : r === "normal" ? "rateNormal" : "rateFast")}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted">{t("voiceMoreWeb")}</p>
            </div>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {lines.length === 0 && (
              <div className="space-y-2">
                {(["suggest1", "suggest2", "suggest3"] as const).map((k) => (
                  <button key={k} type="button" onClick={() => ask(t(k))} className="block w-full rounded-xl border border-[var(--border)] px-3 py-2 text-left text-sm hover:bg-accent/10">
                    {t(k)}
                  </button>
                ))}
                <p className="pt-2 text-xs text-muted">{t("privacy")}</p>
              </div>
            )}
            {lines.map((l, i) =>
              l.who === "me" ? (
                <p key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-3 py-2 text-sm text-[var(--accent-contrast)]">
                  {l.text}
                </p>
              ) : (
                <div key={i} className={`max-w-[92%] rounded-2xl rounded-bl-md border px-3 py-2 text-sm ${l.error ? "border-caution/50" : "border-[var(--border)]"} bg-[var(--surface)]`}>
                  <p className="whitespace-pre-wrap">{l.text}</p>
                  {!!l.sources?.length && (
                    <p className="mt-2 text-xs text-muted">
                      {t("sources")}: {l.sources.join(" · ")}
                    </p>
                  )}
                  {l.proposal && pilot && (
                    <div className="mt-2 space-y-1 rounded-xl border border-[var(--border)] p-2 text-xs">
                      {describeProposal(l.proposal, pilot, locale, { theme: look.theme, accent: look.accent, backdrop: shownBackdrop }, flights).map((row) =>
                        row.after === "" ? (
                          <p key={row.label} className="text-muted">
                            <span className="font-semibold">{row.label}</span> {row.before}
                          </p>
                        ) : (
                          <p key={row.label}>
                            <span className="font-semibold">{row.label}</span>: <span className="text-muted line-through">{row.before}</span> → <span className="text-accent">{row.after}</span>
                          </p>
                        ),
                      )}
                      {l.proposal.kind === "export" ? (
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => {
                            if (l.proposal!.kind !== "export") return;
                            setOpen(false);
                            // the export screen opens with Roger's format and part of the logbook chosen
                            router.push({ pathname: "/app/carnet/export", query: { format: l.proposal!.exportFormat, scope: l.proposal!.exportScope } });
                          }}>
                          {t("openExport")}
                        </button>
                      ) : applied.includes(i) ? (
                        <p className="font-semibold text-success">✓ {t("applied")}</p>
                      ) : (
                        <button
                          type="button"
                          className={`btn btn-sm ${l.proposal.kind === "deleteFlights" ? "btn-danger" : "btn-primary"}`}
                          onClick={() => {
                            if (l.proposal!.kind === "deleteFlights") {
                              // worked out again here, on the logbook as it is now; locked flights stay
                              const { remove } = flightsToDelete(l.proposal!.deleteFlights, flights ?? []);
                              void deleteFlights(remove.map((f) => f.id)).then(() => setApplied((a) => [...a, i]));
                              return;
                            }
                            if (l.proposal!.kind === "appearance") {
                              applyLook(lookFromProposal(l.proposal!.appearance, { ...DEFAULT_LOOK, ...storedLook() }));
                              setApplied((a) => [...a, i]);
                              return;
                            }
                            const patch = applyProposal(l.proposal!, pilot);
                            if (patch) void updatePilot(patch).then(() => setApplied((a) => [...a, i]));
                          }}
                        >
                          {l.proposal.kind === "deleteFlights" ? t("deleteApply", { count: flightsToDelete(l.proposal.deleteFlights, flights ?? []).remove.length }) : t("apply")}
                        </button>
                      )}
                    </div>
                  )}
                  {l.draft && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm mt-2"
                      onClick={() => {
                        setOpen(false);
                        router.push({ pathname: "/app/carnet/nouveau", query: { draft: JSON.stringify(l.draft) } });
                      }}
                    >
                      <Plane size={14} /> {t("openDraft")}
                    </button>
                  )}
                  {!l.error && typeof window !== "undefined" && "speechSynthesis" in window && (
                    <button type="button" onClick={() => speak(i, l.text)} className="mr-3 mt-1 inline-flex items-center gap-1 text-[11px] text-muted hover:text-accent">
                      {speaking === i ? <VolumeX size={11} /> : <Volume2 size={11} />} {speaking === i ? t("stopVoice") : t("listen")}
                    </button>
                  )}
                  {!l.error && !l.refused && (
                    reported.includes(i) ? (
                      <p className="mt-1 text-[11px] text-muted">{t("reported")}</p>
                    ) : (
                      <button
                        type="button"
                        className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted hover:text-caution"
                        onClick={() =>
                          sendReport("bug", `Roger answer reported:\n\nQ: ${lines[i - 1]?.text ?? ""}\n\nA: ${l.text}`.slice(0, 3900), { from: "roger" })
                            .then(() => setReported((r) => [...r, i]))
                            .catch(() => undefined)
                        }
                      >
                        <Flag size={11} /> {t("report")}
                      </button>
                    )
                  )}
                  {l.idea &&
                    (ideaSent === i ? (
                      <p className="mt-2 text-xs text-success">{t("ideaSent")}</p>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm mt-2"
                        onClick={() => sendReport("idea", l.idea!, { from: "roger" }).then(() => setIdeaSent(i)).catch(() => undefined)}
                      >
                        <Lightbulb size={14} /> {t("sendIdea")}
                      </button>
                    ))}
                </div>
              ),
            )}
            {busy && <p className="animate-pulse text-sm text-muted">{t("thinking")}</p>}
            <div ref={end} />
          </div>

          <form
            data-coach="roger.ask"
            className="border-t border-[var(--border)] px-3 pb-3 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(text);
            }}
          >
            <div className="flex items-end gap-2">
              <textarea
                className="input min-h-[44px] flex-1 resize-none"
                rows={1}
                maxLength={2000}
                value={text}
                placeholder={t("placeholder")}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void ask(text);
                  }
                }}
              />
              {canDictate && (
                <button
                  type="button"
                  onClick={dictate}
                  disabled={busy}
                  className={`btn !px-3 ${listening ? "btn-danger animate-pulse" : "btn-secondary"}`}
                  aria-label={listening ? t("stopDictate") : t("dictate")}
                  title={listening ? t("stopDictate") : t("dictate")}
                >
                  {listening ? <MicOff size={18} /> : <Mic size={18} />}
                </button>
              )}
              <button type="submit" className="btn btn-primary !px-3" disabled={busy || !text.trim() || !ctx} aria-label={t("send")}>
                <Send size={18} />
              </button>
            </div>
            <p className="mt-2 flex justify-between gap-2 text-[11px] text-muted">
              <span>{listening ? t("listening").split("…")[0] + "…" : micDenied ? t("micDenied") : t("disclaimer")}</span>
              {usage && <span className="shrink-0 num">{t("counter", { used: usage.used, limit: usage.limit })}</span>}
            </p>
          </form>
        </aside>
      )}
    </>
  );
}
