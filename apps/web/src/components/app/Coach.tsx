"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { coachAfter, coachChapterName, coachDone, coachEnd, coachNews, coachStepAt, coachSteps, coachText, coachUi, newsText, nextCoachChapter } from "@cielo/core";
import { useRouter } from "@/i18n/navigation";
import { coachState, endNews, keepCoach, setCoach, setNewsOff, setStartFlag, stopCoach, useCoach, useCoachState, usePendingNews } from "@/lib/coach";
import { Card, Overlay, Toggle } from "./ui";

/**
 * Tutorial mode: lights up the element marked `data-coach="…"` and says what to do (the script is in @cielo/core,
 * shared with the iPhone app). The veil lets every click through: the pilot uses the real page, never locked in.
 */
export function CoachLayer() {
  const { on } = useCoach();
  const { choice, news } = useCoachState();
  // a new feature first, once per opening; the tutorial goes on after it
  const pending = usePendingNews();
  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => setCoach({ news: pending.id, intro: true, newsDone: true, chapter: null, index: 0, ended: false }), 1200);
    return () => clearTimeout(id);
  }, [pending]);
  const [ready, setReady] = useState(false);
  // starting by itself on an empty logbook: a moment first, for the account's data to arrive on a new browser
  useEffect(() => {
    if (!on) return setReady(false);
    const id = setTimeout(() => setReady(true), choice === null ? 3000 : 0);
    return () => clearTimeout(id);
  }, [on, choice]);
  return news || (on && ready && !pending) ? <Layer /> : null;
}

const PAD = 6;
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const find = (id: string): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>(`[data-coach="${id}"]`)].find((e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
  }) ?? null;

