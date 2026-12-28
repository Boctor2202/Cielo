import { HStack, Image, RoundedRectangle, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

/** Home screen widget: the next seven days of the roster. Medium: seven columns; large: one line a day. */
export type WeekWidgetProps = {
  title: string;
  none: string;
  /** "Tue", "29", "LFMN" or "OFF", "LFPO → LFMN → LFPO", "05:40 UTC" */
  days: { name: string; date: string; short: string; text: string; time: string; kind: "FLIGHT" | "STANDBY" | "SIM" | "GROUND" | "OFF" | "NONE" }[];
};

const Week = (p: WeekWidgetProps, env: WidgetEnvironment) => {
  "widget";
  const BG = "#0A1626";
  const ACCENT = "#22C55E";
  const MUTED = "#93A6BC";
  const COLORS = { FLIGHT: "#22C55E", STANDBY: "#FBBF24", SIM: "#818CF8", GROUND: "#38BDF8", OFF: "#3B4C63", NONE: "#1B2A40" };
  const open = widgetURL("geardown://roster");
  const large = env.widgetFamily === "systemLarge";
  return (
    <VStack alignment="leading" spacing={large ? 7 : 6} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: "topLeading" }), containerBackground(BG, "widget"), open]}>
      <HStack spacing={5}>
        <Image systemName="calendar" size={12} color={ACCENT} />
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(ACCENT), lineLimit(1)]}>{p.title}</Text>
      </HStack>
      <Spacer />
      {p.days.length ? null : <Text modifiers={[font({ size: 14 }), foregroundStyle("#FFFFFF")]}>{p.none}</Text>}
      {large ? (
        p.days.map((d, i) => (
          <HStack key={String(i)} spacing={10}>
            <RoundedRectangle cornerRadius={2} modifiers={[frame({ width: 4, height: 30 }), foregroundStyle(COLORS[d.kind])]} />
            <Text modifiers={[font({ size: 13, weight: "semibold" }), foregroundStyle(i === 0 ? ACCENT : MUTED), lineLimit(1), minimumScaleFactor(0.7), frame({ width: 52, alignment: "leading" })]}>{`${d.name} ${d.date}`}</Text>
            <Text modifiers={[font({ size: 14, weight: "semibold" }), foregroundStyle(d.kind === "FLIGHT" ? "#FFFFFF" : MUTED), lineLimit(1), minimumScaleFactor(0.6)]}>{d.text}</Text>
            <Spacer />
            <Text modifiers={[font({ size: 12 }), foregroundStyle(MUTED), lineLimit(1)]}>{d.time}</Text>
          </HStack>
        ))
      ) : (
        <HStack alignment="top" spacing={4}>
          {p.days.map((d, i) => (
            <VStack key={String(i)} spacing={3} modifiers={[frame({ maxWidth: 9999 })]}>
              <Text modifiers={[font({ size: 10 }), foregroundStyle(i === 0 ? ACCENT : MUTED), lineLimit(1), minimumScaleFactor(0.7)]}>{d.name}</Text>
              <Text modifiers={[font({ size: 16, weight: "bold" }), foregroundStyle(i === 0 ? ACCENT : "#FFFFFF"), lineLimit(1)]}>{d.date}</Text>
              <RoundedRectangle cornerRadius={3} modifiers={[frame({ height: 6 }), foregroundStyle(COLORS[d.kind])]} />
              <Text modifiers={[font({ size: 10, weight: "semibold" }), foregroundStyle(d.kind === "FLIGHT" ? "#FFFFFF" : MUTED), lineLimit(1), minimumScaleFactor(0.6)]}>{d.short}</Text>
              <Text modifiers={[font({ size: 9 }), foregroundStyle(MUTED), lineLimit(1), minimumScaleFactor(0.6)]}>{d.time.slice(0, 5)}</Text>
            </VStack>
          ))}
        </HStack>
      )}
      <Spacer />
    </VStack>
  );
};

export default createWidget<WeekWidgetProps>("GeardownWeek", Week, { title: "Geardown", none: "—", days: [] });
