import React from "react";
import { View } from "react-native";
import { formatDuration, type FtlMargin } from "@cielo/core";
import type { I18nKey } from "../i18n";
import { useTheme } from "../theme";
import { Txt, statusColor } from "./ui";

type T = (k: I18nKey, v?: Record<string, string | number>) => string;

/** "58:40 left", or by how much the limit is exceeded. */
export const marginText = (m: FtlMargin, t: T) => t(m.left < 0 ? "ftl.over" : "ftl.left", { m: formatDuration(Math.abs(m.left)) });

/** The limit closest to being reached, and the time left before it. */
export function NearestLimit({ m, t }: { m: FtlMargin; t: T }) {
  const c = useTheme();
  return (
    <View style={{ gap: 2 }}>
      <Txt variant="small">{t("ftl.nearest")} · {t(`dash.ftl.${m.key}` as I18nKey)}</Txt>
      <Txt mono style={{ fontSize: 26, fontWeight: "800" }} color={statusColor(c, m.level)}>{marginText(m, t)}</Txt>
    </View>
  );
}
