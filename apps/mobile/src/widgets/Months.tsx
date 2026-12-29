import { HStack, Image, RoundedRectangle, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, monospacedDigit, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

/** Home screen widget: hours of the last twelve months; large: also the types flown most over them. */
export type MonthsWidgetProps = {
  title: string;
  /** total of the twelve months: "712:40" */
  total: string;
  /** oldest first: "J", height 0 to 1 */
  months: { letter: string; ratio: number }[];
  /** the current month, in words: "December 48:20" */
  now: string;
  /** most flown first: "A320", "512:10", 0 to 1 */
  types: { name: string; time: string; ratio: number }[];
};

const Months = (p: MonthsWidgetProps, env: WidgetEnvironment) => {
  "widget";
  const BG = "#0A1626";
  const ACCENT = "#22C55E";
  const MUTED = "#93A6BC";
  const large = env.widgetFamily === "systemLarge";
  const H = large ? 110 : 58;
  const open = widgetURL("geardown://stats");
  return (
    <VStack alignment="leading" spacing={6} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: "topLeading" }), containerBackground(BG, "widget"), open]}>
      <HStack spacing={5}>
        <Image systemName="chart.bar.fill" size={12} color={ACCENT} />
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(ACCENT), lineLimit(1)]}>{p.title}</Text>
        <Spacer />
        <Text modifiers={[font({ size: 14, weight: "bold" }), monospacedDigit(), foregroundStyle("#FFFFFF"), lineLimit(1)]}>{p.total}</Text>
      </HStack>
      <Text modifiers={[font({ size: 11 }), foregroundStyle(MUTED), lineLimit(1)]}>{p.now}</Text>
      <Spacer />
      <HStack alignment="bottom" spacing={5}>
        {p.months.map((m, i) => (
          <VStack key={String(i)} spacing={3} modifiers={[frame({ maxWidth: 9999 })]}>
            <RoundedRectangle cornerRadius={3} modifiers={[frame({ height: Math.max(2, Math.round(m.ratio * H)) }), foregroundStyle(i === p.months.length - 1 ? ACCENT : "#2F6B52")]} />
            <Text modifiers={[font({ size: 9 }), foregroundStyle(MUTED), lineLimit(1)]}>{m.letter}</Text>
          </VStack>
        ))}
      </HStack>
      {large ? <Spacer /> : null}
      {large
        ? p.types.map((x, i) => (
            <HStack key={String(i)} spacing={8}>
              <Text modifiers={[font({ size: 13, weight: "semibold" }), monospacedDigit(), foregroundStyle("#FFFFFF"), lineLimit(1), minimumScaleFactor(0.7), frame({ width: 48, alignment: "leading" })]}>{x.name}</Text>
              <RoundedRectangle cornerRadius={3} modifiers={[frame({ width: Math.max(4, Math.round(x.ratio * 150)), height: 7 }), foregroundStyle("#2F6B52")]} />
              <Spacer />
              <Text modifiers={[font({ size: 12 }), monospacedDigit(), foregroundStyle(MUTED), lineLimit(1)]}>{x.time}</Text>
            </HStack>
          ))
        : null}
    </VStack>
  );
};

export default createWidget<MonthsWidgetProps>("GeardownMonths", Months, { title: "Geardown", total: "—", months: [], now: "", types: [] });
