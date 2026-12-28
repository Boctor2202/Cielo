import { HStack, Image, Link, Spacer, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

/** Home screen and Lock Screen widget: straight to a new flight; medium: four shortcuts. */
export type QuickWidgetProps = { add: string; roster: string; stats: string; roger: string };

const Quick = (p: QuickWidgetProps, env: WidgetEnvironment) => {
  "widget";
  const BG = "#0A1626";
  const ACCENT = "#22C55E";
  const fam = env.widgetFamily;
  const open = widgetURL("geardown://flight/new");
  if (fam === "accessoryCircular") {
    return (
      <ZStack modifiers={[containerBackground("clear", "widget"), open]}>
        <Image systemName="airplane.circle.fill" size={44} />
      </ZStack>
    );
  }
  if (fam === "systemSmall") {
    return (
      <VStack alignment="leading" spacing={6} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: "topLeading" }), containerBackground(BG, "widget"), open]}>
        <Image systemName="plus.circle.fill" size={44} color={ACCENT} />
        <Spacer />
        <Text modifiers={[font({ size: 18, weight: "bold" }), foregroundStyle("#FFFFFF"), lineLimit(2), minimumScaleFactor(0.7)]}>{p.add}</Text>
      </VStack>
    );
  }
  const items = [
    { icon: "plus.circle.fill" as const, label: p.add, url: "geardown://flight/new" },
    { icon: "calendar" as const, label: p.roster, url: "geardown://roster" },
    { icon: "chart.bar.fill" as const, label: p.stats, url: "geardown://stats" },
    { icon: "bubble.left.fill" as const, label: p.roger, url: "geardown://roger" },
  ];
  return (
    <HStack spacing={8} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999 }), containerBackground(BG, "widget"), open]}>
      {items.map((x, i) => (
        <Link key={String(i)} destination={x.url}>
          <VStack spacing={8} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999 })]}>
            <Image systemName={x.icon} size={30} color={ACCENT} />
            <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle("#FFFFFF"), lineLimit(1), minimumScaleFactor(0.6)]}>{x.label}</Text>
          </VStack>
        </Link>
      ))}
    </HStack>
  );
};

export default createWidget<QuickWidgetProps>("GeardownQuick", Quick, { add: "New flight", roster: "Roster", stats: "Statistics", roger: "Roger" });
