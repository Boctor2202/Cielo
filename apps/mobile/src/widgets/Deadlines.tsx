import { HStack, Image, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

/** Home screen and Lock Screen widget: the next deadlines (licences, medical, recency). Texts come translated. */
export type DeadlinesWidgetProps = {
  title: string;
  none: string;
  /** soonest first, three at most */
  dues: { label: string; when: string; level: "ok" | "soon" | "late" }[];
};

const Deadlines = (p: DeadlinesWidgetProps, env: WidgetEnvironment) => {
  "widget";
  const BG = "#0A1626";
  const ACCENT = "#22C55E";
  const COLORS = { ok: "#93A6BC", soon: "#FBBF24", late: "#F87171" };
  const fam = env.widgetFamily;
  const first = p.dues[0];
  const open = widgetURL("geardown://documents");

  if (fam === "accessoryRectangular") {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[containerBackground("clear", "widget"), open]}>
        <Text modifiers={[font({ size: 12 })]}>{p.title}</Text>
        <Text modifiers={[font({ size: 15, weight: "bold" }), lineLimit(1), minimumScaleFactor(0.7)]}>{first ? first.label : p.none}</Text>
        {first ? <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{first.when}</Text> : null}
      </VStack>
    );
  }
  const small = fam === "systemSmall";
  return (
    <VStack alignment="leading" spacing={6} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: "topLeading" }), containerBackground(BG, "widget"), open]}>
      <HStack spacing={5}>
        <Image systemName="checkmark.seal" size={12} color={ACCENT} />
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(ACCENT), lineLimit(1)]}>{p.title}</Text>
      </HStack>
      <Spacer />
      {first ? null : <Text modifiers={[font({ size: 14 }), foregroundStyle("#FFFFFF")]}>{p.none}</Text>}
      {small && first ? <Text modifiers={[font({ size: 17, weight: "bold" }), foregroundStyle("#FFFFFF"), lineLimit(2), minimumScaleFactor(0.7)]}>{first.label}</Text> : null}
      {small && first ? <Text modifiers={[font({ size: 14, weight: "semibold" }), foregroundStyle(COLORS[first.level]), lineLimit(1), minimumScaleFactor(0.7)]}>{first.when}</Text> : null}
      {small
        ? null
        : p.dues.map((d, i) => (
            <HStack key={String(i)} spacing={8}>
              <Text modifiers={[font({ size: 14, weight: "semibold" }), foregroundStyle("#FFFFFF"), lineLimit(1)]}>{d.label}</Text>
              <Spacer />
              <Text modifiers={[font({ size: 13 }), foregroundStyle(COLORS[d.level]), lineLimit(1)]}>{d.when}</Text>
            </HStack>
          ))}
    </VStack>
  );
};

export default createWidget<DeadlinesWidgetProps>("GeardownDeadlines", Deadlines, { title: "Geardown", none: "—", dues: [] });
