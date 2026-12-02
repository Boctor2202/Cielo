import React, { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, View, type LayoutChangeEvent } from "react-native";
import { font, useTheme } from "../theme";
import { Txt, tap } from "./ui";

/**
 * The logbook's lift, month by month: a slim track along the right edge, shown while the list scrolls. Dragging
 * along it goes from month to month (a tick at each), with the month in a bubble beside the finger; the thumb shows
 * where the list is. The years are marked on the track.
 */
export function MonthScrubber({
  months,
  current,
  active,
  onPick,
  top,
  bottom,
}: {
  /** the months of the list, in its order ("2026-11", label) */
  months: { key: string; label: string }[];
  /** the month at the top of the screen */
  current: number;
  /** the list is moving: show the track */
  active: boolean;
  onPick: (index: number) => void;
  top: number;
  bottom: number;
}) {
  const c = useTheme();
  const [height, setHeight] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const shown = active || drag !== null;
  useEffect(() => {
    Animated.timing(fade, { toValue: shown ? 1 : 0, duration: shown ? 120 : 400, delay: shown ? 0 : 900, useNativeDriver: true }).start();
  }, [shown, fade]);

  const n = months.length;
  const last = useRef<number | null>(null);
  const at = (y: number) => Math.max(0, Math.min(n - 1, Math.floor((y / Math.max(1, height)) * n)));
  const move = (y: number) => {
    const i = at(y);
    setDrag(i);
    if (i !== last.current) {
      last.current = i;
      tap();
      onPick(i);
    }
  };
  const latest = useRef({ move, height });
  latest.current = { move, height };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => latest.current.move(e.nativeEvent.locationY),
      onPanResponderMove: (e) => latest.current.move(e.nativeEvent.locationY),
      onPanResponderRelease: () => {
        last.current = null;
        setDrag(null);
      },
      onPanResponderTerminate: () => {
        last.current = null;
        setDrag(null);
      },
    }),
  ).current;

  if (n < 4) return null;
  const pos = drag ?? current;
  const y = (i: number) => ((i + 0.5) / n) * height;
  // a tick at each new year, at most a dozen labels
  const years = months
    .map((m, i) => ({ i, year: m.key.slice(0, 4) }))
    .filter((m, k, all) => k === 0 || all[k - 1]!.year !== m.year);
  const step = Math.ceil(years.length / 12);

  return (
    <Animated.View
      pointerEvents={shown ? "auto" : "none"}
      style={{ position: "absolute", right: 0, top, bottom, width: 34, opacity: fade }}
    >
      <View
        {...pan.panHandlers}
        onLayout={(e: LayoutChangeEvent) => setHeight(e.nativeEvent.layout.height)}
        style={{ flex: 1, alignItems: "flex-end", paddingRight: 6 }}
        accessibilityRole="adjustable"
        accessibilityLabel={months[pos]?.label}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => onPick(Math.max(0, Math.min(n - 1, pos + (e.nativeEvent.actionName === "increment" ? 1 : -1))))}
      >
        <View style={{ position: "absolute", right: 9, top: 0, bottom: 0, width: 3, borderRadius: 2, backgroundColor: c.muted + "40" }} />
        {height
          ? years.filter((_, k) => k % step === 0).map((m) => (
              <Txt key={m.year} variant="small" style={{ position: "absolute", right: 15, top: y(m.i) - 7, fontSize: 9, color: c.muted, ...font.semibold }}>
                {`'${m.year.slice(2)}`}
              </Txt>
            ))
          : null}
        {height ? <View style={{ position: "absolute", right: 5, top: y(pos) - 14, width: 11, height: 28, borderRadius: 6, backgroundColor: c.accent }} /> : null}
      </View>
      {drag !== null && height ? (
        <View pointerEvents="none" style={{ position: "absolute", right: 40, top: Math.max(0, Math.min(height - 36, y(drag) - 18)), paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, backgroundColor: c.accent }}>
          <Txt color="#fff" style={{ fontSize: 15, ...font.semibold, textTransform: "capitalize" }} numberOfLines={1}>
            {months[drag]?.label}
          </Txt>
        </View>
      ) : null}
    </Animated.View>
  );
}
