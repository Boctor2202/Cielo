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
  // always there and always grabbable (a track that could only be caught while the list moved slipped away under the
  // finger): faint at rest, full while the list scrolls or the pilot drags it
  const fade = useRef(new Animated.Value(0.45)).current;
  const shown = active || drag !== null;
  useEffect(() => {
    Animated.timing(fade, { toValue: shown ? 1 : 0.45, duration: shown ? 120 : 400, delay: shown ? 0 : 900, useNativeDriver: true }).start();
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
  // the finger's height on the screen, from the track's top on the screen (the position within the touched element
  // would be taken from the thumb or a year label when the finger lands on one)
  const track = useRef<React.ComponentRef<typeof View>>(null);
  const trackTop = useRef(0);
  const measure = () => track.current?.measureInWindow((_x: number, y: number) => (trackTop.current = y));
  const moved = useRef(false);
  const show = (y: number) => setDrag(at(y));
  const latest = useRef({ move, show, height });
  latest.current = { move, show, height };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      // a finger laid on the track shows the month there; the list moves once the finger slides (or on a tap let go
      // without sliding), so a touch that merely lands on the edge of the screen does not send the list elsewhere
      onPanResponderGrant: (e) => {
        const pageY = e.nativeEvent.pageY;
        moved.current = false;
        track.current?.measureInWindow((_x: number, y: number) => {
          trackTop.current = y;
          latest.current.show(pageY - y);
        });
      },
      onPanResponderMove: (_e, g) => {
        if (!moved.current && Math.abs(g.dy) < 4) return;
        moved.current = true;
        latest.current.move(g.moveY - trackTop.current);
      },
      onPanResponderRelease: (_e, g) => {
        if (!moved.current) latest.current.move(g.moveY ? g.moveY - trackTop.current : g.y0 - trackTop.current);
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
  const pos = Math.max(0, Math.min(n - 1, drag ?? current));
  const y = (i: number) => ((i + 0.5) / n) * height;
  // a tick at each new year, at most a dozen labels
  const years = months
    .map((m, i) => ({ i, year: m.key.slice(0, 4) }))
    .filter((m, k, all) => k === 0 || all[k - 1]!.year !== m.year);
  const step = Math.ceil(years.length / 12);

  return (
    <Animated.View
      pointerEvents="box-none"
      style={{ position: "absolute", right: 0, top, bottom, width: 46, opacity: fade }}
    >
      {/* the grab zone: the last 22 points of the screen only, so the right end of a flight row still opens it */}
      <View
        {...pan.panHandlers}
        ref={track}
        onLayout={(e: LayoutChangeEvent) => {
          setHeight(e.nativeEvent.layout.height);
          measure();
        }}
        style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 22 }}
        accessibilityRole="adjustable"
        accessibilityLabel={months[pos]?.label}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => onPick(Math.max(0, Math.min(n - 1, pos + (e.nativeEvent.actionName === "increment" ? 1 : -1))))}
      />
      {/* the drawing (track, ticks, years, thumb): touches go through it */}
      <View pointerEvents="none" style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 46 }}>
        <View pointerEvents="none" style={{ position: "absolute", right: 9, top: 0, bottom: 0, width: 3, borderRadius: 2, backgroundColor: c.muted + "40" }} />
        {/* a tick for each month (when they are not packed too tight), a longer one and the year at each new year */}
        {height && height / n >= 3
          ? months.map((m, i) => (
              <View key={m.key} pointerEvents="none" style={{ position: "absolute", right: 8, top: y(i) - 0.5, width: m.key.endsWith("-01") ? 9 : 5, height: 1, backgroundColor: c.muted + (m.key.endsWith("-01") ? "cc" : "70") }} />
            ))
          : null}
        {/* the years: only while the track is in use, at rest they would sit on the times of the flights */}
        {height && shown
          ? years.filter((_, k) => k % step === 0).map((m) => (
              <View key={m.year} pointerEvents="none" style={{ position: "absolute", right: 19, top: y(m.i) - 7 }}>
                <Txt variant="small" style={{ fontSize: 9, color: c.muted, ...font.semibold }}>{m.year}</Txt>
              </View>
            ))
          : null}
        {height ? <View pointerEvents="none" style={{ position: "absolute", right: 5, top: y(pos) - 14, width: 11, height: 28, borderRadius: 6, backgroundColor: c.accent }} /> : null}
      </View>
      {/* the month and year at the thumb: small while the list scrolls, large under the finger */}
      {height && (drag !== null || active) ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            right: 48,
            top: Math.max(0, Math.min(height - 36, y(pos) - (drag !== null ? 18 : 12))),
            paddingHorizontal: drag !== null ? 14 : 10,
            paddingVertical: drag !== null ? 8 : 4,
            borderRadius: 18,
            backgroundColor: drag !== null ? c.accent : c.surface,
            borderWidth: drag !== null ? 0 : 1,
            borderColor: c.accent,
          }}
        >
          <Txt color={drag !== null ? c.onAccent : c.text} style={{ fontSize: drag !== null ? 16 : 12, ...font.semibold }} numberOfLines={1}>
            {months[pos]?.label}
          </Txt>
        </View>
      ) : null}
    </Animated.View>
  );
}
