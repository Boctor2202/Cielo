import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, PanResponder, useWindowDimensions } from "react-native";
import Svg, { Circle, Line, Rect, Text as SvgText } from "react-native-svg";
import { ringLetters } from "@cielo/core";
import Storage from "expo-sqlite/kv-store";
import { router, usePathname } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRogerStatus } from "../roger";
import { useApp } from "../state";
import { tap } from "./ui";

const NAVY = "#0B1A2E";
const GREEN = "#22C55E";
const WHITE = "#E2E8F0";
const SIZE = 48;
const KEY = "rogerFab";
/** how long "ASK ROGER" is written around the button when the app opens, then only the face stays */
const LABEL_MS = 5000;
/** how long after the last scroll movement the button comes back */
const BACK_MS = 700;

// a finger scrolling the page (seen by the tabs layout): the button steps aside so nothing is read through it
const movers = new Set<() => void>();
export const rogerStepAside = () => movers.forEach((f) => f());
/** room around the button for the "ASK ROGER" lettering that follows its rim (no backing, a navy halo keeps it legible) */
const PAD = 18;

function RingLabel() {
  const c = PAD + SIZE / 2;
  const r = SIZE / 2 + 6;
  const letters = ringLetters("ASK ROGER", { cx: c, cy: c, r, fontSize: 10.5, letterSpacing: 1.6 });
  const text = (halo: boolean) =>
    letters.map((l, i) => (
      <SvgText
        key={`${halo ? "h" : "t"}${i}`}
        x={l.x}
        y={l.y}
        rotation={l.deg}
        origin={`${l.x}, ${l.y}`}
        fontSize={10.5}
        fontWeight="800"
        fill={halo ? "none" : GREEN}
        stroke={halo ? NAVY : "none"}
        strokeWidth={halo ? 3 : 0}
        strokeLinejoin="round"
        textAnchor="middle"
      >
        {l.ch}
      </SvgText>
    ));
  return (
    <Svg width={SIZE + 2 * PAD} height={SIZE + 2 * PAD} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
      {text(true)}
      {text(false)}
    </Svg>
  );
}

/** Roger's face: a robot head, two eyes and a mouth (the three lights of the Geardown logo). */
export function RogerIcon({ size = 38 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Line x1="20" y1="3.5" x2="20" y2="8" stroke={WHITE} strokeWidth="2.2" strokeLinecap="round" />
      <Circle cx="20" cy="3" r="2" fill={GREEN} />
      <Rect x="5" y="8" width="30" height="27" rx="9" fill="none" stroke={WHITE} strokeWidth="2.4" />
      <Rect x="1.5" y="17" width="3" height="9" rx="1.5" fill={WHITE} />
      <Rect x="35.5" y="17" width="3" height="9" rx="1.5" fill={WHITE} />
      <Circle cx="13.5" cy="17.5" r="3.4" fill={GREEN} />
      <Circle cx="26.5" cy="17.5" r="3.4" fill={GREEN} />
      <Circle cx="20" cy="27.5" r="3.4" fill={GREEN} />
    </Svg>
  );
}

/** the screens with their own "+" button at the bottom right (Fab in ui.tsx: 58 high, 104 from the bottom) */
const WITH_ADD = new Set(["/roster", "/aircraft", "/documents"]);

/**
 * The floating "Ask Roger" button over the app's tabs: round, dragged with a finger, it settles against the nearest
 * side and keeps its place. Shown only when Roger is on for the account.
 */
