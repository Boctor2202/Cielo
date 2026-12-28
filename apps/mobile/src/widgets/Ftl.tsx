import { Gauge, HStack, Image, ProgressView, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle, frame, gaugeStyle, lineLimit, minimumScaleFactor, tint, widgetURL } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

/** Home screen and Lock Screen widget: the time left under the cumulative flight and duty limits, nearest first. */
export type FtlWidgetProps = {
  title: string;
  /** shown without any limit (no scheme, or the plan does not include it) */
  none: string;
  /** "Indicative" */
  note: string;
  /** nearest limit first, three at most: "Flight 28 d", "23:40 left", share used 0 to 1 */
  rows: { label: string; left: string; ratio: number; level: "ok" | "warning" | "error" }[];
};

const Ftl = (p: FtlWidgetProps, env: WidgetEnvironment) => {
  "widget";
  const BG = "#0A1626";
  const ACCENT = "#22C55E";
  const MUTED = "#93A6BC";
  const COLORS = { ok: "#22C55E", warning: "#FBBF24", error: "#F87171" };
  const fam = env.widgetFamily;
  const first = p.rows[0];
  const open = widgetURL("geardown://ftl");

  if (fam === "accessoryCircular") {
    return (
      <Gauge value={first ? first.ratio : 0} currentValueLabel={<Text>{first ? `${Math.floor(first.ratio * 100)}%` : "—"}</Text>} modifiers={[gaugeStyle("circularCapacity"), containerBackground("clear", "widget"), open]}>
        <Text>FTL</Text>
      </Gauge>
    );
  }
  if (fam === "accessoryRectangular") {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[containerBackground("clear", "widget"), open]}>
        <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{first ? first.label : p.title}</Text>
        <Text modifiers={[font({ size: 15, weight: "bold" }), lineLimit(1), minimumScaleFactor(0.7)]}>{first ? first.left : p.none}</Text>
        <Text modifiers={[font({ size: 11 }), lineLimit(1)]}>{p.note}</Text>
      </VStack>
    );
  }
  const small = fam === "systemSmall";
  return (
    <VStack alignment="leading" spacing={small ? 4 : 3} modifiers={[frame({ maxWidth: 9999, maxHeight: 9999, alignment: "topLeading" }), containerBackground(BG, "widget"), open]}>
      <HStack spacing={5}>
        <Image systemName="gauge" size={12} color={ACCENT} />
        <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle(ACCENT), lineLimit(1)]}>{p.title}</Text>
      </HStack>
      <Spacer />
      {first ? null : <Text modifiers={[font({ size: 14 }), foregroundStyle("#FFFFFF"), lineLimit(2)]}>{p.none}</Text>}
      {small && first ? <Text modifiers={[font({ size: 20, weight: "bold" }), foregroundStyle(COLORS[first.level]), lineLimit(1), minimumScaleFactor(0.6)]}>{first.left}</Text> : null}
      {small && first ? <Text modifiers={[font({ size: 12 }), foregroundStyle("#FFFFFF"), lineLimit(1), minimumScaleFactor(0.7)]}>{first.label}</Text> : null}
      {small && first ? <ProgressView value={first.ratio} modifiers={[tint(COLORS[first.level])]} /> : null}
      {small
        ? null
        : p.rows.map((r, i) => (
            <VStack key={String(i)} alignment="leading" spacing={2}>
              <HStack spacing={8}>
                <Text modifiers={[font({ size: 12, weight: "semibold" }), foregroundStyle("#FFFFFF"), lineLimit(1)]}>{r.label}</Text>
                <Spacer />
                <Text modifiers={[font({ size: 12 }), foregroundStyle(COLORS[r.level]), lineLimit(1)]}>{r.left}</Text>
              </HStack>
              <ProgressView value={r.ratio} modifiers={[tint(COLORS[r.level])]} />
            </VStack>
          ))}
      <Text modifiers={[font({ size: 9 }), foregroundStyle(MUTED), lineLimit(1)]}>{p.note}</Text>
    </VStack>
  );
};

export default createWidget<FtlWidgetProps>("GeardownFtl", Ftl, { title: "Geardown", none: "—", note: "", rows: [] });
