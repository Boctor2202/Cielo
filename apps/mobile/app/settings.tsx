import React, { useEffect, useState } from "react";
import { Alert, Platform } from "react-native";
import Constants from "expo-constants";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { PILOT_FUNCTIONS, REGULATORS, frameworkOf, regulatorById, type IfrDefault, type Locale, type PilotFunction, type TimeDisplay } from "@cielo/core";
import { ExpoSpeechRecognitionModule } from "expo-speech-recognition";
import { useHeyRogerSetting } from "../src/heyRoger";
import { VoiceSettingRow } from "../src/components/VoicePicker";
import { useRogerStatus } from "../src/roger";
import { Button, Card, Chip, Field, Row, Screen, Segmented, Select, ToggleRow, Txt } from "../src/components/ui";
import { Coach } from "../src/coach";
import { WIDGETS_IN_BUILD, liveActivityEnabled, setLiveActivityEnabled } from "../src/widgets/sync";
import { EXPORT_SCOPES, layoutForAuthority, type ExportScope, type LayoutId } from "@cielo/export";

const EXPORT_LAYOUTS: LayoutId[] = ["EASA", "UK", "FAA", "CASA", "TCCA", "SACAA", "HKCAD"];
import { exportAllDataJson, exportLogbookCsv, exportLogbookPdf, exportLogbookXlsx } from "../src/exporters";
import { signaturesFor } from "../src/signing";
import { sendReport } from "../src/api";
import { useApp } from "../src/state";
import type { I18nKey } from "../src/i18n";
import { setThemePref, useThemePref, type ThemePref } from "../src/appearance";
import { AppearancePicker } from "../src/components/AppearancePicker";
import { EmailTipsRow } from "../src/components/EmailTips";

type Section = "entry" | "display" | "roger" | "export" | "feedback" | "data";
const TITLES: Record<Section, I18nKey> = { entry: "more.entry", display: "more.display", roger: "more.roger", export: "more.export", feedback: "report.title", data: "more.privacy" };

