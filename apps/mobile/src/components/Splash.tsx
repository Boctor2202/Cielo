import { StatusBar } from "expo-status-bar";
import { Image } from "expo-image";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { pilotFirstName } from "@cielo/core";
import { useApp } from "../state";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from "react-native-svg";

/** Behind the system's launch image (app.json, expo-splash-screen): the animation starts from the very same picture. */
export const LAUNCH_BG = "#0A1626";
const SPACE = "#03060E";
const GREEN = "#22C55E";
const INK = "#F3F6FA";
/** the opening, in milliseconds, before it gives way to the app */
const END = 4100;
const EXIT = 560;

/** From 1 to 15 January (the phone's own date), the opening wishes a happy new year, and stays long enough to be read. */
export function newYear(now = new Date()): number | null {
  return now.getMonth() === 0 && now.getDate() <= 15 ? now.getFullYear() : null;
}
const WISH = 1300;

// Every move is read off one clock that runs on the native side: it stays smooth while the app behind is still starting.
// The native driver knows no easing inside an interpolation, so each curve is given to it as a few points.
const N = 14;
type Ease = (x: number) => number;
const OUT: Ease = Easing.out(Easing.cubic);
const INOUT: Ease = Easing.inOut(Easing.cubic);
const LIN: Ease = (x) => x;
const curve = (from: number, len: number, a: number, b: number, ease: Ease = OUT) => ({
  inputRange: Array.from({ length: N + 1 }, (_, i) => from + (len * i) / N),
  outputRange: Array.from({ length: N + 1 }, (_, i) => a + (b - a) * ease(i / N)),
  extrapolate: "clamp" as const,
});
const deg = (c: ReturnType<typeof curve>) => ({ ...c, outputRange: c.outputRange.map((v) => `${v}deg`) });

// the pictures of the Earth (marketing/opening): 1600 × 1150, its edge 190 from the top, its radius 1450
const PIC = { w: 1600, h: 1150, top: 190, r: 1450 };
// the mark: the 40-unit drawing of the logo, large at first, then the O of the name
const B = 152;
const LAMPS = [[20, 13.4], [14, 23.8], [26, 23.8]] as const;
const LIT = [1150, 1400, 1650];
const TILE = 160;

/** A fixed sky: the same few stars each time. */
const STARS = Array.from({ length: 54 }, (_, i) => {
  const h = (k: number) => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return { x: h(1), y: h(2), r: 0.4 + h(3) ** 3 * 0.9, o: 0.25 + h(4) * 0.6 };
});

function Glow({ size, color, mid = 0.35 }: { size: number; color: string; mid?: number }) {
  const id = `g${color.slice(1)}${Math.round(size)}`;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.95} />
          <Stop offset="0.3" stopColor={color} stopOpacity={mid} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

/** Sparkles around the wish: where (share of its width, points from its middle), how big, and when they flash. */
const SPARKS = [
  { x: -0.05, y: -9, r: 8, t: [3600, 4700] },
  { x: 0.16, y: 15, r: 5, t: [4150, 5050] },
  { x: 0.33, y: -18, r: 6, t: [3900, 4900] },
  { x: 0.52, y: 17, r: 4.5, t: [3750, 4600] },
  { x: 0.68, y: -17, r: 9, t: [4300, 5150] },
  { x: 0.87, y: 16, r: 6, t: [4000, 4850] },
  { x: 1.04, y: -11, r: 10, t: [4100, 5000] },
  { x: 1.09, y: 9, r: 5, t: [3700, 4550] },
];

