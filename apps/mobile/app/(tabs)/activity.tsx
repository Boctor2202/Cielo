import React from "react";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { MenuGroup, MenuRow, Screen } from "../../src/components/ui";
import { useApp } from "../../src/state";
import { NextDuties } from "../../src/components/NextDuties";

/** Activity: the next duties, then what the flying around the logbook is made of (roster, duty limits, layovers, time zones, radar, map). */
export default function Activity() {
  const { t, access } = useApp();
  const roster = access.has("roster");
  const ico = (name: React.ComponentProps<typeof Ionicons>["name"]) => <Ionicons name={name} size={17} color="#fff" />;
  return (
    <Screen>
      {roster ? <NextDuties /> : null}
      <MenuGroup>
        {roster ? null : <MenuRow icon={ico("calendar")} color="#FF375F" label={t("more.roster")} onPress={() => router.navigate("/roster")} />}
        <MenuRow icon={ico("clipboard")} color="#34C759" label={t("pb.title")} onPress={() => router.navigate("/prebriefing")} />
        <MenuRow icon={ico("moon-outline")} color="#6E5BEA" label={t("sleep.title")} onPress={() => router.navigate("/sleep")} />
        <MenuRow icon={ico("timer")} color="#FF453A" label={t("more.ftl")} onPress={() => router.navigate("/ftl")} />
        <MenuRow icon={ico("bed")} color="#FF9F0A" label={t("tabs.layovers")} onPress={() => router.navigate("/layovers")} />
        <MenuRow icon={ico("globe-outline")} color="#0A84FF" label={t("tz.title")} onPress={() => router.navigate("/timezones")} />
        <MenuRow icon={ico("swap-horizontal")} color="#FF9500" label={t("conv.title")} onPress={() => router.navigate("/converter")} />
        <MenuRow icon={ico("radio")} color="#30B0C7" label={t("tabs.radar")} onPress={() => router.navigate("/radar")} />
        <MenuRow icon={ico("map")} color="#64D2FF" label={t("more.map")} onPress={() => router.navigate("/map")} />
        <MenuRow icon={ico("moon")} color="#5856D6" label={t("nights.title")} onPress={() => router.navigate("/nights")} />
      </MenuGroup>
    </Screen>
  );
}
