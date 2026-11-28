import React, { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Pressable, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useTheme } from "../theme";
import { Txt } from "./ui";

/** idle: three lights off · busy: in transit (red, blinking) · done: down and locked (three greens) · error: one red */
export type GearPhase = "idle" | "busy" | "done" | "error";

const GREEN = "#22C55E";
const RED = "#EF4444";
const OFF = "#2A3A50";
/** how long the three greens stay on before the screen moves on */
export const GEAR_DONE_MS = 750;

/**
 * The state of a gear button for one action: busy() while it runs, done() once it worked (resolves when the
 * three greens have shown), fail(message) when it did not.
 */
export function useGear() {
  const [phase, setPhase] = useState<GearPhase>("idle");
  const [message, setMessage] = useState<string | undefined>();
  const busy = useCallback(() => {
    setMessage(undefined);
    setPhase("busy");
  }, []);
  const fail = useCallback((m?: string) => {
    setMessage(m);
    setPhase("error");
  }, []);
  const done = useCallback(() => new Promise<void>((r) => (setPhase("done"), setTimeout(r, GEAR_DONE_MS))), []);
  const reset = useCallback(() => (setMessage(undefined), setPhase("idle")), []);
  return { phase, message, busy, fail, done, reset };
}

/**
 * The validation button of Geardown: the three greens of a landing gear. Off at rest, red while the action
 * runs (gear in transit), green one after the other once it is done (down and locked), one red on an error.
 */
export function GearButton({
  phase,
  label,
  doneLabel,
  message,
  onPress,
  disabled,
  size = 76,
}: {
  phase: GearPhase;
  label: string;
  doneLabel: string;
  /** the error, shown under the button */
  message?: string;
  onPress: () => void;
  disabled?: boolean;
  size?: number;
}) {
  const c = useTheme();
  const [lit, setLit] = useState(0);
  const [blink, setBlink] = useState(false);
  const press = useRef(new Animated.Value(1)).current;
  const reduce = useRef(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((v) => (reduce.current = v));
  }, []);

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    setBlink(false);
    if (phase === "idle") setLit(0);
    if (phase === "busy") {
      setLit(0);
      const id = setInterval(() => setBlink((b) => !b), 140);
      return () => clearInterval(id);
    }
    if (phase === "done") {
      if (reduce.current) {
        setLit(3);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setLit(0);
        [1, 2, 3].forEach((n) =>
          timers.push(
            setTimeout(() => {
              setLit(n);
              if (n < 3) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              else void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }, n * 150),
          ),
        );
      }
    }
    if (phase === "error") {
      setLit(2);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    return () => timers.forEach(clearTimeout);
  }, [phase]);

  const colour = (i: number) => {
    if (phase === "busy") return blink ? RED : OFF;
    if (phase === "error") return i < 2 ? GREEN : RED;
    return i < lit ? GREEN : OFF;
  };
  const u = size / 96;
  const dot = (i: number, left: number, top: number) => {
    const col = colour(i);
    const on = col !== OFF;
    return (
      <View
        key={i}
        style={{
          position: "absolute",
          left: left * u,
          top: top * u,
          width: 24 * u,
          height: 24 * u,
          borderRadius: 12 * u,
          backgroundColor: col,
          shadowColor: col,
          shadowOpacity: on ? 0.9 : 0,
          shadowRadius: on ? 8 : 0,
          shadowOffset: { width: 0, height: 0 },
        }}
      />
    );
  };
  const text = phase === "done" ? doneLabel : phase === "error" && message ? message : label;
  const textColour = phase === "done" ? c.success : phase === "error" ? c.warning : c.text;
  const off = disabled || phase === "busy";

  return (
    <View style={{ alignItems: "center", gap: 10, paddingVertical: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={text}
        accessibilityState={{ disabled: !!off, busy: phase === "busy" }}
        disabled={off}
        onPressIn={() => Animated.spring(press, { toValue: 0.92, useNativeDriver: true, speed: 40, bounciness: 0 }).start()}
        onPressOut={() => Animated.spring(press, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 6 }).start()}
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          onPress();
        }}
      >
        <Animated.View
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: "#0F1B2D",
            borderWidth: 3 * u,
            borderColor: "#22324A",
            opacity: disabled && phase === "idle" ? 0.45 : 1,
            transform: [{ scale: press }],
            shadowColor: "#0F1B2D",
            shadowOpacity: 0.35,
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 8 },
          }}
        >
          {dot(0, 36 - 3, 18 - 3)}
          {dot(1, 17 - 3, 52 - 3)}
          {dot(2, 55 - 3, 52 - 3)}
        </Animated.View>
      </Pressable>
      <Txt style={{ fontWeight: "700", textAlign: "center" }} color={textColour}>{text}</Txt>
    </View>
  );
}