export function RogerFab() {
  const { session, t } = useApp();
  const [status] = useRogerStatus(session?.access_token);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const margin = 8;
  const top = insets.top + 60;
  const bottom = height - insets.bottom - 100 - SIZE;
  const clampY = (y: number) => Math.max(top, Math.min(bottom, y));
  const sideX = (right: boolean) => (right ? width - SIZE - margin : margin);

  const saved = (() => {
    try {
      const raw = Storage.getItemSync(KEY);
      return raw ? (JSON.parse(raw) as { right: boolean; y: number }) : null;
    } catch {
      return null;
    }
  })();
  const [right, setRight] = useState(saved?.right ?? true);
  const first = { x: sideX(saved?.right ?? true), y: clampY(saved?.y ?? bottom - 48) };
  // above the "+" of the screens that have one; the pilot's own place comes back on the others
  const add = useRef(false);
  add.current = WITH_ADD.has(usePathname());
  const clear = (p: { x: number; y: number }) => (add.current && p.x > width / 2 ? { x: p.x, y: Math.min(p.y, height - 104 - 58 - SIZE - 12) } : p);
  const pos = useRef(new Animated.ValueXY(clear(first))).current;
  // where the button rests (the drag starts from there)
  const rest = useRef(first);
  const start = useRef(first);

  // a rotation or a new screen size: back against its side
  useEffect(() => {
    rest.current = { x: sideX(right), y: clampY(rest.current.y) };
    pos.setValue(clear(rest.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, add.current]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
      onPanResponderGrant: () => {
        start.current = clear(rest.current);
      },
      onPanResponderMove: (_, g) => pos.setValue({ x: start.current.x + g.dx, y: start.current.y + g.dy }),
      onPanResponderRelease: (_, g) => {
        // a tap (barely moved): open Roger
        if (Math.abs(g.dx) + Math.abs(g.dy) < 6) {
          tap();
          pos.setValue(start.current);
          return router.push("/roger" as never);
        }
        const x = start.current.x + g.dx;
        const toRight = x + SIZE / 2 > width / 2;
        const y = clampY(start.current.y + g.dy);
        setRight(toRight);
        rest.current = { x: sideX(toRight), y };
        Animated.spring(pos, { toValue: clear(rest.current), useNativeDriver: false, friction: 7 }).start();
        try {
          Storage.setItemSync(KEY, JSON.stringify({ right: toRight, y }));
        } catch {
          /* the place is not kept */
        }
      },
    }),
  ).current;

  // the glowing rim breathes (still when the pilot asked iOS for less motion)
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(glow, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
          Animated.timing(glow, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
        ]),
      );
      loop.start();
    });
    return () => loop?.stop();
  }, [glow]);

  // the lettering, at the opening only
  const [label, setLabel] = useState(true);
  useEffect(() => {
    if (!status?.enabled) return;
    const id = setTimeout(() => setLabel(false), LABEL_MS);
    return () => clearTimeout(id);
  }, [status?.enabled]);

  // aside while the page scrolls, back once it rests
  const seen = useRef(new Animated.Value(1)).current;
  const [aside, setAside] = useState(false);
  useEffect(() => {
    let id: ReturnType<typeof setTimeout> | undefined;
    let away = false;
    const move = () => {
      clearTimeout(id);
      id = setTimeout(() => {
        away = false;
        setAside(false);
        Animated.timing(seen, { toValue: 1, duration: 180, useNativeDriver: false }).start();
      }, BACK_MS);
      if (away) return;
      away = true;
      setAside(true);
      Animated.timing(seen, { toValue: 0, duration: 120, useNativeDriver: false }).start();
    };
    movers.add(move);
    return () => {
      movers.delete(move);
      clearTimeout(id);
    };
  }, [seen]);

  if (!status?.enabled) return null;
  return (
    <Animated.View
      // the room of the lettering lets the page underneath be tapped: only the round button takes the finger
      pointerEvents={aside ? "none" : "box-none"}
      style={{
        opacity: seen,
        position: "absolute",
        left: -PAD,
        top: -PAD,
        transform: pos.getTranslateTransform(),
        width: SIZE + 2 * PAD,
        height: SIZE + 2 * PAD,
        alignItems: "center",
        justifyContent: "center",
        zIndex: 50,
      }}
    >
      {label ? <RingLabel /> : null}
      <Animated.View
        {...pan.panHandlers}
        accessible
        accessibilityRole="button"
        accessibilityLabel={t("roger.ask")}
        onAccessibilityTap={() => router.push("/roger" as never)}
        style={{
          width: SIZE,
          height: SIZE,
          borderRadius: SIZE / 2,
          backgroundColor: NAVY,
          borderWidth: 2.5,
          borderColor: GREEN,
          alignItems: "center",
          justifyContent: "center",
          shadowColor: GREEN,
          shadowOpacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.95] }),
          shadowRadius: glow.interpolate({ inputRange: [0, 1], outputRange: [9, 16] }),
          shadowOffset: { width: 0, height: 0 },
          elevation: 8,
        }}
      >
        <RogerIcon size={31} />
      </Animated.View>
    </Animated.View>
  );
}