/** Golden letters that glitter: a light runs over them twice, and small stars flash around. */
function Shimmer({ text, clock, size = 24, wait = 0, stars = true }: { text: string; clock: Animated.Value; size?: number; wait?: number; stars?: boolean }) {
  const whole = text.normalize("NFC");
  // letter by letter in Latin script only: others join their letters
  const chars = /^[\u0020-\u024F\u2019]+$/.test(whole) ? [...whole] : [whole];
  const type = { fontSize: size, fontWeight: size > 24 ? ("600" as const) : ("400" as const), letterSpacing: 0.3 };
  const flash = (starts: number[], len: number, peak = 1) => ({
    inputRange: starts.flatMap((t) => [t, t + len * 0.4, t + len]),
    outputRange: starts.flatMap(() => [0, peak, 0]),
    extrapolate: "clamp" as const,
  });
  return (
    <View style={{ flexDirection: "row" }}>
      {chars.map((ch, i) => {
        const at = wait + (i / chars.length) * 520;
        const light = flash([3600 + at, 4500 + at], 330);
        return (
          <Animated.View key={i} style={{ transform: [{ scale: clock.interpolate({ ...light, outputRange: light.outputRange.map((v) => 1 + v * 0.07) }) }] }}>
            <Text allowFontScaling={false} style={[type, { color: "#EDBE68" }]}>{ch === " " ? "\u00A0" : ch}</Text>
            <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: clock.interpolate(light) }}>
              <Text allowFontScaling={false} style={[type, { color: "#FFFDF5", textShadowColor: "rgba(255,226,160,0.95)", textShadowRadius: 9, textShadowOffset: { width: 0, height: 0 } }]}>{ch === " " ? "\u00A0" : ch}</Text>
            </Animated.View>
          </Animated.View>
        );
      })}
      {(stars ? SPARKS : []).map((p, i) => {
        const f = flash(p.t, 620);
        return (
          <Animated.View
            key={`s${i}`}
            style={{
              position: "absolute",
              left: `${p.x * 100}%`,
              top: 15 + p.y - p.r,
              marginLeft: -p.r,
              opacity: clock.interpolate(f),
              transform: [{ scale: clock.interpolate({ ...f, outputRange: f.outputRange.map((v) => 0.25 + v * 0.75) }) }, { rotate: clock.interpolate({ inputRange: [3500, 5600], outputRange: ["-20deg", "50deg"], extrapolate: "clamp" }) }],
            }}
          >
            <Svg width={p.r * 2} height={p.r * 2} viewBox="-10 -10 20 20">
              <Path d="M0 -10C0.9 -2.2 2.2 -0.9 10 0C2.2 0.9 0.9 2.2 0 10C-0.9 2.2 -2.2 0.9 -10 0C-2.2 -0.9 -0.9 -2.2 0 -10Z" fill="#FFF4D6" />
            </Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}

/** Half of the ring, uncovered by turning it into its half of the circle. */
function HalfRing({ side, turn, color }: { side: "left" | "right"; turn: Animated.AnimatedInterpolation<string>; color: string }) {
  const right = side === "right";
  const ring = { position: "absolute" as const, top: 0, width: B, height: B, borderRadius: B / 2, borderWidth: B * 0.075, borderColor: color };
  return (
    <View style={{ position: "absolute", top: 0, left: right ? B / 2 : 0, width: B / 2, height: B, overflow: "hidden" }}>
      <Animated.View style={{ position: "absolute", top: 0, left: right ? -B / 2 : 0, width: B, height: B, transform: [{ rotate: turn }] }}>
        <View style={{ position: "absolute", top: 0, left: right ? 0 : B / 2, width: B / 2, height: B, overflow: "hidden" }}>
          <View style={[ring, { left: right ? 0 : -B / 2 }]} />
        </View>
      </Animated.View>
    </View>
  );
}

/**
 * The opening: dawn over Europe seen from orbit, an aircraft along the horizon, the three greens coming on one after
 * the other, then the mark becomes the O of GEARDOWN.
 */
function Scene({ clock, out, end, year, onReady }: { clock: Animated.Value; out: Animated.Value; end: number; year: number | null; onReady: () => void }) {
  const { t: tr, pilot } = useApp();
  const first = pilotFirstName(pilot);
  const { width: W, height: H } = useWindowDimensions();
  const [dx, setDx] = useState(0);
  const at = (from: number, len: number, a: number, b: number, ease?: Ease) => clock.interpolate(curve(from, len, a, b, ease));
  const turn = (from: number, len: number, a: number, b: number, ease?: Ease) => clock.interpolate(deg(curve(from, len, a, b, ease)));

  const k = Math.max(W * 1.3, (H * 0.42 * PIC.w) / (PIC.h - PIC.top)) / PIC.w;
  const R = PIC.r * k;
  const limb = H * 0.63;
  const orbit = R + 16;
  const FS = Math.min(36, W * 0.083);
  const O = FS * 1.3;
  const u = B / 40;
  const nameY = H * 0.4;
  const sun = (15 * Math.PI) / 180;
  const sunAt = { x: W / 2 + Math.sin(sun) * R, y: limb + R - Math.cos(sun) * R };

  // the trail follows the horizon: an arc of 15° behind the aircraft, which sits at the top of its circle
  const trail = useMemo(() => {
    const a = (15 * Math.PI) / 180;
    return { w: Math.sin(a) * orbit, h: orbit - Math.cos(a) * orbit };
  }, [orbit]);

  const letters = [
    ...["G", "E", "A", "R", "D"].map((l, i) => ({ l, i, bold: i < 4, wait: (4 - i) * 55, from: 18 })),
    ...["W", "N"].map((l, i) => ({ l, i: i + 5, bold: false, wait: i * 55, from: -18 })),
  ];
  const letter = (x: (typeof letters)[number]) => (
    <Animated.View
      key={x.i}
      style={{
        opacity: Animated.multiply(at(2640 + x.wait, 420, 0, 1), out.interpolate({ inputRange: [0, 0.2], outputRange: [1, 0], extrapolate: "clamp" })),
        transform: [{ translateX: at(2640 + x.wait, 620, x.from, 0) }],
      }}
    >
      <Text allowFontScaling={false} style={{ color: INK, fontSize: FS, fontWeight: x.bold ? "700" : "400", letterSpacing: FS * 0.18 }}>{x.l}</Text>
    </Animated.View>
  );

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: SPACE, overflow: "hidden" }]} accessible accessibilityLabel="Geardown">
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: at(250, 900, 0, 1) }]}>
        <Svg width={W} height={H}>
          {STARS.map((s, i) => <Circle key={i} cx={s.x * W} cy={s.y * limb} r={s.r} fill="#DCE8FF" opacity={s.o} />)}
        </Svg>
      </Animated.View>

      {/* the Earth rises and turns; the same view at night, then at dawn */}
      <Animated.View
        style={{
          position: "absolute",
          left: W / 2 - R,
          top: limb,
          width: 2 * R,
          height: 2 * R,
          opacity: at(150, 900, 0, 1),
          transform: [{ translateY: Animated.add(at(100, 2300, H * 0.16, 0), out.interpolate({ inputRange: [0, 1], outputRange: [0, H * 0.05] })) }, { rotate: turn(0, end + EXIT, 2.6, -1.4, LIN) }],
        }}
      >
        {(["night", "dawn"] as const).map((p) => (
          <Animated.View key={p} style={{ position: "absolute", left: R - (PIC.w * k) / 2, top: -PIC.top * k, width: PIC.w * k, height: PIC.h * k, opacity: p === "night" ? 1 : at(1300, 2000, 0, 1, INOUT) }}>
            <Image source={p === "night" ? require("../../assets/opening-night.webp") : require("../../assets/opening-dawn.webp")} style={{ width: "100%", height: "100%" }} contentFit="fill" />
          </Animated.View>
        ))}
      </Animated.View>

      {/* the sun comes over the edge with the third green */}
      <Animated.View style={{ position: "absolute", left: sunAt.x - 210, top: sunAt.y - 210, opacity: at(1650, 1500, 0, 1, INOUT), transform: [{ scale: at(1650, 2000, 0.35, 1) }] }}>
        <Svg width={420} height={420}>
          <Defs>
            <RadialGradient id="sun" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFF9EC" stopOpacity={1} />
              <Stop offset="0.045" stopColor="#FFEFD0" stopOpacity={0.95} />
              <Stop offset="0.13" stopColor="#FFC98A" stopOpacity={0.42} />
              <Stop offset="0.4" stopColor="#FF9A5A" stopOpacity={0.12} />
              <Stop offset="1" stopColor="#FF8A4A" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="ray" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFF3DC" stopOpacity={0.9} />
              <Stop offset="1" stopColor="#FFC98A" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={210} cy={210} r={210} fill="url(#sun)" />
          <Ellipse cx={210} cy={210} rx={205} ry={1.6} fill="url(#ray)" />
        </Svg>
      </Animated.View>

      {/* the aircraft, along the horizon */}
      <Animated.View
        style={{
          position: "absolute",
          left: W / 2 - orbit,
          top: limb - 16,
          width: 2 * orbit,
          height: 2 * orbit,
          opacity: at(750, 500, 0, 1),
          transform: [{ translateY: at(100, 2300, H * 0.16, 0) }, { rotate: turn(650, end + EXIT - 650, -22, 19, Easing.inOut(Easing.sin)) }],
        }}
      >
        <Svg width={trail.w + 20} height={trail.h + 24} style={{ position: "absolute", left: orbit - trail.w, top: -12 }}>
          <Defs>
            <LinearGradient id="trail" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="1" stopColor="#FFF1DC" stopOpacity={0.85} />
            </LinearGradient>
          </Defs>
          <Path d={`M0 ${12 + trail.h}A${orbit} ${orbit} 0 0 1 ${trail.w - 7} 12`} stroke="url(#trail)" strokeWidth={1.3} fill="none" strokeLinecap="round" />
          {/* seen from above, nose to the right */}
          <Path
            transform={`translate(${trail.w} 12) scale(0.42)`}
            fill="#FFFFFF"
            d="M22 0C20-3.4 12-3.6 8-3.6L-3-20L-7.5-20L-2-3.4L-13-3L-18-8.5L-21-8.5L-18.6 0L-21 8.5L-18 8.5L-13 3L-2 3.4L-7.5 20L-3 20L8 3.6C12 3.6 20 3.4 22 0Z"
          />
        </Svg>
      </Animated.View>

      {/* the name; its O is the mark, large in the middle of the screen until the three greens are on */}
      <View style={{ position: "absolute", left: 0, right: 0, top: nameY - O / 2, height: O, flexDirection: "row", alignItems: "center", justifyContent: "center" }}>
        {letters.slice(0, 5).map(letter)}
        <View style={{ width: O, height: O, marginRight: FS * 0.18 }} onLayout={(e) => setDx(e.nativeEvent.layout.x + O / 2 - W / 2)}>
          <Animated.View
            style={{
              position: "absolute",
              left: (O - B) / 2,
              top: (O - B) / 2,
              width: B,
              height: B,
              opacity: out.interpolate({ inputRange: [0, 0.25, 0.5], outputRange: [1, 0.9, 0], extrapolate: "clamp" }),
              transform: [
                { translateX: at(2050, 800, -dx, 0, INOUT) },
                { translateY: at(2050, 800, H / 2 - nameY, 0, INOUT) },
                { scale: Animated.multiply(at(2050, 800, 1, O / B, INOUT), out.interpolate({ inputRange: [0, 0.12, 0.25, 0.4, 0.6, 1], outputRange: [1, 1.7, 4, 11, 26, 40] })) },
              ],
            }}
          >
            {/* three down and locked: one wave leaves the mark */}
            <Animated.View style={{ position: "absolute", width: B, height: B, borderRadius: B / 2, borderWidth: 1.5, borderColor: "#86EFAC", opacity: clock.interpolate({ inputRange: [1700, 1720, 2600], outputRange: [0, 0.7, 0], extrapolate: "clamp" }), transform: [{ scale: at(1700, 900, 1, 2.3) }] }} />
            <Animated.View style={{ position: "absolute", width: B, height: B, borderRadius: B / 2, backgroundColor: "rgba(6,12,24,0.55)", opacity: at(200, 500, 0, 1) }} />
            <Animated.View style={{ position: "absolute", width: B, height: B, borderRadius: B / 2, borderWidth: B * 0.075, borderColor: "rgba(243,246,250,0.09)", opacity: at(200, 400, 0, 1) }} />
            <HalfRing side="right" color={INK} turn={turn(420, 420, 0, 180, Easing.in(Easing.quad))} />
            <HalfRing side="left" color={INK} turn={turn(840, 480, 0, 180, OUT)} />
            {/* whole, once drawn: no seam between the halves */}
            <Animated.View style={{ position: "absolute", width: B, height: B, borderRadius: B / 2, borderWidth: B * 0.075, borderColor: INK, opacity: at(1240, 120, 0, 1, LIN) }} />
            {LAMPS.map(([x, y], i) => {
              const t = LIT[i]!;
              const r = 4.5 * u;
              const g = r * 7;
              return (
                <View key={i} style={{ position: "absolute", left: x * u, top: y * u }}>
                  <Animated.View
                    style={{
                      position: "absolute",
                      left: -g / 2,
                      top: -g / 2,
                      opacity: clock.interpolate({ inputRange: [t, t + 110, t + 700], outputRange: [0, 1, 0.42], extrapolate: "clamp" }),
                      transform: [{ scale: clock.interpolate({ inputRange: [t, t + 160, t + 700], outputRange: [0.5, 1.15, 0.9], extrapolate: "clamp" }) }],
                    }}
                  >
                    <Glow size={g} color={GREEN} />
                  </Animated.View>
                  <Animated.View style={{ position: "absolute", left: -r, top: -r, width: 2 * r, height: 2 * r, borderRadius: r, backgroundColor: GREEN, opacity: clock.interpolate({ inputRange: [200, 600, t, t + 120], outputRange: [0, 0.17, 0.17, 1], extrapolate: "clamp" }) }} />
                  <Animated.View style={{ position: "absolute", left: -r, top: -r, width: 2 * r, height: 2 * r, borderRadius: r, backgroundColor: "#D9FFE6", opacity: clock.interpolate({ inputRange: [t, t + 90, t + 420], outputRange: [0, 0.85, 0], extrapolate: "clamp" }) }} />
                </View>
              );
            })}
          </Animated.View>
        </View>
        {letters.slice(5).map(letter)}
      </View>

      {year ? (
        <Animated.View style={{ position: "absolute", left: 24, right: 24, top: nameY + O / 2 + 22, alignItems: "center", gap: 5, opacity: Animated.multiply(at(3150, 700, 0, 1), out.interpolate({ inputRange: [0, 0.2], outputRange: [1, 0], extrapolate: "clamp" })), transform: [{ translateY: at(3150, 900, 12, 0) }] }}>
          <Shimmer text={tr("opening.newYear", { year })} clock={clock} />
          {first ? <Shimmer text={first} clock={clock} size={Math.min(28, (W * 1.35) / first.length)} wait={180} stars={false} /> : null}
          <Text allowFontScaling={false} style={{ color: "rgba(243,246,250,0.78)", fontSize: 14, textAlign: "center" }}>{tr("opening.wish")}</Text>
        </Animated.View>
      ) : null}

      {/* first image: exactly the system's launch screen, which then dissolves */}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: LAUNCH_BG, alignItems: "center", justifyContent: "center", opacity: at(80, 620, 1, 0, INOUT) }]}>
        <Animated.View style={{ transform: [{ scale: at(80, 620, 1, 0.94, INOUT) }] }}>
          <Image source={require("../../assets/splash-icon.png")} onLoad={onReady} style={{ width: TILE, height: TILE }} contentFit="contain" />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/**
 * The opening over the app: still until `go` (the system's launch image is gone), then it plays once and leaves through
 * the O of the name. A tap ends it at once. With "Reduce Motion", only the last image, shown briefly.
 */
