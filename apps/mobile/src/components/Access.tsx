import React from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { MaxFeature } from "@cielo/core";
import { useApp } from "../state";
import { useTheme } from "../theme";
import { Button, Card, Screen, Txt } from "./ui";

/** Instead of a screen the plan does not include (Max), or when writing is off (no subscription). */
export function Paywall({ feature }: { feature?: MaxFeature }) {
  const { t, access } = useApp();
  const c = useTheme();
  const needsMax = !!feature && access.plan === "basic";
  return (
    <Screen>
      <Card style={{ alignItems: "center", gap: 12, paddingVertical: 28 }}>
        <Ionicons name={needsMax ? "sparkles-outline" : "lock-closed-outline"} size={28} color={c.accent} />
        <Txt variant="h2" style={{ textAlign: "center" }}>{needsMax ? t("access.maxTitle") : t("access.readOnlyTitle")}</Txt>
        <Txt variant="muted" style={{ textAlign: "center" }}>{needsMax ? t("access.maxText") : t("access.readOnlyText")}</Txt>
        <Button title={needsMax ? t("access.upgrade") : t("access.subscribe")} onPress={() => router.push("/subscription")} />
      </Card>
    </Screen>
  );
}

/** Renders the screen only when the plan includes the feature. */
export function Requires({ feature, children }: { feature: MaxFeature; children: React.ReactNode }) {
  const { access } = useApp();
  return access.has(feature) ? <>{children}</> : <Paywall feature={feature} />;
}

/** Demo days left, or read-only, at the top of the dashboard. */
export function AccessBanner() {
  const { t, access } = useApp();
  const c = useTheme();
  if (access.trial && access.daysLeft) {
    return (
      <Card onPress={() => router.push("/subscription")} style={{ paddingVertical: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Ionicons name="hourglass-outline" size={18} color={c.accent} />
          <View style={{ flex: 1, gap: 1 }}>
            <Txt style={{ fontWeight: "700", fontSize: 14 }}>{t("access.trialShort", { n: access.daysLeft })}</Txt>
            <Txt variant="small">{t("access.trialAfter")}</Txt>
          </View>
          <Ionicons name="chevron-forward" size={16} color={c.muted} />
        </View>
      </Card>
    );
  }
  if (access.demo && access.daysLeft) {
    return (
      <View style={{ borderRadius: 22, padding: 18, gap: 8, backgroundColor: "#11243A", borderWidth: 1, borderColor: "#1E3A33" }}>
        <Txt style={{ fontSize: 12.5, fontWeight: "800", letterSpacing: 1 }} color="#7EE2A3">{t("access.demoKicker", { n: access.daysLeft }).toUpperCase()}</Txt>
        <Txt style={{ fontSize: 21, fontWeight: "700", lineHeight: 26 }} color="#FFFFFF">{t("access.demoTitle")}</Txt>
        <Txt style={{ fontSize: 15, lineHeight: 21 }} color="#C9D6E3">{t("access.demoText")}</Txt>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: "/auth", params: { mode: "signup" } })}
          style={({ pressed }) => ({ marginTop: 8, height: 50, borderRadius: 14, backgroundColor: "#22C55E", alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}
        >
          <Txt style={{ fontSize: 17, fontWeight: "700" }} color="#0F1B2D">{t("access.createAccount")}</Txt>
        </Pressable>
        {/* a subscriber on a new phone lands here until they sign in */}
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push("/auth")} style={{ alignSelf: "center", paddingTop: 4 }}>
          <Txt style={{ fontSize: 15 }} color="#C9D6E3">
            {t("access.haveAccountQ")} <Txt style={{ fontSize: 15, fontWeight: "700" }} color="#FFFFFF">{t("dash.signIn")}</Txt>
          </Txt>
        </Pressable>
      </View>
    );
  }
  if (!access.canWrite) {
    return (
      <Card>
        <View style={{ gap: 8 }}>
          <Txt color={c.caution} style={{ fontWeight: "600" }}>{t("access.readOnlyTitle")}</Txt>
          <Txt variant="muted">{t("access.readOnlyBanner")}</Txt>
          <Button title={t("access.subscribe")} onPress={() => router.push("/subscription")} />
        </View>
      </Card>
    );
  }
  return null;
}
