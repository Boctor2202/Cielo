import { Coach } from "../coach";
import React, { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, Share, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { File, Paths } from "expo-file-system";
import Storage from "expo-sqlite/kv-store";
import { yearReview, yearReviewFragment } from "@cielo/core";
import { supabase } from "../auth";
import { API_URL } from "../api";
import { airports } from "../airports";
import { useApp } from "../state";
import { useTheme } from "../theme";
import { Button, Card, Row, Txt, tap } from "./ui";

const YEAR = 2026;
/** shown until the end of January, then the card goes away */
const UNTIL = Date.UTC(YEAR + 1, 1, 1);
const KEY = `gd-retro-${YEAR}-hidden`;

/** The pilot's year on video: the live reel from their logbook, and the file rendered by us when there is one. */
function useReel(on: boolean) {
  const { t, session, flights, pilot, locale } = useApp();
  const [urls, setUrls] = useState<{ video: string; cover: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const uid = session?.user?.id;
  const live = useMemo(() => {
    if (!on) return null;
    const r = yearReview(flights, YEAR, (c) => {
      const a = airports().get(c);
      return a ? [a.lat, a.lon] : undefined;
    }, { locale, name: pilot.fullName, country: (c) => airports().get(c)?.country, timezone: (c) => airports().get(c)?.timezone });
    return r ? `${API_URL}/retro/${YEAR}.html?play#${yearReviewFragment(r)}` : null;
  }, [on, flights, pilot.fullName, locale]);

  useEffect(() => {
    if (!on || !supabase || !uid) return;
    let live = true;
    void supabase.storage
      .from("retrospectives")
      .createSignedUrls([`${uid}/${YEAR}.mp4`, `${uid}/${YEAR}.jpg`], 7 * 24 * 3600)
      .then(({ data }) => {
        const [v, c] = data ?? [];
        if (!live) return;
        if (v?.signedUrl && c?.signedUrl) setUrls({ video: v.signedUrl, cover: c.signedUrl });
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [uid, on]);

  /** a signed link only lives for a while and the app can stay open for days: a fresh one each time it is used */
  const freshVideo = async () => {
    const { data } = await supabase!.storage.from("retrospectives").createSignedUrl(`${uid}/${YEAR}.mp4`, 3600);
    if (!data?.signedUrl) throw new Error("no link");
    return data.signedUrl;
  };
  const watch = async () => {
    tap();
    try {
      // the live reel, up to date with the logbook; the rendered video is the file to share
      if (live) await openLive(live);
      else await WebBrowser.openBrowserAsync(await freshVideo());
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
  return { live, urls, watch, share, busy };
}

/**
 * « Retrospective 2026 » on the Overview: the pilot's own year-in-review video, rendered by us and kept in their
 * folder of the private "retrospectives" bucket. Watch it (in-app browser) and share it (the share sheet saves it
 * to Photos or posts it to Instagram). A pilot without a rendered video but with flights in the year gets the same
 * reel played live from their own logbook (geardown.app/retro/, numbers in the URL fragment, never sent to a server).
 * Hidden or past January, it stays in the statistics (RetrospectiveRow).
 */
export function Retrospective() {
  const { t } = useApp();
  const [hidden, setHidden] = useState(() => {
    try {
      return Storage.getItemSync(KEY) === "1";
    } catch {
      return false;
    }
  });
  const shown = !hidden && Date.now() <= UNTIL;
  const { live, urls, watch, share, busy } = useReel(shown);
  const hide = () => {
    tap();
    try {
      Storage.setItemSync(KEY, "1");
    } catch {
      /* not kept */
    }
    setHidden(true);
    Alert.alert(t("retro.kicker"), t("retro.hidden"));
  };
  if (!shown) return null;
  if (!urls && live) return <LiveCard url={live} onHide={hide} />;
  if (!urls) return null;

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

/** The way back to the reel, always in the statistics: a line that plays it, with the file to share when there is one. */
export function RetrospectiveRow() {
  const { t } = useApp();
  const c = useTheme();
  const { live, urls, watch, share, busy } = useReel(true);
  if (!live && !urls) return null;
  return (
    <Card>
      <Row style={{ alignItems: "center", gap: 12 }}>
        <Pressable onPress={() => void watch()} accessibilityRole="button" style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="play" size={18} color={c.onAccent} style={{ marginLeft: 2 }} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt style={{ fontWeight: "700" }}>{t("retro.kicker")}</Txt>
            <Txt variant="small" color={c.muted}>{t("retro.title")}</Txt>
          </View>
        </Pressable>
        <Coach id="stats.retro">
          <Pressable onPress={() => (urls ? void share() : (tap(), void openLive(saveUrl(live!)).catch(() => Alert.alert(t("retro.error")))))} disabled={busy} hitSlop={8} accessibilityRole="button" accessibilityLabel={t(urls ? "retro.share" : "retro.save")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center", opacity: busy ? 0.4 : 1 }}>
            <Ionicons name={urls ? "share-outline" : "download-outline"} size={22} color={c.accent} />
          </Pressable>
        </Coach>
      </Row>
    </Card>
  );
}

/** The same page, which then makes the MP4 on the device and offers to save or share it. */
const saveUrl = (url: string) => url.replace("?play#", "?play&save#");

const openLive = (url: string) => WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN, controlsColor: "#22C55E", toolbarColor: "#030812" });

/** The reel played live from the pilot's own numbers, opened in the in-app browser. */
function LiveCard({ url, onHide }: { url: string; onHide: () => void }) {
  const { t } = useApp();
  const watch = () => {
    tap();
    void openLive(url).catch(() => Alert.alert(t("retro.error")));
  };
  const save = () => {
    tap();
    void openLive(saveUrl(url)).catch(() => Alert.alert(t("retro.error")));
  };
  return (
    <Card style={{ backgroundColor: "#07111F", borderWidth: 1, borderColor: "#22C55E55", gap: 12 }}>
      <Row style={{ alignItems: "center", gap: 14 }}>
        <Pressable onPress={watch} accessibilityLabel={t("retro.play")} style={{ width: 96, aspectRatio: 9 / 16, borderRadius: 12, overflow: "hidden", backgroundColor: "#0B1A2E", alignItems: "center", justifyContent: "center" }}>
          <Txt style={{ position: "absolute", top: 18, fontSize: 26, fontWeight: "800" }} color="#FFFFFF">{YEAR}</Txt>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "#22C55E", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="play" size={20} color="#07111F" style={{ marginLeft: 3 }} />
          </View>
        </Pressable>
        <View style={{ flex: 1, gap: 4 }}>
          <Row style={{ alignItems: "flex-start" }}>
            <Txt variant="small" style={{ flex: 1, fontWeight: "800", letterSpacing: 1.5, textTransform: "uppercase" }} color="#22C55E">{t("retro.kicker")}</Txt>
            <Pressable hitSlop={10} onPress={onHide} accessibilityLabel={t("retro.hide")}>
              <Ionicons name="close" size={18} color="#93A6BC" />
            </Pressable>
          </Row>
          <Txt variant="h2" color="#FFFFFF">{t("retro.title")}</Txt>
          <Txt variant="small" color="#B9C8D8">{t("retro.textLive")}</Txt>
        </View>
      </Row>
      <Row style={{ gap: 8 }}>
        <Button small title={t("retro.play")} onPress={watch} style={{ flex: 1 }} />
        <Button small kind="secondary" title={t("retro.save")} onPress={save} style={{ flex: 1 }} />
      </Row>
    </Card>
  );
}
