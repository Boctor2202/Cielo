import React, { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { api } from "../api";
import { useApp } from "../state";
import { useTheme } from "../theme";
import { Row, Txt, tap } from "./ui";

type Frequency = { type: string; description: string; mhz: string };
type RadioData = { icao: string; frequencies: Frequency[]; liveatc: string };
const cache = new Map<string, Promise<RadioData | null>>();
/** Frequency types with a name in the pilot's language (the rest show as written). */
const NAMED = new Set(["ACC", "AFIS", "APP", "ARR", "ASOS", "ATF", "ATIS", "AWOS", "A_D", "A_G", "CLD", "CNTR", "CTAF", "DEL", "DEP", "DIR", "FSS", "GND", "INFO", "MISC", "OPS", "PFLT", "PTD", "RADIO", "RDO", "RDR", "TWR", "UNIC"]);
/** What a line says: the station's own name when the file gives one, else the type in words. */
const radioLabel = (f: Frequency, typeName: (k: string) => string) => {
  const k = f.type.replace("/", "_");
  const d = f.description.trim();
  if (d && d.toUpperCase() !== f.type && d.toUpperCase() !== k) return d;
  return NAMED.has(k) ? typeName(k) : d || f.type;
};

function fetchRadio(icao: string) {
  let p = cache.get(icao);
  if (!p) {
    p = api<RadioData>(`/api/radio?icao=${icao}`).catch(() => null);
    cache.set(icao, p);
  }
  return p;
}

/** The aerodrome's frequencies (ATIS first) and a button to listen on LiveATC (their app or site, their terms). */
export function AirportRadio({ icao, compact }: { icao: string; compact?: boolean }) {
  const { t } = useApp();
  const c = useTheme();
  const [d, setD] = useState<RadioData | null | undefined>(undefined);
  const [all, setAll] = useState(false);
  useEffect(() => {
    let alive = true;
    setD(undefined);
    setAll(false);
    void fetchRadio(icao).then((x) => alive && setD(x));
    return () => {
      alive = false;
    };
  }, [icao]);
  if (d === undefined) return <ActivityIndicator color={c.accent} />;
  const list = d?.frequencies ?? [];
  const max = compact ? 3 : 8;
  const shown = all ? list : list.slice(0, max);
  return (
    <View style={{ gap: 8 }}>
      {list.length ? (
        <View style={{ gap: 4 }}>
          {shown.map((f, i) => (
            <Row key={`${f.type}-${f.mhz}-${i}`} gap={10} style={{ alignItems: "center" }}>
              <Txt mono variant="small" style={{ width: 46, fontWeight: "700" }}>{f.type}</Txt>
              <Txt numberOfLines={1} style={{ flex: 1, fontSize: 14 }}>{radioLabel(f, (k) => t(`radio.t.${k}` as "radio.t.TWR"))}</Txt>
              <Txt mono style={{ fontWeight: "700", fontSize: 14 }}>{f.mhz}</Txt>
            </Row>
          ))}
          {list.length > max && !all ? (
            <Pressable onPress={() => (tap(), setAll(true))} hitSlop={6}>
              <Txt variant="small" color={c.accent} style={{ fontWeight: "700" }}>{t("radio.more", { n: list.length - max })}</Txt>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <Txt variant="small">{t("radio.none", { icao })}</Txt>
      )}
      <Pressable
        onPress={() => (tap(), void Linking.openURL(d?.liveatc ?? `https://www.liveatc.net/search/?icao=${icao}`))}
        accessibilityRole="link"
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: c.accent + "66", backgroundColor: c.accent + "1a" }}
      >
        <Ionicons name="headset-outline" size={16} color={c.accent} />
        <Txt style={{ fontWeight: "700", fontSize: 14 }} color={c.accent}>{t("radio.listen")}</Txt>
        <Ionicons name="open-outline" size={13} color={c.accent} />
      </Pressable>
      {!compact ? <Txt variant="small" style={{ fontSize: 11 }}>{t("radio.note")}</Txt> : null}
    </View>
  );
}
