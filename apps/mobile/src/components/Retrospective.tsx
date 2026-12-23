import React, { useEffect, useState } from "react";
import { Alert, Pressable, Share, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { File, Paths } from "expo-file-system";
import Storage from "expo-sqlite/kv-store";
import { supabase } from "../auth";
import { useApp } from "../state";
import { Button, Card, Row, Txt, tap } from "./ui";

const YEAR = 2026;
/** shown until the end of January, then the card goes away */
const UNTIL = Date.UTC(YEAR + 1, 1, 1);
const KEY = `gd-retro-${YEAR}-hidden`;

/**
 * « Retrospective 2026 » on the Overview: the pilot's own year-in-review video, rendered by us and kept in their
 * folder of the private "retrospectives" bucket. Watch it (in-app browser) and share it (the share sheet saves it
 * to Photos or posts it to Instagram). Nothing shows when the pilot has no video.
 */
export function Retrospective() {
  const { t, session } = useApp();
  const [urls, setUrls] = useState<{ video: string; cover: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const uid = session?.user?.id;

  useEffect(() => {
    if (!supabase || !uid || Date.now() > UNTIL) return;
    try {
      if (Storage.getItemSync(KEY) === "1") return;
    } catch {
      /* shown */
    }
    let live = true;
    void supabase.storage
      .from("retrospectives")
      .createSignedUrls([`${uid}/${YEAR}.mp4`, `${uid}/${YEAR}.jpg`], 7 * 24 * 3600)
      .then(({ data }) => {
        const [v, c] = data ?? [];
        if (live && v?.signedUrl && c?.signedUrl) setUrls({ video: v.signedUrl, cover: c.signedUrl });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [uid]);
  if (!urls) return null;

  /** a signed link only lives for a while and the app can stay open for days: a fresh one each time it is used */
  const freshVideo = async () => {
    const { data } = await supabase!.storage.from("retrospectives").createSignedUrl(`${uid}/${YEAR}.mp4`, 3600);
    if (!data?.signedUrl) throw new Error("no link");
    return data.signedUrl;
  };
  const watch = async () => {
    tap();
    try {
      await WebBrowser.openBrowserAsync(await freshVideo());
    } catch {
      Alert.alert(t("retro.error"));
    }
  };

  const share = async () => {
    tap();
    setBusy(true);
    try {
      const file = new File(Paths.cache, `geardown-${YEAR}.mp4`);
      if (file.exists) file.delete();
      await File.downloadFileAsync(await freshVideo(), file, { idempotent: true });
      await Share.share({ url: file.uri });
    } catch {
      Alert.alert(t("retro.error"));
    } finally {
      setBusy(false);
    }
  };
  const hide = () => {
    tap();
    try {
      Storage.setItemSync(KEY, "1");
    } catch {
      /* not kept */
    }
    setUrls(null);
  };

  return (
    <Card style={{ backgroundColor: "#07111F", borderWidth: 1, borderColor: "#22C55E55", gap: 12 }}>
      <Row style={{ alignItems: "center", gap: 14 }}>
        <Pressable onPress={() => void watch()} accessibilityLabel={t("retro.play")} style={{ width: 96, aspectRatio: 9 / 16, borderRadius: 12, overflow: "hidden", backgroundColor: "#000" }}>
          <Image source={{ uri: urls.cover }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
          <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#22C55E", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="play" size={20} color="#07111F" style={{ marginLeft: 3 }} />
            </View>
          </View>
        </Pressable>
        <View style={{ flex: 1, gap: 4 }}>
          <Row style={{ alignItems: "flex-start" }}>
            <Txt variant="small" style={{ flex: 1, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase" }} color="#22C55E">{t("retro.kicker")}</Txt>
            <Pressable hitSlop={10} onPress={hide} accessibilityLabel={t("retro.hide")}>
              <Ionicons name="close" size={18} color="#93A6BC" />
            </Pressable>
          </Row>
          <Txt variant="h2" color="#FFFFFF">{t("retro.title")}</Txt>
          <Txt variant="small" color="#B9C8D8">{t("retro.text")}</Txt>
        </View>
      </Row>
      <Row style={{ gap: 8 }}>
        <Button small title={t("retro.share")} onPress={() => void share()} loading={busy} style={{ flex: 1 }} />
        <Button small kind="secondary" title={t("retro.play")} onPress={() => void watch()} style={{ flex: 1 }} />
      </Row>
    </Card>
  );
}
