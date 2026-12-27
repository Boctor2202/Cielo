import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, Animated, Easing, Keyboard, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Storage from "expo-sqlite/kv-store";
import { router, useIsFocused } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { coachAfter, coachChapterName, coachDone, coachEnd, coachNews, coachNewsFor, coachOn, coachStepAt, coachSteps, coachText, coachUi, isDemoAccount, newsText, nextCoachChapter, type CoachChapter } from "@cielo/core";
import { useApp } from "./state";
import { markStart, useStartSteps } from "./startSteps";
import { useTheme } from "./theme";
import { Button, ScreenScroll, Txt, tap } from "./components/ui";

/*
 * Tutorial mode. The script is in @cielo/core (coach.ts); here:
 *  - <Coach id> marks an element the tutorial can light up;
 *  - <CoachLayer /> goes last in each screen that takes part (the tabs, and each page opened over them: iOS draws
 *    those above everything else, so one layer at the root would stay hidden behind them).
 * The veil lets every touch through: the pilot presses the real button, and is never locked in.
 */

/* ---------------------------------------------------------------- state */

interface CoachState {
  /** the pilot's choice; null: never chosen */
  choice: boolean | null;
  chapter: CoachChapter | null;
  index: number;
  skipped: CoachChapter[];
  /** the chapter just finished: its closing message is on the screen */
  ended: boolean;
  /** the new feature being shown (coachNews); null: none */
  news: string | null;
  /** its first message, before "Show me" */
  intro: boolean;
  /** this opening has shown its new feature, or had none to show */
  newsDone: boolean;
  newsOff: boolean;
}
const readChoice = (): boolean | null => {
  try {
    const v = Storage.getItemSync("gd-coach");
    return v === "1" ? true : v === "0" ? false : null;
  } catch {
    return null;
  }
};
const stored = (k: string) => {
  try {
    return Storage.getItemSync(k);
  } catch {
    return null;
  }
};
const store = (k: string, v: string) => {
  try {
    Storage.setItemSync(k, v);
  } catch {
    /* for this launch only */
  }
};
let state: CoachState = { choice: readChoice(), chapter: null, index: 0, skipped: [], ended: false, news: null, intro: false, newsDone: false, newsOff: stored("gd-news-off") === "1" };
const subs = new Set<() => void>();
const set = (p: Partial<CoachState>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};
const useCoachState = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => state);
const keep = (choice: boolean) => {
  try {
    Storage.setItemSync("gd-coach", choice ? "1" : "0");
  } catch {
    /* for this launch only */
  }
  set({ choice });
};

/** Turns the mode off, at once and for good (until the pilot turns it on again). */
export function stopCoach() {
  keep(false);
  set({ chapter: null, index: 0, skipped: [], ended: false });
}

const seenNews = () => (stored("gd-news") ?? "").split(",").filter(Boolean);
/** The new feature was seen (or closed): never shown again on this phone. */
function endNews() {
  if (!state.news) return;
  store("gd-news", [...new Set([...seenNews(), state.news])].join(","));
  set({ news: null, intro: false, index: 0 });
}
/** Whether new features are shown when the app opens. */
export function setNewsOff(off: boolean) {
  store("gd-news-off", off ? "1" : "0");
  endNews();
  set({ newsOff: off, newsDone: true });
}
export const useNewsOff = () => useCoachState().newsOff;

/** Whether the mode is on, and the switch. */
export function useCoach() {
  const s = useCoachState();
  const steps = useStartSteps();
  const { pilot, flights, balances, access } = useApp();
  const manualFlight = flights.some((f) => f.source === "manual");
  const allowed = access.canWrite && !isDemoAccount(pilot.email);
  const on = allowed && coachOn(s.choice, { steps, flights: flights.length + balances.length });
  return {
    on,
    allowed,
    steps,
    manualFlight,
    /** opens the Overview on the first step left; everything done: the tour of the app again */
    start: (chapter?: CoachChapter) => {
      endNews();
      keep(true);
      markStart("gd-start-hidden", false);
      set({ chapter: chapter ?? nextCoachChapter({ steps, manualFlight, skipped: [] }) ?? "tour", index: 0, skipped: [], ended: false });
      home();
    },
  };
}

const home = () => {
  if (router.canDismiss()) router.dismissAll();
  router.navigate("/");
};

/* -------------------------------------------------------------- targets */