export function SplashOverlay({ go, onReady }: { go: boolean; onReady: () => void }) {
  const clock = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const leaving = useRef(false);
  const [year] = useState(() => newYear());
  const end = END + (year ? WISH : 0);
  const [gone, setGone] = useState(false);

  const leave = (zoom: boolean) => {
    if (leaving.current) return;
    leaving.current = true;
    Animated.parallel([
      ...(zoom ? [Animated.timing(out, { toValue: 1, duration: EXIT, easing: Easing.in(Easing.quad), useNativeDriver: true })] : []),
      Animated.timing(fade, { toValue: 0, delay: zoom ? EXIT * 0.4 : 0, duration: zoom ? EXIT * 0.6 : 300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]).start(() => setGone(true));
  };

  useEffect(() => {
    if (!go) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let off = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (off) return;
        if (still) clock.setValue(end);
        else Animated.timing(clock, { toValue: end + EXIT, duration: end + EXIT, easing: Easing.linear, useNativeDriver: true }).start();
        timer = setTimeout(() => leave(!still), still ? (year ? 2400 : 1400) : end);
      });
    return () => {
      off = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go]);

  if (gone) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 100 }]}>
      <StatusBar style="light" />
      <Pressable style={StyleSheet.absoluteFill} onPress={() => go && leave(true)} accessibilityRole="none">
        <Scene clock={clock} out={out} end={end} year={year} onReady={onReady} />
      </Pressable>
    </Animated.View>
  );
}
