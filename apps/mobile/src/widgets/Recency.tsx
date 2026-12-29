import { Gauge, HStack, Image, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, frame, gaugeStyle, lineLimit, minimumScaleFactor, monospacedDigit, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

/** Home screen and Lock Screen widget: takeoffs and landings of the last 90 days, and until when they count. */
export type RecencyWidgetProps = {
  title: string;
  /** passengers first, then night: "3/3", "until 14 Mar", days left */
  rows: { label: string; count: string; when: string; ratio: number; level: "ok" | "soon" | "late" }[];
};

const Recency = (p: RecencyWidgetProps, env: WidgetEnvironment) => {
  "widget";
  const BG = "#0A1626";
  const ACCENT = "#22C55E";
  const MUTED = "#93A6BC";
  const COLORS = { ok: "#22C55E", soon: "#FBBF24", late: "#F87171" };
  const fam = env.widgetFamily;
  const first = p.rows[0];
  const open = widgetURL("geardown://currency");

  if (fam === "accessoryCircular") {
    return (
      <Gauge value={first ? first.ratio : 0} currentValueLabel={<Text>{first ? first.count : "—"}</Text>} modifiers={[gaugeStyle("circularCapacity"), containerBackground("clear", "widget"), open]}>
        <Image systemName="airplane.arrival" />
      </Gauge>
    );
  }
  if (fam === "accessoryRectangular") {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[containerBackground("clear", "widget"), open]}>
        <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{p.title}</Text>
        <Text modifiers={[font({ size: 15, weight: "bold" }), lineLimit(1), minimumScaleFactor(0.7)]}>{first ? `${first.label} ${first.count}` : "—"}</Text>
        {first ? <Text modifiers={[font({ size: 12 }), lineLimit(1), minimumScaleFactor(0.8)]}>{first.when}</Text> : null}
      </VStack>
    );
  }
  const small = fam === "systemSmall";
  return (
    <VStack alignment="leading" spacing={small ? 3 : 6} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: "topLeading" }), containerBackground(BG, "widget"), open]}>
      <HStack spacing={5}>
        <Image systemName="airplane.arrival" size={12} color={ACCENT} />
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(ACCENT), lineLimit(1)]}>{p.title}</Text>
      </HStack>
      <Spacer />
      {small && first ? <Text modifiers={[font({ size: 30, weight: "bold" }), monospacedDigit(), foregroundStyle(COLORS[first.level]), lineLimit(1)]}>{first.count}</Text> : null}
      {small && first ? <Text modifiers={[font({ size: 14, weight: "semibold" }), foregroundStyle("#FFFFFF"), lineLimit(1), minimumScaleFactor(0.7)]}>{first.label}</Text> : null}
      {small && first ? <Text modifiers={[font({ size: 12 }), foregroundStyle(MUTED), lineLimit(2), minimumScaleFactor(0.8)]}>{first.when}</Text> : null}
      {small
        ? null
        : p.rows.map((r, i) => (
            <HStack key={String(i)} spacing={10}>
              <Text modifiers={[font({ size: 20, weight: "bold" }), monospacedDigit(), foregroundStyle(COLORS[r.level]), lineLimit(1)]}>{r.count}</Text>
              <Text modifiers={[font({ size: 14, weight: "semibold" }), foregroundStyle("#FFFFFF"), lineLimit(1)]}>{r.label}</Text>
              <Spacer />
              <Text modifiers={[font({ size: 12 }), foregroundStyle(MUTED), lineLimit(1), minimumScaleFactor(0.8)]}>{r.when}</Text>
            </HStack>
          ))}
    </VStack>
  );
};

export default createWidget<RecencyWidgetProps>("GeardownRecency", Recency, { title: "Geardown", rows: [] });
