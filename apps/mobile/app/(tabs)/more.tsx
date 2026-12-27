import React from "react";
import { Alert, Linking } from "react-native";
import { getSyncStatus } from "../../src/syncStatus";
import { router } from "expo-router";
import Constants from "expo-constants";
import Ionicons from "@expo/vector-icons/Ionicons";
import { MenuGroup, MenuRow, Screen, Txt } from "../../src/components/ui";
import { useCrewInbox } from "../../src/crew";
import { runningVersion } from "../../src/updates";
import { useRogerStatus } from "../../src/roger";
import { isCloudEnabled } from "../../src/auth";
import { useApp } from "../../src/state";
import { coachUi } from "@cielo/core";
import { Coach, setNewsOff, stopCoach, useCoach, useNewsOff } from "../../src/coach";
import { useTheme } from "../../src/theme";

const to = (s: string) => ({ pathname: "/settings", params: { s } }) as never;

/**
 * The Account tab, sorted: the account itself, the pilot, the logbook, the settings, help, data. Each row opens its
 * own page (the settings were all piled on this one before).
 */
export default function More() {
  const app = useApp();
  const { t, session, locale } = app;
  const coach = useCoach();
  const newsOff = useNewsOff();
  // signing out clears the phone: say so, and warn when changes have not reached the server yet
  const confirmSignOut = () => {
    const pending = getSyncStatus().pending;
    Alert.alert(t("more.signOut"), pending ? t("more.signOutPending", { n: pending }) : t("more.signOutBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("more.signOut"), style: pending ? "destructive" : "default", onPress: () => void app.signOut().catch((e: unknown) => Alert.alert(t("common.error"), e instanceof Error ? e.message : String(e))) },
    ]);
  };
  const c = useTheme();
  const crewInbox = useCrewInbox();
  const [rogerStatus] = useRogerStatus(session?.access_token);

  return (
    <Screen columns>
      <MenuGroup title={t("more.g.account")}>
        {isCloudEnabled && session ? (
          <MenuRow icon={<Ionicons name="person-circle" size={17} color="#fff" />} color="#8E8E93" label={session.user.email ?? t("account.title")} onPress={() => router.push("/account")} />
        ) : (
          <MenuRow icon={<Ionicons name="log-in" size={17} color="#fff" />} color="#8E8E93" label={t("more.signIn")} value={t("more.localMode")} onPress={() => (isCloudEnabled ? router.push("/auth") : undefined)} />
        )}
        <MenuRow icon={<Ionicons name="card" size={17} color="#fff" />} color="#FFD60A" label={t("more.subscription")} onPress={() => router.push("/subscription")} />
        {isCloudEnabled && session ? <MenuRow icon={<Ionicons name="log-out" size={17} color="#fff" />} color="#636366" label={t("more.signOut")} onPress={confirmSignOut} /> : null}
      </MenuGroup>

      <MenuGroup title={t("more.g.pilot")}>
        <MenuRow icon={<Ionicons name="person" size={17} color="#fff" />} color="#0A84FF" label={t("more.openProfile")} onPress={() => router.navigate("/profile")} />
        <MenuRow icon={<Ionicons name="ribbon" size={17} color="#fff" />} color="#FF9F0A" label={t("more.documents")} onPress={() => router.navigate("/documents")} />
        <MenuRow icon={<Ionicons name="create-outline" size={17} color="#fff" />} color="#64D2FF" label={t("more.endorsements")} onPress={() => router.push("/endorsements")} />
        <MenuRow icon={<Ionicons name="create" size={17} color="#fff" />} color="#30B0C7" label={t("crew.menu")} value={crewInbox ? String(crewInbox) : undefined} onPress={() => router.navigate("/crew")} />
        <MenuRow icon={<Ionicons name="notifications" size={17} color="#fff" />} color="#FF3B30" label={t("more.reminders")} onPress={() => router.navigate("/reminders")} />
      </MenuGroup>

      <MenuGroup title={t("more.g.logbook")}>
        <MenuRow icon={<Ionicons name="download" size={17} color="#fff" />} color="#22C55E" label={t("uimp.title")} value={t("more.importKinds")} onPress={() => router.push("/import" as never)} />
        <MenuRow icon={<Ionicons name="share-outline" size={17} color="#fff" />} color="#FF9F0A" label={t("more.export")} onPress={() => router.push(to("export"))} />
        <MenuRow icon={<Ionicons name="airplane" size={17} color="#fff" />} color="#5E5CE6" label={t("more.aircraft")} onPress={() => router.navigate("/aircraft")} />
        <MenuRow icon={<Ionicons name="funnel" size={17} color="#fff" />} color="#0A84FF" label={t("more.reports")} onPress={() => router.navigate("/reports")} />
        <MenuRow icon={<Ionicons name="checkmark-done" size={17} color="#fff" />} color="#34C759" label={t("more.audit")} onPress={() => router.navigate("/audit")} />
        <MenuRow icon={<Ionicons name="albums" size={17} color="#fff" />} color="#BF5AF2" label={t("more.opening")} onPress={() => router.navigate("/opening")} />
        <MenuRow icon={<Ionicons name="document-text" size={17} color="#fff" />} color="#5856D6" label={t("more.r8710")} onPress={() => router.push("/report8710")} />
      </MenuGroup>

      <MenuGroup title={t("more.g.settings")}>
        <MenuRow icon={<Ionicons name="options" size={17} color="#fff" />} color="#0A84FF" label={t("more.entry")} onPress={() => router.push(to("entry"))} />
        <MenuRow icon={<Ionicons name="color-palette" size={17} color="#fff" />} color="#BF5AF2" label={t("more.display")} onPress={() => router.push(to("display"))} />
        {rogerStatus?.enabled ? (
          <MenuRow icon={<Ionicons name="mic" size={17} color="#fff" />} color="#FF375F" label={t("more.roger")} onPress={() => router.push(to("roger"))} />
        ) : null}
      </MenuGroup>

      <MenuGroup title={t("more.g.help")}>
        {coach.allowed ? (
          <Coach id="coach.setting">
            <MenuRow icon={<Ionicons name="school" size={17} color="#fff" />} color="#0A84FF" label={coachUi("setting", locale)} value={coachUi(coach.on ? "on" : "off", locale)} onPress={() => (coach.on ? stopCoach() : coach.start())} />
          </Coach>
        ) : null}
        {coach.allowed ? (
          <MenuRow icon={<Ionicons name="sparkles" size={17} color="#fff" />} color="#BF5AF2" label={coachUi("newsSetting", locale)} value={coachUi(newsOff ? "off" : "on", locale)} onPress={() => setNewsOff(!newsOff)} />
        ) : null}
        <MenuRow icon={<Ionicons name="chatbubble-ellipses" size={17} color="#fff" />} color="#34C759" label={t("report.title")} onPress={() => router.push(to("feedback"))} />
        {/* the App Store's own review page (a link, not a custom rating prompt) */}
        <MenuRow icon={<Ionicons name="star" size={17} color="#fff" />} color="#FF9F0A" label={t("more.rateApp")} onPress={() => void Linking.openURL("https://apps.apple.com/app/id6835045024?action=write-review")} />
        <MenuRow icon={<Ionicons name="shield-checkmark" size={17} color="#fff" />} color="#8E8E93" label={t("more.privacy")} onPress={() => router.push(to("data"))} />
      </MenuGroup>

      <MenuGroup title={t("more.g.follow")}>
        <MenuRow icon={<Ionicons name="logo-linkedin" size={17} color="#fff" />} color="#0A66C2" label="LinkedIn" onPress={() => void Linking.openURL("https://www.linkedin.com/company/geardown/")} />
        <MenuRow icon={<Ionicons name="logo-instagram" size={17} color="#fff" />} color="#E1306C" label="Instagram" onPress={() => void Linking.openURL("https://www.instagram.com/geardown_app/")} />
      </MenuGroup>

      <Txt variant="small" style={{ textAlign: "center" }} color={c.muted}>
        Geardown · {t("more.version", { v: Constants.expoConfig?.version ?? "0.0.0" })}
        {"\n"}
        {runningVersion()}
      </Txt>
    </Screen>
  );
}
