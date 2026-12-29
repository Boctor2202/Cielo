import { Gauge, HStack, Image, ProgressView, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, frame, gaugeStyle, lineLimit, minimumScaleFactor, monospacedDigit, tint, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

/** Home screen and Lock Screen widget: the logbook's total time and the way to the next goal. Texts come translated. */
export type TotalWidgetProps = {
  title: string;
  /** "4 812:35" */
  total: string;
  /** "212 flights this year" */
  sub: string;
  /** the total-time goal: 0 to 1, "5 000 h", "187:25 to go" */
  goal?: { ratio: number; label: string; left: string };
};

const Total = (p: TotalWidgetProps, env: WidgetEnvironment) => {
  "widget";
  const BG = "#0A1626";
  const ACCENT = "#22C55E";
  const MUTED = "#93A6BC";
  const fam = env.widgetFamily;
  const open = widgetURL("geardown://goals");
  const pct = `${Math.floor((p.goal ? p.goal.ratio : 0) * 100)}%`;

  if (fam === "accessoryCircular") {
    return (
      <Gauge value={p.goal ? p.goal.ratio : 0} currentValueLabel={<Text>{pct}</Text>} modifiers={[gaugeStyle("circularCapacity"), containerBackground("clear", "widget"), open]}>
        <Image systemName="airplane" />
      </Gauge>
    );
  }
  if (fam === "accessoryRectangular") {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[containerBackground("clear", "widget"), open]}>
        <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{p.title}</Text>
        <Text modifiers={[font({ size: 17, weight: "bold" }), monospacedDigit(), lineLimit(1), minimumScaleFactor(0.7)]}>{p.total}</Text>
        {p.goal ? <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{`${pct} · ${p.goal.label}`}</Text> : null}
      </VStack>
    );
  }
  return (
    <VStack alignment="leading" spacing={4} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: "topLeading" }), containerBackground(BG, "widget"), open]}>
      <HStack spacing={5}>
        <Image systemName="airplane" size={12} color={ACCENT} />
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(ACCENT), lineLimit(1)]}>{p.title}</Text>
      </HStack>
      <Spacer />
      <Text modifiers={[font({ size: fam === "systemSmall" ? 28 : 38, weight: "bold" }), monospacedDigit(), foregroundStyle("#FFFFFF"), lineLimit(1), minimumScaleFactor(0.5)]}>{p.total}</Text>
      <Text modifiers={[font({ size: 12 }), foregroundStyle(MUTED), lineLimit(1), minimumScaleFactor(0.8)]}>{p.sub}</Text>
      {p.goal ? <ProgressView value={p.goal.ratio} modifiers={[tint(ACCENT)]} /> : null}
      {p.goal ? (
        <HStack spacing={6}>
          <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle("#FFFFFF"), lineLimit(1)]}>{p.goal.label}</Text>
          <Spacer />
          <Text modifiers={[font({ size: 11 }), foregroundStyle(MUTED), lineLimit(1), minimumScaleFactor(0.7)]}>{fam === "systemSmall" ? pct : p.goal.left}</Text>
        </HStack>
      ) : null}
    </VStack>
  );
};

export default createWidget<TotalWidgetProps>("GeardownTotal", Total, { title: "Geardown", total: "—", sub: "" });