function Layer() {
  const locale = useLocale();
  const router = useRouter();
  const s = useCoachState();
  const { steps, manualFlight } = useCoach();
  const [spot, setSpot] = useState<{ step: number; box: Box } | null>(null);
  const [bubbleH, setBubbleH] = useState(140);
  // its height follows its text, so that it never covers the lit element
  const bubble = useCallback((e: HTMLDivElement | null) => {
    if (!e) return;
    const ro = new ResizeObserver(() => setBubbleH(e.offsetHeight));
    ro.observe(e);
    return () => ro.disconnect();
  }, []);
  const chapter = s.chapter;
  const news = coachNews(s.news);
  const script = useMemo(() => (news ? news.steps : chapter ? coachSteps(chapter, "web") : []), [chapter, news]);

  // which chapter: the first one left; the closing message once it is done
  useEffect(() => {
    if (!steps || s.news) return;
    const progress = { steps, manualFlight, skipped: s.skipped };
    if (!chapter) {
      const first = nextCoachChapter(progress);
      if (first) setCoach({ chapter: first, index: 0, ended: false });
      else stopCoach();
    } else if (!s.ended && chapter !== "tour" && coachDone(chapter, progress))
      // done without the tutorial: straight to the next one, no message
      setCoach(s.index === 0 ? { chapter: coachAfter(chapter, progress) } : { ended: true });
  }, [chapter, steps, manualFlight, s.skipped, s.ended, s.index, s.news]);

  // where the lit element is, followed while the page scrolls
  const scrolled = useRef("");
  useEffect(() => {
    if (!(chapter || news) || s.ended || s.intro) return setSpot(null);
    const look = () => {
      const at = coachStepAt(script, s.index, (id) => !!find(id));
      const e = at === null ? null : find(script[at]!.target);
      if (!e || at === null) return setSpot(null);
      const key = `${news?.id ?? chapter}.${at}`;
      if (scrolled.current !== key) {
        scrolled.current = key;
        const r = e.getBoundingClientRect();
        if (!script[at]!.review && (r.top < 170 || r.bottom > window.innerHeight - 90)) e.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      const r = e.getBoundingClientRect();
      setSpot((o) => (o && o.step === at && o.box.x === r.x && o.box.y === r.y && o.box.w === r.width && o.box.h === r.height ? o : { step: at, box: { x: r.x, y: r.y, w: r.width, h: r.height } }));
    };
    look();
    const id = setInterval(look, 80);
    return () => clearInterval(id);
  }, [chapter, news, script, s.index, s.ended, s.intro]);

  const step = spot ? script[spot.step] : undefined;
  const last = !!spot && spot.step === script.length - 1;
  const go = () => {
    if (!spot) return;
    if (news) return last ? endNews() : setCoach({ index: spot.step + 1 });
    if (coachState().choice === null) keepCoach(true);
    if (last && chapter === "tour") {
      setStartFlag("gd-start-tour");
      setCoach({ ended: true });
    } else if (!last) setCoach({ index: spot.step + 1 });
  };
  const goRef = useRef(go);
  goRef.current = go;
  // the pilot pressed the lit button: the step after it
  useEffect(() => {
    if (step?.on !== "tap") return;
    const f = (e: MouseEvent) => (e.target as Element | null)?.closest?.(`[data-coach="${step.target}"]`) && goRef.current();
    document.addEventListener("click", f, true);
    return () => document.removeEventListener("click", f, true);
  }, [step]);

  /** the next chapter, from the Overview */
  const leave = (skip: boolean) => {
    const skipped = skip && chapter ? [...s.skipped, chapter] : s.skipped;
    const following = chapter && coachAfter(chapter, { steps: steps ?? [], manualFlight, skipped });
    if (!following || chapter === "tour") return stopCoach();
    keepCoach(true);
    setCoach({ chapter: following, index: 0, skipped, ended: false });
    window.dispatchEvent(new Event("close-roger"));
    router.push("/app");
  };

  if (!(chapter || news) || (!spot && !s.ended && !s.intro)) return null;

  const W = window.innerWidth;
  const H = window.innerHeight;
  const away = !!spot && (spot.box.y > H - 24 || spot.box.y + spot.box.h < 24);
  const b = spot && !s.ended && !away ? { x: spot.box.x - PAD, y: spot.box.y - PAD, w: spot.box.w + 2 * PAD, h: spot.box.h + 2 * PAD } : null;
  const width = Math.min(380, W - 24);
  // above the element when there is room (the lists of a field open under it), else below, else beside or at the bottom
  const over = b ? b.y - bubbleH - 12 >= 8 : false;
  const under = b ? b.y + b.h + 12 + bubbleH <= H - 8 : false;
  const beside = b && !over && !under && b.x + b.w + 12 + width <= W - 8;
  const top = !b ? H - bubbleH - (W < 1024 ? 100 : 24) : over ? b.y - bubbleH - 12 : under ? b.y + b.h + 12 : beside ? Math.max(8, Math.min(b.y, H - bubbleH - 8)) : H - bubbleH - 12;
  const left = !b ? (W - width) / 2 : beside ? b.x + b.w + 12 : Math.max(12, Math.min(b.x + b.w / 2 - width / 2, W - width - 12));
  const text = news && s.intro ? newsText(news, "text", locale) : s.ended && chapter ? coachEnd(chapter, locale) : step ? coachText(step.text ?? step.target, locale) : "";
  const link = "text-xs font-semibold text-muted underline hover:text-text";

  return (
    <Overlay>
      {b && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[88] rounded-2xl"
          style={{ left: b.x, top: b.y, width: b.w, height: b.h, boxShadow: `0 0 0 9999px rgba(2,6,14,${step?.on === "tap" ? 0.5 : 0.22})` }}
        >
          <div className="h-full w-full rounded-2xl border-[3px] border-accent shadow-[0_0_18px_2px_var(--accent)] motion-safe:animate-pulse" />
        </div>
      )}
      <div ref={bubble} role="status" aria-live="polite" className="fixed z-[89] rounded-2xl border-[1.5px] border-accent bg-surface p-3.5 text-text shadow-2xl" style={{ left, top, width }}>
        <p className="flex justify-between gap-2 text-xs font-bold text-accent">
          <span>{news ? `✨ ${coachUi("news", locale)}` : `${coachUi("title", locale)} · ${coachChapterName(chapter!, locale)}`}</span>
          {spot && !s.ended && script.length > 1 ? <span className="num text-muted">{spot.step + 1}/{script.length}</span> : null}
        </p>
        {news && s.intro ? <p className="mt-1.5 text-lg font-extrabold leading-tight">{newsText(news, "name", locale)}</p> : null}
        <p className="mt-1.5 text-[15px] font-semibold leading-snug">{text}</p>
        <div className="mt-2.5 flex min-h-8 flex-wrap items-center gap-x-4 gap-y-2">
          {news ? <button type="button" className={link} onClick={endNews}>{coachUi("newsClose", locale)}</button> : null}
          {news && s.intro ? <button type="button" className={link} onClick={() => setNewsOff(true)}>{coachUi("stop", locale)}</button> : null}
          {news || (s.ended && chapter === "tour") ? null : <button type="button" className={link} onClick={stopCoach}>{coachUi("stop", locale)}</button>}
          {news || s.ended || chapter === "tour" ? null : <button type="button" className={link} onClick={() => leave(true)}>{coachUi("skip", locale)}</button>}
          <span className="flex-1" />
          {away && step ? <button type="button" className={`${link} !text-accent`} onClick={() => find(step.target)?.scrollIntoView({ block: "center", behavior: "smooth" })}>{coachUi("show", locale)}</button> : null}
          {news && s.intro ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => (setCoach({ intro: false, index: 0 }), router.push(news.open.web as "/app"))}>{coachUi("newsShow", locale)}</button>
          ) : s.ended ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => leave(false)}>{coachUi(chapter === "tour" ? "finish" : "goOn", locale)}</button>
          ) : step?.on === "next" ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={go}>{coachUi(news && last ? "finish" : "next", locale)}</button>
          ) : null}
        </div>
      </div>
    </Overlay>
  );
}

/** Settings › the switches of the tutorial mode and of the new features. */
export function CoachCard() {
  const locale = useLocale();
  const router = useRouter();
  const coach = useCoach();
  const { newsOff } = useCoachState();
  if (!coach.allowed) return null;
  return (
    <Card title={coachUi("setting", locale)}>
      <div data-coach="coach.setting">
      <Toggle
        checked={coach.on}
        onChange={(v) => {
          if (!v) return stopCoach();
          coach.start();
          router.push("/app");
        }}
        label={coachUi("settingHint", locale)}
      />
      </div>
      <div className="mt-3">
        <Toggle checked={!newsOff} onChange={(v) => setNewsOff(!v)} label={coachUi("newsHint", locale)} />
      </div>
    </Card>
  );
}