/** One part of the settings, opened from the Account tab (each kind of setting on its own page). */
export default function SettingsScreen() {
  const params = useLocalSearchParams<{ s?: string; format?: string; scope?: string }>();
  const s = (params.s ?? "entry") as Section;
  const app = useApp();
  const { t, pilot, flights, balances, store, session } = app;
  const [rogerStatus] = useRogerStatus(session?.access_token);
  const [heyOn, setHeyOn] = useHeyRogerSetting();

  const [busy, setBusy] = useState<string | null>(null);
  // what part of the logbook the exports carry: all of it, its last 3 pages, or the last 12 months
  // opened by Roger: the part of the logbook and the format already chosen
  const [scope, setScope] = useState<ExportScope>((EXPORT_SCOPES as string[]).includes(params.scope ?? "") ? (params.scope as ExportScope) : "all");
  const mine = layoutForAuthority(pilot.authority, frameworkOf(pilot));
  const asked = params.format;
  // a layout other than the pilot's own: the PDF button exports in it
  const pdfLayout: LayoutId = asked && (EXPORT_LAYOUTS as string[]).includes(asked) ? (asked as LayoutId) : mine;
  const highlight = (key: "pdf" | "csv" | "xlsx") => (!asked ? "secondary" : (key === "pdf" ? asked !== "csv" && asked !== "xlsx" : asked === key) ? "primary" : "secondary");
  const theme = useThemePref();
  const [live, setLive] = useState(liveActivityEnabled);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      Alert.alert(t("common.error"), e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  /**
   * The PDF: the pilot is offered to sign the logbook (their saved signature and the date in each page's
   * certification); without a saved signature, to draw one first. The flights' signatures always go with it.
   */
  const exportPdf = () => {
    const go = (holderSigns: boolean) => run("pdf", async () => exportLogbookPdf(flights, balances, pilot, { signatures: await signaturesFor(app.store, flights), holderSigns, scope, layout: pdfLayout }));
    if (!app.access.has("signature")) return void go(false);
    if (!pilot.signatureDataUrl)
      return Alert.alert(t("mysig.exportTitle"), t("mysig.exportNone"), [
        { text: t("mysig.create"), onPress: () => router.push("/profile") },
        { text: t("mysig.exportUnsigned"), onPress: () => void go(false) },
        { text: t("common.cancel"), style: "cancel" },
      ]);
    Alert.alert(t("mysig.exportTitle"), t("mysig.exportBody", { name: pilot.fullName }), [
      { text: t("mysig.exportSigned"), onPress: () => void go(true) },
      { text: t("mysig.exportUnsigned"), onPress: () => void go(false) },
      { text: t("common.cancel"), style: "cancel" },
    ]);
  };

  // reset the logbook: the archive first (the PDF in the authority's layout and a CSV Geardown imports again, each
  // through the share sheet), then every flight erased, signed and locked ones included; the profile, licences,
  // documents, roster, carried totals and subscription stay.
  const liveFlights = app.flights.filter((f) => !f.deletedAt);
  const erase = () =>
    Alert.alert(t("more.deleteFlightsTitle"), t("more.deleteFlightsLast", { n: liveFlights.length }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("more.resetAction"),
        style: "destructive",
        onPress: () =>
          void run("flights", async () => {
            const at = new Date().toISOString();
            await app.putMany("flights", liveFlights.map((f) => ({ ...f, deletedAt: at })));
            Alert.alert(t("more.deleteFlightsTitle"), t("more.deleteFlightsDone", { n: liveFlights.length }));
          }),
      },
    ]);
  const confirmDeleteFlights = () =>
    Alert.alert(t("more.deleteFlightsTitle"), t("more.deleteFlightsBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("more.resetArchive"),
        onPress: async () => {
          setBusy("flights");
          try {
            const signatures = await signaturesFor(app.store, liveFlights);
            await exportLogbookPdf(liveFlights, balances, pilot, { signatures });
            await exportLogbookCsv(liveFlights, pilot, { signatures });
          } catch (e) {
            setBusy(null);
            return Alert.alert(t("common.error"), e instanceof Error ? e.message : String(e));
          }
          setBusy(null);
          erase();
        },
      },
    ]);

  const confirmWipe = () =>
    Alert.alert(t("more.deleteAllTitle"), t("more.deleteAllBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () =>
          void run("wipe", async () => {
            // the pilot asked to erase this device: no copy kept here (the account keeps what reached the server)
            await app.signOut({ forget: true });
            await app.wipeAll();
          }),
      },
    ]);

  const [report, setReport] = useState("");
  const [reportKind, setReportKind] = useState<"bug" | "idea">("bug");
  const send = () =>
    run("report", async () => {
      await sendReport(reportKind, report.trim(), Platform.OS === "android" ? "android" : "ios", Constants.expoConfig?.version ?? "0", session?.access_token);
      setReport("");
      Alert.alert(t("report.title"), t("report.thanks"));
    });

  return (
    <Screen>
      <Stack.Screen options={{ title: t(TITLES[s] ?? "more.entry") }} />
      {s === "entry" ? (
      <Card>
        <Txt variant="label">{t("more.authority")}</Txt>
        {/* the authority sets the rule family (logbook layout, recency rules) the app applies */}
        <Row style={{ flexWrap: "wrap" }}>
          {REGULATORS.map((r) => (
            <Chip
              key={r.id}
              label={r.id === "ANAC_BR" ? "ANAC Brasil" : r.id === "ANAC_AR" ? "ANAC Argentina" : r.short}
              selected={(pilot.authority ?? pilot.regulatoryFramework) === r.id}
              onPress={() => void app.savePilot({ authority: r.id, regulatoryFramework: r.framework })}
            />
          ))}
        </Row>
        <Txt variant="small">
          {(() => {
            const r = regulatorById(pilot.authority ?? pilot.regulatoryFramework);
            return r ? `${r.name} · ${r.basis}` : "";
          })()}
        </Txt>
        <Segmented<"always" | "alternate" | "never">
          label={t("more.defaultPf")}
          value={pilot.defaultPilotFlying ?? "alternate"}
          onChange={(v) => void app.savePilot({ defaultPilotFlying: v })}
          options={[
            { value: "always", label: t("more.pf.always") },
            { value: "alternate", label: t("more.pf.alternate") },
            { value: "never", label: t("more.pf.never") },
          ]}
        />
        <Segmented<IfrDefault>
          label={t("more.defaultIfr")}
          value={pilot.defaultIfr}
          onChange={(v) => void app.savePilot({ defaultIfr: v })}
          options={[
            { value: "never", label: t("more.ifr.never") },
            { value: "always", label: t("more.ifr.always") },
            { value: "ask", label: t("more.ifr.ask") },
          ]}
        />
        <Txt variant="label">{t("more.defaultFunction")}</Txt>
        <Row style={{ flexWrap: "wrap" }}>
          {PILOT_FUNCTIONS.map((f: PilotFunction) => (
            <Chip key={f} label={f} selected={pilot.defaultFunction === f} onPress={() => void app.savePilot({ defaultFunction: f })} />
          ))}
        </Row>
        <Txt variant="small">{t("more.defaultFunctionHint")}</Txt>
        <Segmented<TimeDisplay>
          label={t("more.timeDisplay")}
          value={pilot.timeDisplay}
          onChange={(v) => void app.savePilot({ timeDisplay: v })}
          options={[
            { value: "hhmm", label: t("more.time.hhmm") },
            { value: "decimal", label: t("more.time.decimal") },
          ]}
        />
      </Card>
      ) : null}
      {s === "display" ? (
      <Card>
        <Select<Locale>
          label={t("more.language")}
          value={pilot.locale}
          onChange={(v) => void app.savePilot({ locale: v })}
          options={[
            { value: "en", label: "English" },
            { value: "fr", label: "Français" },
            { value: "es", label: "Español" },
            { value: "de", label: "Deutsch" },
          ]}
        />
        <Segmented<ThemePref>
          label={t("more.theme")}
          value={theme}
          onChange={(v) => {
            setThemePref(v);
          }}
          options={[
            { value: "dark", label: t("more.theme.dark") },
            { value: "light", label: t("more.theme.light") },
            { value: "system", label: t("more.theme.system") },
          ]}
        />
        <AppearancePicker theme={theme} />
        <EmailTipsRow />
        {Platform.OS === "ios" && WIDGETS_IN_BUILD ? (
          <Coach id="settings.widgets">
            <Txt style={{ fontWeight: "600" }}>{t("more.widgets")}</Txt>
            <Txt variant="muted">{t("more.widgetsHint")}</Txt>
          </Coach>
        ) : null}
        {Platform.OS === "ios" && WIDGETS_IN_BUILD ? (
          <ToggleRow
            label={t("more.liveActivity")}
            hint={t("more.liveActivityHint")}
            value={live}
            onChange={(v) => {
              setLive(v);
              setLiveActivityEnabled(v);
            }}
          />
        ) : null}
      </Card>
      ) : null}
      {s === "roger" ? (
      <Card>
        {rogerStatus?.enabled ? (
          <ToggleRow
            label={t("roger.heyTitle")}
            hint={t("roger.heyHint")}
            value={heyOn}
            onChange={async (v) => {
              if (v) {
                const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync().catch(() => null);
                if (!perm?.granted) return Alert.alert(t("roger.heyTitle"), t("roger.micDenied"));
              }
              setHeyOn(v);
            }}
          />
        ) : null}
        {rogerStatus?.enabled ? <VoiceSettingRow /> : null}
      </Card>
      ) : null}
      {s === "export" ? (
      <Card>
        <Txt variant="h2">{t("more.export")}</Txt>
        <Txt variant="small">{t("more.exportAlways")}</Txt>
        <Segmented<ExportScope>
          label={t("more.exportScope")}
          value={scope}
          onChange={setScope}
          options={EXPORT_SCOPES.map((v) => ({ value: v, label: t(`more.exportScope.${v}` as I18nKey) }))}
        />
        <Button
          kind={highlight("pdf")}
          title={busy === "pdf" ? t("more.exporting") : t("more.exportPdf", { layout: pdfLayout.replace("TCCA", "Transport Canada").replace("HKCAD", "CAD Hong Kong").replace("UK", "UK CAA") })}
          loading={busy === "pdf"}
          onPress={exportPdf}
        />
        <Button
          kind={highlight("csv")}
          title={t("more.exportCsv")}
          loading={busy === "csv"}
          onPress={() => run("csv", async () => exportLogbookCsv(flights, pilot, { signatures: await signaturesFor(app.store, flights), scope }))}
        />
        <Button
          kind={highlight("xlsx")}
          title={t("more.exportXlsx")}
          loading={busy === "xlsx"}
          onPress={() => run("xlsx", async () => exportLogbookXlsx(flights, pilot, { signatures: await signaturesFor(app.store, flights), scope }))}
        />
      </Card>

      ) : null}
      {s === "feedback" ? (
      <Card>
        <Txt variant="h2">{t("report.title")}</Txt>
        <Segmented<"bug" | "idea">
          value={reportKind}
          onChange={setReportKind}
          options={[
            { value: "bug", label: t("report.bug") },
            { value: "idea", label: t("report.idea") },
          ]}
        />
        <Field value={report} onChangeText={setReport} multiline placeholder={t("report.placeholder")} maxLength={4000} />
        <Txt variant="small">{t("report.context")}</Txt>
        <Button title={t("report.send")} disabled={!report.trim()} loading={busy === "report"} onPress={send} />
      </Card>

      ) : null}
      {s === "data" ? (
      <Card>
        <Txt variant="h2">{t("more.privacy")}</Txt>
        <Button kind="secondary" title={t("more.exportJson")} loading={busy === "json"} onPress={() => run("json", () => exportAllDataJson(store))} />
        {liveFlights.length ? <Button kind="danger" title={t("more.deleteFlights")} loading={busy === "flights"} onPress={confirmDeleteFlights} /> : null}
        <Button kind="danger" title={t("more.deleteAll")} loading={busy === "wipe"} onPress={confirmWipe} />
      </Card>

      ) : null}
    </Screen>
  );
}
