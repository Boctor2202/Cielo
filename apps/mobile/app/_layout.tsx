import "../src/polyfills";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from "expo-router";
import { BackButton } from "../src/components/BackButton";
import { GainsSheet } from "../src/components/GainsSheet";
import { OperatorBackfill } from "../src/components/OperatorBackfill";
import * as Notifications from "expo-notifications";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider, useApp, useBootError } from "../src/state";
import { applyThemePref, loadThemePref } from "../src/appearance";
import { useTheme } from "../src/theme";
import { WidgetSync } from "../src/widgets/sync";
import { CrewInboxWatcher } from "../src/crewWatcher";
import { Backdrop, KeyboardDoneBar, Txt } from "../src/components/ui";
import { glass } from "../src/theme";
import { LAUNCH_BG, SplashOverlay } from "../src/components/Splash";
import { ThreeGreensO } from "../src/components/Logo";
import { TrialPill } from "../src/components/TrialPill";
import { launchReady, markShown } from "../src/updates";
import { LogReminderSync } from "../src/logReminders";
import { PrebriefReminderSync } from "../src/prebriefReminders";
import { SleepReminderSync } from "../src/sleepReminders";

SplashScreen.preventAutoHideAsync().catch(() => undefined);
// a newer update is fetched during the opening screen and applied at once (`launchReady`, started on import)
// dark by default; applied before the first render so the app never flashes light
applyThemePref(loadThemePref());

function Boot() {
  const c = useTheme();
  const error = useBootError();
  // the system's launch image covers this screen: it goes away only to show what went wrong
  useEffect(() => {
    if (error) SplashScreen.hideAsync().catch(() => undefined);
  }, [error]);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: error ? c.bg : LAUNCH_BG, padding: 24 }}>
      {error ? <Txt color={c.warning}>{error.message}</Txt> : null}
    </View>
  );
}

function Navigator() {
  const { t } = useApp();
  const c = useTheme();
  // the system's launch image stays up until the update check is over: a restart on a new update then happens under it,
  // never after the app has shown (which looked like a second opening screen). Then the opening plays, from its first image
  const [opening, setOpening] = useState(false);
  const painted = useRef<() => void>(() => undefined);
  useEffect(() => {
    // its first image is the same as the system's: wait for it to be there, or the mark would blink
    const first = new Promise<void>((res) => {
      painted.current = res;
      setTimeout(res, 900);
    });
    void Promise.all([launchReady, first]).then(() => {
      markShown();
      SplashScreen.hideAsync().catch(() => undefined).finally(() => setOpening(true));
    });
  }, []);
  // a tap on an expiry reminder opens the document it is about (also when it launched the app)
  useEffect(() => {
    const open = (r: Notifications.NotificationResponse | null) => {
      const data = r?.notification.request.content.data as { licenseId?: string; route?: string; rosterEventId?: string } | undefined;
      if (data?.licenseId) router.push({ pathname: "/document/[id]", params: { id: data.licenseId } });
      // "flight over, log it?": the form filled from the roster
      else if (data?.rosterEventId) router.push({ pathname: "/flight/[id]", params: { id: "new", rosterEventId: data.rosterEventId } });
      else if (data?.route === "/crew") router.navigate("/crew");
      // the Prébriefing reminders (the evening before, 2 hours before report)
      else if (data?.route === "/prebriefing") router.navigate("/prebriefing");
      // the sleep reminders on layovers (bedtime, nap)
      else if (data?.route === "/sleep") router.navigate("/sleep");
    };
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
  const base = c.scheme === "dark" ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    // transparent: the photo backdrop shows through every screen, as on the web app
    colors: { ...base.colors, primary: c.accent, background: "transparent", card: glass(c).strong, text: c.text, border: "transparent" },
  };
  return (
    <ThemeProvider value={theme}>
      <StatusBar style={c.scheme === "dark" ? "light" : "dark"} />
      <Backdrop />
      <WidgetSync />
      <OperatorBackfill />
      <CrewInboxWatcher />
      <LogReminderSync />
      <PrebriefReminderSync />
      <SleepReminderSync />
      <KeyboardDoneBar label={t("common.ok")} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: glass(c).strong },
          headerTintColor: c.text,
          headerTitleStyle: { fontWeight: "600" },
          headerShadowVisible: false,
          // our round chevron instead of the system one (which showed the "(tabs)" group name as its title)
          headerBackVisible: false,
          headerBackButtonDisplayMode: "minimal",
          headerLeft: ({ canGoBack }) => (canGoBack ? <BackButton /> : null),
          contentStyle: { backgroundColor: "transparent" },
          // the lit "O" of the logo on every page opened over the tabs (a screen's own button replaces it)
          headerRight: () => (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <TrialPill />
              <ThreeGreensO size={22} color={c.text} />
            </View>
          ),
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="flight/[id]" options={{ contentStyle: { backgroundColor: c.bg }, title: t("flight.new"), presentation: "modal" }} />
        <Stack.Screen name="document/[id]" options={{ contentStyle: { backgroundColor: c.bg }, title: t("docs.new"), presentation: "modal" }} />
        <Stack.Screen name="roster/[id]" options={{ contentStyle: { backgroundColor: c.bg }, title: t("roster.addEvent"), presentation: "modal" }} />
        <Stack.Screen name="aircraft/[id]" options={{ contentStyle: { backgroundColor: c.bg }, title: t("acft.add"), presentation: "modal" }} />
        <Stack.Screen name="layover/[id]" options={{ contentStyle: { backgroundColor: c.bg }, title: t("lay.title") }} />
        <Stack.Screen name="auth" options={{ contentStyle: { backgroundColor: c.bg }, title: t("auth.title"), presentation: "modal" }} />
        <Stack.Screen name="auth-callback" options={{ title: t("auth.title") }} />
        <Stack.Screen name="import" options={{ contentStyle: { backgroundColor: c.bg }, title: t("uimp.title"), presentation: "modal" }} />
        <Stack.Screen name="endorsements" options={{ contentStyle: { backgroundColor: c.bg }, title: t("end.title") }} />
        <Stack.Screen name="report8710" options={{ contentStyle: { backgroundColor: c.bg }, title: t("r8710.title") }} />
        <Stack.Screen name="live" options={{ contentStyle: { backgroundColor: c.bg }, title: t("live.title"), presentation: "modal" }} />
        <Stack.Screen name="document-scan" options={{ contentStyle: { backgroundColor: c.bg }, title: t("dscan.title"), presentation: "modal" }} />
        <Stack.Screen name="roger" options={{ contentStyle: { backgroundColor: c.bg }, title: "Roger", presentation: "modal" }} />
        <Stack.Screen name="letter" options={{ contentStyle: { backgroundColor: c.bg }, title: t("letter.title"), presentation: "modal" }} />
        <Stack.Screen name="subscription" options={{ contentStyle: { backgroundColor: c.bg }, title: t("sub.title"), presentation: "modal" }} />
        <Stack.Screen name="account" options={{ contentStyle: { backgroundColor: c.bg }, title: t("account.title") }} />
        <Stack.Screen name="settings" options={{ contentStyle: { backgroundColor: c.bg }, title: "" }} />
      </Stack>
      {/* what each new flight or import brought to the logbook */}
      <GainsSheet />
      {/* the opening (about 4 s), then the overview */}
      <SplashOverlay go={opening} onReady={() => painted.current()} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider fallback={<Boot />}>
        <Navigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}
