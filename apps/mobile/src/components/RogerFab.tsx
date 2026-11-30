import React, { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, useWindowDimensions } from "react-native";
import Svg, { Circle, Line, Rect } from "react-native-svg";
import Storage from "expo-sqlite/kv-store";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRogerStatus } from "../roger";
import { useApp } from "../state";
import { tap } from "./ui";

const NAVY = "#0B1A2E";
const GREEN = "#22C55E";
const WHITE = "#E2E8F0";
const SIZE = 58;
const KEY = "rogerFab";

/** Roger's face: a robot head, two eyes and a mouth (the three lights of the Geardown logo). */
export function RogerIcon({ size = 38 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Line x1="20" y1="3.5" x2="20" y2="8" stroke={WHITE} strokeWidth="2.2" strokeLinecap="round" />
      <Circle cx="20" cy="3" r="2" fill={GREEN} />
      <Rect x="5" y="8" width="30" height="27" rx="9" fill="none" stroke={WHITE} strokeWidth="2.4" />
      <Circle cx="13.5" cy="17.5" r="3.4" fill={GREEN} />
      <Circle cx="26.5" cy="17.5" r="3.4" fill={GREEN} />
      <Circle cx="20" cy="27.5" r="3.4" fill={GREEN} />
    </Svg>
  );
}

/**
 * The floating "Ask Roger" button over the app's tabs: round, dragged with a finger, it settles against the nearest
 * side and keeps its place. Shown only when Roger is on for the account.
 */
export function RogerFab() {
  const { session, t } = useApp();
  const [status] = useRogerStatus(session?.access_token);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const margin = 12;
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
  const first = { x: sideX(saved?.right ?? true), y: clampY(saved?.y ?? bottom - 20) };
  const pos = useRef(new Animated.ValueXY(first)).current;
  // where the button rests (the drag starts from there)
  const rest = useRef(first);
  const start = useRef(first);

  // a rotation or a new screen size: back against its side
  useEffect(() => {
    rest.current = { x: sideX(right), y: clampY(rest.current.y) };
    pos.setValue(rest.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
      onPanResponderGrant: () => {
        start.current = rest.current;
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
        Animated.spring(pos, { toValue: { x: sideX(toRight), y }, useNativeDriver: false, friction: 7 }).start();
        try {
          Storage.setItemSync(KEY, JSON.stringify({ right: toRight, y }));
        } catch {
          /* the place is not kept */
        }
      },
    }),
  ).current;

  if (!status?.enabled) return null;
  return (
    <Animated.View
      {...pan.panHandlers}
      accessible
      accessibilityRole="button"
      accessibilityLabel={t("roger.ask")}
      onAccessibilityTap={() => router.push("/roger" as never)}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        transform: pos.getTranslateTransform(),
        width: SIZE,
        height: SIZE,
        borderRadius: SIZE / 2,
        backgroundColor: NAVY,
        borderWidth: 2.5,
        borderColor: GREEN,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#000",
        shadowOpacity: 0.4,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
        zIndex: 50,
      }}
    >
      <RogerIcon />
    </Animated.View>
  );
}
