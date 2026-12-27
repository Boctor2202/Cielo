import React from "react";
import { useLookSync } from "../../src/lookSync";
import { StyleSheet, Text, useWindowDimensions, View, type ColorValue } from "react-native";
import { ThreeGreensO, Wordmark } from "../../src/components/Logo";
import { BlurView } from "expo-blur";
import { Pressable } from "react-native";
import { router } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useApp } from "../../src/state";
import { useAutoSign } from "../../src/signing";
import { SyncBadge } from "../../src/components/SyncBadge";
import { TrialPill } from "../../src/components/TrialPill";
import { BackButton } from "../../src/components/BackButton";
import { RogerFab, rogerStepAside } from "../../src/components/RogerFab";
import { HeyRoger } from "../../src/heyRoger";
import { Coach, CoachLayer } from "../../src/coach";
import { font, glass, useTheme } from "../../src/theme";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

export default function TabsLayout() {
  const { t, access } = useApp();
  const { width } = useWindowDimensions();
  // the look (theme, colours) follows the account
  useLookSync();
  // the pilot's own flights, signed the day after when they turned automatic signature on
  useAutoSign();
  const c = useTheme();
  const g = glass(c);
  const icon = (name: IconName, id: string) => ({ color, size }: { color: ColorValue; size: number }) => (
    <Coach id={id} bar>
      <Ionicons name={name} color={color as string} size={size} />
    </Coach>
  );
  // frosted header and tab bar over the photo backdrop, like the web app's glass panes
  // screens opened from "More" or a dashboard card live in the tab navigator without their own tab:
  // a back chevron returns to where the pilot came from
  const back = () => <BackButton />;
  // Not `href: null`: in this expo-router version a hidden tab is treated like a protected screen and any
  // navigation to it is redirected to the first tab. Hiding only the tab button keeps the screen reachable.
  // The trial pill takes the right of the header: the title then starts at the left and keeps to the room it has.
  const pill = !!(access.trial || access.demo) && !!access.daysLeft;
  const heading = (title: string) => () => (
    <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ ...font.semibold, fontSize: 17, color: c.text, maxWidth: width - (pill ? 210 : 130) }}>
      {title}
    </Text>
  );
  const sub = (title: string) => ({ headerTitle: heading(title), headerTitleAlign: pill ? ("left" as const) : ("center" as const), headerLeft: back, headerRight: mark, tabBarItemStyle: { display: "none" as const }, tabBarButton: () => null });
  // the logo on every page: the wordmark on the main tabs, the lit "O" on the sub-pages (their left is the back button)
  const brand = () => (
    <View style={{ marginLeft: 16 }}>
      <Wordmark size={12} />
    </View>
  );
  const mark = () => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginRight: 16 }}>
      <TrialPill />
      <ThreeGreensO size={22} color={c.text} />
    </View>
  );
  // the account (profile, licences, subscription, data, settings): from the avatar, with the sync state beside it.
  // The main tabs carry no centred title: with the wordmark, the trial and sync pills and the avatar, a title
  // between them ran under the pills on a phone. The tab bar below already names the page.
  const account = () => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginRight: 14, flexShrink: 1 }}>
      <TrialPill />
      <SyncBadge compact />
      <Coach id="tab.account">
        <Pressable accessibilityRole="button" accessibilityLabel={t("tabs.account")} hitSlop={8} onPress={() => router.navigate("/more")}>
          <Ionicons name="person-circle-outline" size={28} color={c.text} />
        </Pressable>
      </Coach>
    </View>
  );
  const bar = () => <BlurView tint={g.tint} intensity={g.intensity + 20} style={[StyleSheet.absoluteFill, { backgroundColor: g.pane }]} />;
  return (
    <View style={{ flex: 1 }} onTouchMove={rogerStepAside}>
    <Tabs
      backBehavior="history"
      screenOptions={{
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { position: "absolute", backgroundColor: "transparent", borderTopColor: g.edge },
        tabBarBackground: bar,
        tabBarLabelStyle: { ...font.medium, fontSize: 11 },
        headerTransparent: false,
        headerStyle: { backgroundColor: "transparent" },
        headerBackground: bar,
        headerShadowVisible: false,
        headerTitleStyle: { ...font.semibold },
        headerTintColor: c.text,
        sceneStyle: { backgroundColor: "transparent" },
      }}
    >
      {/* Home · Logbook · + · Activity · Career; the account (former "More") opens from the avatar, top right */}
      <Tabs.Screen name="index" options={{ title: t("tabs.home"), headerTitle: "", headerLeft: brand, tabBarIcon: icon("speedometer-outline", "tab.home"), headerRight: account }} />
      <Tabs.Screen name="logbook" options={{ title: t("tabs.logbook"), headerTitle: "", headerLeft: brand, tabBarIcon: icon("book-outline", "tab.logbook"), headerRight: account }} />
      <Tabs.Screen
        name="new"
        options={{
          title: t("flight.new"),
          tabBarButton: () => (
            <Pressable accessibilityRole="button" accessibilityLabel={t("flight.new")} onPress={() => router.push("/flight/new")} style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <Coach id="tab.new" bar style={{ marginTop: -16 }}>
              <View style={{ width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", backgroundColor: c.accent, shadowColor: c.accent, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 6 } }}>
                <Ionicons name="add" size={30} color="#fff" />
              </View>
              </Coach>
            </Pressable>
          ),
        }}
      />
      <Tabs.Screen name="activity" options={{ title: t("tabs.activity"), headerTitle: "", headerLeft: brand, tabBarIcon: icon("calendar-outline", "tab.activity"), headerRight: account }} />
      <Tabs.Screen name="career" options={{ title: t("tabs.career"), headerTitle: "", headerLeft: brand, tabBarIcon: icon("briefcase-outline", "tab.career"), headerRight: account }} />
      <Tabs.Screen name="layovers" options={sub(t("lay.title"))} />
      <Tabs.Screen name="radar" options={sub(t("radar.title"))} />
      <Tabs.Screen name="more" options={sub(t("tabs.account"))} />
      <Tabs.Screen name="roster" options={sub(t("roster.title"))} />
      <Tabs.Screen name="documents" options={sub(t("docs.title"))} />
      <Tabs.Screen name="ftl" options={sub(t("ftl.title"))} />
      <Tabs.Screen name="prebriefing" options={sub(t("pb.title"))} />
      <Tabs.Screen name="sleep" options={sub(t("sleep.title"))} />
      <Tabs.Screen name="timezones" options={sub(t("tz.title"))} />
      <Tabs.Screen name="converter" options={sub(t("conv.title"))} />
      <Tabs.Screen name="stats" options={sub(t("stats.title"))} />
      <Tabs.Screen name="reports" options={sub(t("logReport.title"))} />
      <Tabs.Screen name="drafts" options={sub(t("drafts.title"))} />
      <Tabs.Screen name="currency" options={sub(t("cur.title"))} />
      <Tabs.Screen name="goals" options={sub(t("goals.title"))} />
      <Tabs.Screen name="nights" options={sub(t("nights.title"))} />
      <Tabs.Screen name="crew" options={sub(t("crew.title"))} />
      <Tabs.Screen name="reminders" options={sub(t("rem.title"))} />
      <Tabs.Screen name="profile" options={sub(t("profile.title"))} />
      <Tabs.Screen name="audit" options={sub(t("audit.title"))} />
      <Tabs.Screen name="map" options={sub(t("map.title"))} />
      <Tabs.Screen name="aircraft" options={sub(t("acft.title"))} />
      <Tabs.Screen name="opening" options={sub(t("open.title"))} />
      <Tabs.Screen name="jobs" options={sub(t("jobs.title"))} />
      <Tabs.Screen name="cv" options={sub(t("cv.title"))} />
    </Tabs>
    <RogerFab />
    <HeyRoger />
    <CoachLayer />
    </View>
  );
}
