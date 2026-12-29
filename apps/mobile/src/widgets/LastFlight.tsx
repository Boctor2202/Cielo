import { HStack, Image, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, monospacedDigit, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

/** Home screen widget: the flight logged last. */
export type LastFlightWidgetProps = {
  title: string;
  none: string;
  /** airports, block time, "27 Dec 2026", "A320 · F-HGDN", app link of the flight */
  flight?: { dep: string; arr: string; time: string; date: string; aircraft: string; url: string };
};

const LastFlight = (p: LastFlightWidgetProps, env: WidgetEnvironment) => {
  "widget";
  const BG = "#0A1626";
  const ACCENT = "#22C55E";
  const MUTED = "#93A6BC";
  const f = p.flight;
  const open = widgetURL(f ? f.url : "geardown://logbook");
  const small = env.widgetFamily === "systemSmall";
  return (
    <VStack alignment="leading" spacing={4} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: "topLeading" }), containerBackground(BG, "widget"), open]}>
      <HStack spacing={5}>
        <Image systemName="airplane.departure" size={12} color={ACCENT} />
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(ACCENT), lineLimit(1)]}>{p.title}</Text>
      </HStack>
      <Spacer />
      {f ? (
        <HStack spacing={small ? 5 : 12}>
          <Text modifiers={[font({ size: small ? 19 : 30, weight: "bold" }), monospacedDigit(), foregroundStyle("#FFFFFF"), lineLimit(1), minimumScaleFactor(0.5)]}>{f.dep}</Text>
          <Image systemName="arrow.right" size={small ? 11 : 16} color={ACCENT} />
          <Text modifiers={[font({ size: small ? 19 : 30, weight: "bold" }), monospacedDigit(), foregroundStyle("#FFFFFF"), lineLimit(1), minimumScaleFactor(0.5)]}>{f.arr}</Text>
        </HStack>
      ) : (
        <Text modifiers={[font({ size: 14 }), foregroundStyle("#FFFFFF"), lineLimit(2)]}>{p.none}</Text>
      )}
      {f ? <Text modifiers={[font({ size: small ? 16 : 18, weight: "semibold" }), monospacedDigit(), foregroundStyle(ACCENT), lineLimit(1)]}>{f.time}</Text> : null}
      {f ? <Text modifiers={[font({ size: 12 }), foregroundStyle(MUTED), lineLimit(1), minimumScaleFactor(0.7)]}>{small ? f.date : `${f.date} · ${f.aircraft}`}</Text> : null}
      {f && small ? <Text modifiers={[font({ size: 11 }), foregroundStyle(MUTED), lineLimit(1), minimumScaleFactor(0.7)]}>{f.aircraft}</Text> : null}
    </VStack>
  );
};

export default createWidget<LastFlightWidgetProps>("GeardownLastFlight", LastFlight, { title: "Geardown", none: "—" });
