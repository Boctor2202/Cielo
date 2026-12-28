import { HStack, Image, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

/** Home screen and Lock Screen widget: the next duty of the roster, and the one after. Texts come translated. */
export type DutyWidgetProps = {
  title: string;
  none: string;
  /** soonest first, two at most: "LFPO → LFMN", "Tue 29 · 05:40 UTC", start (ms) */
  duties: { label: string; when: string; at: number }[];
};

const Duty = (p: DutyWidgetProps, env: WidgetEnvironment) => {
  "widget";
  const BG = "#0A1626";
  const ACCENT = "#22C55E";
  const MUTED = "#93A6BC";
  const fam = env.widgetFamily;
  const next = p.duties[0];
  const then = p.duties[1];
  const open = widgetURL("geardown://roster");

  if (fam === "accessoryInline") return <Text modifiers={[open]}>{next ? `${next.label} · ${next.when}` : p.none}</Text>;
  if (fam === "accessoryRectangular") {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[containerBackground("clear", "widget"), open]}>
        <Text modifiers={[font({ size: 12 })]}>{p.title}</Text>
        <Text modifiers={[font({ size: 15, weight: "bold" }), lineLimit(1), minimumScaleFactor(0.7)]}>{next ? next.label : p.none}</Text>
        {next ? <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{next.when}</Text> : null}
      </VStack>
    );
  }
  return (
    <VStack alignment="leading" spacing={4} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: "topLeading" }), containerBackground(BG, "widget"), open]}>
      <HStack spacing={5}>
        <Image systemName="calendar" size={12} color={ACCENT} />
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(ACCENT), lineLimit(1)]}>{p.title}</Text>
      </HStack>
      <Spacer />
      <Text modifiers={[font({ size: fam === "systemSmall" ? 18 : 24, weight: "bold" }), foregroundStyle("#FFFFFF"), lineLimit(2), minimumScaleFactor(0.7)]}>{next ? next.label : p.none}</Text>
      {next ? <Text modifiers={[font({ size: 13 }), foregroundStyle(MUTED), lineLimit(1), minimumScaleFactor(0.8)]}>{next.when}</Text> : null}
      {next ? <Text date={new Date(next.at)} dateStyle="relative" modifiers={[font({ size: 13, weight: "semibold" }), foregroundStyle(ACCENT), lineLimit(1)]} /> : null}
      {then && fam !== "systemSmall" ? (
        <HStack spacing={8}>
          <Text modifiers={[font({ size: 12 }), foregroundStyle("#FFFFFF"), lineLimit(1)]}>{then.label}</Text>
          <Spacer />
          <Text modifiers={[font({ size: 12 }), foregroundStyle(MUTED), lineLimit(1)]}>{then.when}</Text>
        </HStack>
      ) : null}
    </VStack>
  );
};

export default createWidget<DutyWidgetProps>("GeardownDuty", Duty, { title: "Geardown", none: "—", duties: [] });