type ViewRef = React.ComponentRef<typeof View>;
interface Target {
  view: ViewRef;
  focused: () => boolean;
  scroll: ((dy: number) => void) | null;
}
const targets = new Map<string, Set<Target>>();
const pressed = (id: string) => pressListeners.forEach((f) => f(id));
const pressListeners = new Set<(id: string) => void>();

/** An element the tutorial can light up. `bar`: it belongs to the tab bar, seen from every tab. */
export function Coach({ id, bar, style, children }: { id: string; bar?: boolean; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const ref = useRef<ViewRef>(null);
  const isFocused = useIsFocused();
  const focus = useRef(true);
  focus.current = !!bar || isFocused;
  const scroll = useContext(ScreenScroll);
  useEffect(() => {
    if (!ref.current) return;
    const me: Target = { view: ref.current, focused: () => focus.current, scroll };
    const all = targets.get(id) ?? new Set<Target>();
    targets.set(id, all.add(me));
    return () => void all.delete(me);
  }, [id, scroll]);
  return (
    <View ref={ref} collapsable={false} style={style} onTouchEnd={() => pressed(id)}>
      {children}
    </View>
  );
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
const measure = (v: ViewRef) => new Promise<Box | null>((r) => v.measureInWindow((x, y, w, h) => r(w > 0 && h > 0 ? { x, y, w, h } : null)));
const live = (id: string) => [...(targets.get(id) ?? [])].filter((t) => t.focused());

/* ---------------------------------------------------------------- layer */

export function CoachLayer() {
  const { on, allowed } = useCoach();
  const { pilot, access } = useApp();
  const { choice, news, newsDone, newsOff } = useCoachState();
  const focused = useIsFocused();
  // a new feature first, once per opening; the tutorial goes on after it
  const pending = useMemo(
    () => (allowed && !newsDone && !newsOff ? coachNewsFor({ platform: "app", seen: seenNews(), accountSince: pilot.trialStartedAt ?? pilot.createdAt, now: Date.now(), max: access.has("ftl"), write: access.canWrite }) : null),
    [access, allowed, newsDone, newsOff, pilot.trialStartedAt, pilot.createdAt],
  );
  useEffect(() => {
    if (!pending || !focused) return;
    const id = setTimeout(() => set({ news: pending.id, intro: true, newsDone: true, chapter: null, index: 0, ended: false }), 1200);
    return () => clearTimeout(id);
  }, [pending, focused]);
  const [ready, setReady] = useState(false);
  // starting by itself on an empty logbook: a moment first, for the account's data to arrive on a new phone
  useEffect(() => {
    if (!on) return setReady(false);
    const id = setTimeout(() => setReady(true), choice === null ? 3000 : 0);
    return () => clearTimeout(id);
  }, [on, choice]);
  return focused && (news || (on && ready && !pending)) ? <Layer /> : null;
}

const PAD = 6;

function Layer() {
  const { locale } = useApp();
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const s = useCoachState();
  const { steps, manualFlight } = useCoach();
  const root = useRef<ViewRef>(null);
  const [host, setHost] = useState<Box | null>(null);
  const [spot, setSpot] = useState<{ step: number; box: Box } | null>(null);
  const [bubbleH, setBubbleH] = useState(150);
  const [keyboard, setKeyboard] = useState<number | null>(null);
  const chapter = s.chapter;
  const news = coachNews(s.news);
  const script = useMemo(() => (news ? news.steps : chapter ? coachSteps(chapter, "app") : []), [chapter, news]);

  // which chapter: the first one left; the closing message once it is done
  useEffect(() => {
    if (s.news) return;
    const progress = { steps, manualFlight, skipped: s.skipped };
    if (!chapter) {
      const first = nextCoachChapter(progress);
      if (first) set({ chapter: first, index: 0, ended: false });
      else stopCoach();
    } else if (!s.ended && chapter !== "tour" && coachDone(chapter, progress))
      // done without the tutorial (or found done once the data was read): straight to the next one, no message
      set(s.index === 0 ? { chapter: coachAfter(chapter, progress) } : { ended: true });
  }, [chapter, steps, manualFlight, s.skipped, s.ended, s.index, s.news]);

  // where the lit element is, followed while the page scrolls
  const scrolled = useRef("");
  const before = useRef(0);
  const reveal = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!(chapter || news) || s.ended || s.intro) return setSpot(null);
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = async () => {
      const h = root.current ? await measure(root.current) : null;
      const at = coachStepAt(script, s.index, (id) => live(id).length > 0);
      let found: Box | null = null;
      if (h && at !== null) {
        for (const t of live(script[at]!.target)) {
          const b = await measure(t.view);
          if (!b) continue;
          found = { x: b.x - h.x, y: b.y - h.y, w: b.w, h: b.h };
          // brought into view once per step, then left alone: the pilot scrolls as they like
          const key = `${news?.id ?? chapter}.${at}`;
          const want = Math.min(h.h * 0.42, Math.max(insets.top + 230, h.h - found.h - 260));
          const { y } = found;
          reveal.current = t.scroll ? () => t.scroll!(y - want) : null;
          // only once the page has stopped moving
          if (scrolled.current !== key && Math.abs(before.current - y) < 1) {
            scrolled.current = key;
            if (t.scroll && !script[at]!.review && (found.y < insets.top + 200 || found.y + found.h > h.h * 0.62)) t.scroll(y - want);
          }
          before.current = y;
          break;
        }
      }
      if (stop) return;
      setHost((o) => (h && (!o || o.w !== h.w || o.h !== h.h) ? h : o));
      setSpot((o) => {
        if (!found || at === null) return null;
        const same = o && o.step === at && Math.abs(o.box.x - found.x) < 1 && Math.abs(o.box.y - found.y) < 1 && Math.abs(o.box.w - found.w) < 1 && Math.abs(o.box.h - found.h) < 1;
        return same ? o : { step: at, box: found };
      });
      timer = setTimeout(() => void look(), 120);
    };
    // the page settles first (a sheet sliding in, a keyboard going away)
    timer = setTimeout(() => void look(), 250);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [chapter, news, script, s.index, s.ended, s.intro, insets.top]);

  useEffect(() => {
    const a = Keyboard.addListener("keyboardDidShow", (e) => setKeyboard(e.endCoordinates.screenY));
    const b = Keyboard.addListener("keyboardDidHide", () => setKeyboard(null));
    return () => (a.remove(), b.remove());
  }, []);

  const step = spot ? script[spot.step] : undefined;
  const last = !!spot && spot.step === script.length - 1;
  const go = () => {
    if (!spot) return;
    if (news) return last ? endNews() : set({ index: spot.step + 1 });
    if (state.choice === null) keep(true);
    if (last && chapter === "tour") {
      markStart("gd-start-tour");
      set({ ended: true });
    } else if (!last) set({ index: spot.step + 1 });
  };
  const goRef = useRef(go);
  goRef.current = go;
  // the pilot pressed the lit button: the step after it
  useEffect(() => {
    if (step?.on !== "tap") return;
    const f = (id: string) => id === step.target && goRef.current();
    pressListeners.add(f);
    return () => void pressListeners.delete(f);
  }, [step]);

  const text = news && s.intro ? newsText(news, "text", locale) : !(chapter || news) ? "" : s.ended && chapter ? coachEnd(chapter, locale) : step ? coachText(step.text ?? step.target, locale) : "";
  useEffect(() => {
    if (text) AccessibilityInfo.announceForAccessibility(text);
  }, [text]);

  /** the next chapter, from the Overview */
  const leave = (skip: boolean) => {
    tap();
    const skipped = skip && chapter ? [...s.skipped, chapter] : s.skipped;
    const following = chapter && coachAfter(chapter, { steps, manualFlight, skipped });
    if (!following || chapter === "tour") {
      stopCoach();
      return;
    }
    keep(true);
    set({ chapter: following, index: 0, skipped, ended: false });
    home();
  };

  const H = host?.h ?? 0;
  const floor = Math.min(H, keyboard !== null && host ? keyboard - host.y : H);
  // scrolled out of sight: no veil, the message stays at the bottom with a link back to the element
  const away = !!spot && (spot.box.y > floor - 24 || spot.box.y + spot.box.h < insets.top + 24);
  const b = spot && !s.ended && !away ? { x: spot.box.x - PAD, y: spot.box.y - PAD, w: spot.box.w + 2 * PAD, h: spot.box.h + 2 * PAD } : null;
  // above the element when there is room (the lists of a field open under it), else below, else at the bottom
  const roof = insets.top + 8;
  const bubbleTop = !b
    ? Math.max(roof, floor - bubbleH - insets.bottom - 90)
    : b.y - bubbleH - 12 >= roof
      ? Math.min(b.y - bubbleH - 12, floor - bubbleH - 12)
      : b.y + b.h + 12 + bubbleH <= floor
        ? b.y + b.h + 12
        : Math.max(roof, floor - bubbleH - insets.bottom - 12);

  return (
    <View ref={root} collapsable={false} onLayout={() => root.current && void measure(root.current).then((h) => h && setHost(h))} pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 60 }]}>
      {(chapter || news) && (spot || s.ended || s.intro) && host ? (
        <>
          {b ? <Spot box={b} width={host.w} height={H} dim={step?.on === "tap" ? 0.55 : 0.25} color={c.accent} /> : null}
          <View
            onLayout={(e) => setBubbleH(e.nativeEvent.layout.height)}
            style={{
              position: "absolute", top: bubbleTop, left: 14, right: 14, maxWidth: 460, alignSelf: "center", marginHorizontal: "auto",
              borderRadius: 18, borderWidth: 1.5, borderColor: c.accent, backgroundColor: c.surface, padding: 14, gap: 8,
              shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 12,
            }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
              <Txt variant="small" color={c.accent} style={{ fontWeight: "700", flex: 1 }} numberOfLines={1}>{news ? `✨ ${coachUi("news", locale)}` : `${coachUi("title", locale)} · ${coachChapterName(chapter!, locale)}`}</Txt>
              {spot && !s.ended && script.length > 1 ? <Txt variant="small" mono>{`${spot.step + 1}/${script.length}`}</Txt> : null}
            </View>
            {news && s.intro ? <Txt style={{ fontWeight: "800", fontSize: 19 }}>{newsText(news, "name", locale)}</Txt> : null}
            <Txt style={{ fontWeight: "600" }}>{text}</Txt>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
              {news ? <Link label={coachUi("newsClose", locale)} onPress={() => (tap(), endNews())} color={c.muted} /> : null}
              {news && s.intro ? <Link label={coachUi("stop", locale)} onPress={() => (tap(), setNewsOff(true))} color={c.muted} /> : null}
              {news || (s.ended && chapter === "tour") ? null : <Link label={coachUi("stop", locale)} onPress={() => (tap(), stopCoach())} color={c.muted} />}
              {news || s.ended || chapter === "tour" ? null : <Link label={coachUi("skip", locale)} onPress={() => leave(true)} color={c.muted} />}
              <View style={{ flex: 1 }} />
              {away && !s.ended && reveal.current ? <Link label={coachUi("show", locale)} onPress={() => (tap(), reveal.current?.())} color={c.accent} /> : null}
              {news && s.intro ? (
                <Button small title={coachUi("newsShow", locale)} onPress={() => (tap(), set({ intro: false, index: 0 }), router.canDismiss() && router.dismissAll(), router.navigate(news.open.app as never))} />
              ) : s.ended ? (
                <Button small title={coachUi(chapter === "tour" ? "finish" : "goOn", locale)} onPress={() => leave(false)} />
              ) : step?.on === "next" ? (
                <Button small title={coachUi(news && last ? "finish" : "next", locale)} onPress={() => (Keyboard.dismiss(), go())} />
              ) : null}
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

function Link({ label, onPress, color }: { label: string; onPress: () => void; color: string }) {
  return (
    <Pressable accessibilityRole="button" hitSlop={10} onPress={onPress}>
      <Txt variant="small" color={color} style={{ fontWeight: "600", textDecorationLine: "underline" }}>{label}</Txt>
    </Pressable>
  );
}

/** The veil around the element (touches go through) and the ring that breathes on it. */
function Spot({ box: b, width, height, dim, color }: { box: Box; width: number; height: number; dim: number; color: string }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    let gone = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || gone) return;
      const to = (toValue: number) => Animated.timing(v, { toValue, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
      loop = Animated.loop(Animated.sequence([to(1), to(0)]));
      loop.start();
    });
    return () => {
      gone = true;
      loop?.stop();
    };
  }, [v]);
  const veil = { position: "absolute" as const, backgroundColor: `rgba(2,6,14,${dim})` };
  const top = Math.max(0, b.y);
  const bottom = Math.max(top, Math.min(height, b.y + b.h));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[veil, { left: 0, right: 0, top: 0, height: top }]} />
      <View style={[veil, { left: 0, right: 0, top: bottom, bottom: 0 }]} />
      <View style={[veil, { left: 0, top, width: Math.max(0, b.x), height: bottom - top }]} />
      <View style={[veil, { left: b.x + b.w, top, width: Math.max(0, width - b.x - b.w), height: bottom - top }]} />
      <Animated.View
        style={{
          position: "absolute", left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: Math.abs(b.w - b.h) < 8 ? b.w / 2 : 14, borderWidth: 3, borderColor: color,
          shadowColor: color, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 },
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.45] }),
        }}
      />
    </View>
  );
}
