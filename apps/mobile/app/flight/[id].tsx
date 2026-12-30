import { Coach, CoachLayer } from "../../src/coach";
import { CrewField } from "../../src/components/CrewField";
import { GearButton, useGear } from "../../src/components/GearButton";
import React, { useMemo, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import {
  APPROACH_TYPES,
  PILOT_FUNCTIONS,
  addDays,
  defaultIfrFor,
  deriveFlightTimes,
  formatClock,
  formatDuration,
  parseClock,
  parseDuration,
  type Approach,
  type Flight,
  type FlightFormInput,
  type OperationMode,
  type PilotFunction,
  EXTRA_FLIGHT_FIELDS,
  LOGGED_SHARES,
  shareLabel,
  extraFieldsFor,
  extraFlightFields,
  frameworkOf,
  isPilot,
  parseFlightReport,
  operatorIndex,
  usualFunction,
  crewFields,
  crewFromFields,
  crewStats,
  inCommand,
  withPilotFlying,
} from "@cielo/core";
import Storage from "expo-sqlite/kv-store";
import { announceGains } from "../../src/gains";
import { airlines } from "../../src/airlines";
import { OperatorField } from "../../src/components/OperatorField";
import { AirportField } from "../../src/components/AirportField";
import { AircraftTypeField } from "../../src/components/AircraftTypeField";
import { CustomTypeForm, customTypeSeed } from "../../src/components/CustomTypeForm";
import { AircraftPicker, aircraftLabel } from "../../src/components/AircraftPicker";
import { AircraftPhoto } from "../../src/components/AircraftPhoto";
import { FlightTrackCard } from "../../src/components/FlightTrack";
import { FlightAwareFill } from "../../src/components/FlightAwareFill";
import * as Clipboard from "expo-clipboard";
import Ionicons from "@expo/vector-icons/Ionicons";
import { FlightSignature } from "../../src/components/FlightSignature";
import { DateField } from "../../src/components/DateField";
import { flightHash } from "../../src/signing";
import { saveLive } from "../../src/liveFlight";
import { FlightHistory } from "../../src/components/FlightHistory";
import { DurationField, normDuration } from "../../src/components/DurationField";
import { Button, Card, Chip, Field, Row, Screen, Segmented, Stat, Stepper, ToggleRow, Txt, tap } from "../../src/components/ui";
import { lookupAirport } from "../../src/airports";
import type { I18nKey } from "../../src/i18n";
import { todayUtc, useApp } from "../../src/state";
import { Paywall } from "../../src/components/Access";
import { mono, space, useTheme } from "../../src/theme";

type Clock = "out" | "off" | "on" | "in";

interface FormState {
  date: string;
  flightNumber: string;
  operator: string;
  depIcao: string;
  arrIcao: string;
  out: string;
  off: string;
  on: string;
  in: string;
  /** h:mm: the flight time written without times (an imported line, a paper page), counted while no times are given */
  duration: string;
  aircraftId: string | null;
  /** the registration written on the flight (an import), kept when no aircraft of the list matches it */
  registration: string;
  /** type picked directly when no aircraft (registration) is chosen */
  typeIcao: string;
  /** null: the chosen aircraft's default */
  operation: OperationMode | null;
  function: PilotFunction;
  picName: string;
  /** the other pilot when in command, and the rest of the crew (names separated by commas) */
  second: string;
  student: string;
  others: string;
  ifr: boolean;
  pilotFlying: boolean;
  autoLandings: boolean;
  autoNight: boolean;
  nightManual: string;
  /** h:mm overrides; "" = automatic (IFR: whole block time; IMC / XC: none) */
  ifrManual: string;
  actualImc: string;
  xc: string;
  takeoffsDay: number;
  takeoffsNight: number;
  landingsDay: number;
  landingsNight: number;
  approaches: Approach[];
  isFstd: boolean;
  fstdType: string;
  fstdQualification: string;
  fstdMin: string;
  remarks: string;
  /* entries some authorities require beyond EASA (h:mm strings, counts, text) */
  simInstr: string;
  holdings: number;
  hudTakeoffs: number;
  hudLandings: number;
  ground: string;
  solo: string;
  lifus: string;
  safetyPilot: string;
  purpose: string;
  via: string;
  /** augmented crew: share of the block logged */
  loggedShare: number;
}

/** "More details" left open by the pilot, on this phone. */
const readDetails = () => {
  try {
    return Storage.getItemSync("gd-flight-details") === "1";
  } catch {
    return false;
  }
};
const keepDetails = (open: boolean) => {
  try {
    Storage.setItemSync("gd-flight-details", open ? "1" : "0");
  } catch {
    /* for this flight only */
  }
};

const nowClock = () => formatClock(new Date().toISOString());
const normClock = (s: string) => {
  const c = parseClock(s);
  return c ? `${String(c.h).padStart(2, "0")}:${String(c.m).padStart(2, "0")}` : s.trim() === "" ? "" : s;
};

export default function FlightFormRoute() {
  const { access } = useApp();
  // read-only without a live subscription: viewing stays possible from the lists, editing does not
  if (!access.canWrite) return <Paywall />;
  return <FlightForm />;
}

/** The block time as written of a flight (its total before an augmented crew's share). */
const writtenBlock = (f: Flight) => (f.loggedShare && f.loggedShare > 0 && f.loggedShare < 1 ? Math.round(f.totalMin / f.loggedShare) : f.totalMin);

function FlightForm() {
  const { id, rosterEventId, ...live } = useLocalSearchParams<{
    id: string;
    rosterEventId?: string;
    /** "1": a flight logged with "I'm flying now", its times and airports below */
    live?: string;
    /** "1": a flight Roger prepared (same fields as live, without ending a flight in progress) */
    draft?: string;
    liveDate?: string;
    liveDep?: string;
    liveArr?: string;
    liveOut?: string;
    liveOff?: string;
    liveOn?: string;
    liveIn?: string;
    liveAircraft?: string;
    liveReg?: string;
    liveNumber?: string;
    liveTg?: string;
  }>();
  const { t, flights, aircraft, aircraftTypes, rosterEvents, pilot, put, store } = useApp();
  const c = useTheme();
  const existing = id && id !== "new" ? flights.find((f) => f.id === id) : undefined;
  const rosterEvent = rosterEventId ? rosterEvents.find((e) => e.id === rosterEventId) : undefined;

  const [form, setForm] = useState<FormState>(() => {
    const base = initialState(existing, rosterEvent);
    if (existing || (live.live !== "1" && live.draft !== "1")) return base;
    // "I'm flying now": the stamped times, the airports and the aircraft
    const ac = live.liveAircraft ? aircraft.find((a) => a.id === live.liveAircraft) : undefined;
    const tg = Number(live.liveTg ?? 0);
    return {
      ...base,
      date: live.liveDate || base.date,
      depIcao: live.liveDep || base.depIcao,
      arrIcao: live.liveArr || base.arrIcao,
      out: live.liveOut ?? "",
      off: live.liveOff ?? "",
      on: live.liveOn ?? "",
      in: live.liveIn ?? "",
      aircraftId: ac?.id ?? base.aircraftId,
      registration: ac?.registration ?? live.liveReg ?? base.registration,
      flightNumber: live.liveNumber || base.flightNumber,
      remarks: tg > 0 ? t("live.tgRemark", { n: tg }) : base.remarks,
    };
  });
  // the HUD counts sit with the takeoffs and landings, for a pilot who flies with a head-up display
  const hudPilot = !!form.hudTakeoffs || !!form.hudLandings || flights.some((f) => !f.deletedAt && (f.hudTakeoffs ?? 0) + (f.hudLandings ?? 0) > 0);
  const [picker, setPicker] = useState(false);
  // a type missing from the list, created from the "type only" field (no registration)
  const [newType, setNewType] = useState<{ icao?: string; model?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const gear = useGear();
  const [advanced, setAdvanced] = useState(false);
  // a new flight shows the essentials; the rest opens on demand, and stays open for a pilot who left it open
  const [details, setDetails] = useState(() => !!existing || readDetails());
  const toggleDetails = () => {
    tap();
    if (!existing) keepDetails(!details);
    setDetails(!details);
  };
  const wantedExtras = extraFieldsFor(frameworkOf(pilot), pilot.authority).length > 0;

  function initialState(f: Flight | undefined, ev: typeof rosterEvent): FormState {
    if (f) {
      return {
        date: f.date,
        flightNumber: f.flightNumber ?? "",
        operator: f.operator ?? "",
        depIcao: f.depIcao,
        arrIcao: f.arrIcao,
        out: formatClock(f.outUtc),
        off: formatClock(f.offUtc),
        on: formatClock(f.onUtc),
        in: formatClock(f.inUtc),
        // a flight logged without times keeps its written flight time
        duration: !f.isFstd && !((f.outUtc || f.offUtc) && (f.inUtc || f.onUtc)) && f.totalMin ? formatDuration(writtenBlock(f)) : "",
        aircraftId: f.aircraftId ?? null,
        registration: f.registration ?? "",
        typeIcao: f.aircraftId ? "" : (f.aircraftTypeIcao ?? ""),
        operation: f.multiPilotMin > 0 ? "multi_pilot" : "single_pilot",
        function: f.function,
        picName: f.picName ?? "",
        ...crewFields(f),
        ifr: f.ifrMin > 0,
        pilotFlying: f.pilotFlying,
        autoLandings: false,
        // a flight logged without times keeps its written night (nothing to compute it from)
        autoNight: f.nightCalc !== "manual" && !(!f.isFstd && !f.outUtc && !f.offUtc && f.nightMin > 0),
        nightManual: f.nightCalc === "manual" || (!f.isFstd && !f.outUtc && !f.offUtc && f.nightMin > 0) ? formatDuration(f.nightMin) : "",
        // same rule as the web (flightToInput): an IFR time that differs from block time was entered by hand
        ifrManual: f.ifrMin > 0 && f.ifrMin !== f.totalMin ? formatDuration(f.ifrMin) : "",
        actualImc: f.actualImcMin ? formatDuration(f.actualImcMin) : "",
        xc: f.xcMin ? formatDuration(f.xcMin) : "",
        takeoffsDay: f.takeoffsDay,
        takeoffsNight: f.takeoffsNight,
        landingsDay: f.landingsDay,
        landingsNight: f.landingsNight,
        approaches: f.approaches ?? [],
        isFstd: f.isFstd,
        fstdType: f.fstdType ?? "",
        fstdQualification: f.fstdQualification ?? "",
        fstdMin: f.fstdMin ? formatDuration(f.fstdMin) : "",
        remarks: f.remarks ?? "",
        simInstr: f.simInstrumentMin ? formatDuration(f.simInstrumentMin) : "",
        holdings: f.holdings ?? 0,
        hudTakeoffs: f.hudTakeoffs ?? 0,
        hudLandings: f.hudLandings ?? 0,
        ground: f.groundTrainingMin ? formatDuration(f.groundTrainingMin) : "",
        solo: f.soloMin ? formatDuration(f.soloMin) : "",
        lifus: f.lifusMin ? formatDuration(f.lifusMin) : "",
        safetyPilot: f.safetyPilotName ?? "",
        purpose: f.purpose ?? "",
        via: (f.via ?? []).join(" "),
        loggedShare: f.loggedShare ?? 1,
      };
    }
    const last = flights.find((x) => !x.isFstd);
    const pf = pilot.defaultPilotFlying === "always" ? true : pilot.defaultPilotFlying === "never" ? false : !(last?.pilotFlying ?? false);
    const ac = ev?.aircraftReg ? aircraft.find((a) => a.registration === ev.aircraftReg) : last ? aircraft.find((a) => a.id === last.aircraftId) : undefined;
    const type = ac ? aircraftTypes.find((x) => x.id === ac.aircraftTypeId) : undefined;
    return {
      date: ev ? ev.startUtc.slice(0, 10) : todayUtc(),
      flightNumber: ev?.flightNumber ?? "",
      operator: "",
      depIcao: ev?.depIcao ?? last?.arrIcao ?? pilot.homeBaseIcao ?? "",
      arrIcao: ev?.arrIcao ?? "",
      out: ev ? formatClock(ev.startUtc) : "",
      off: "",
      on: "",
      in: ev ? formatClock(ev.endUtc) : "",
      duration: "",
      aircraftId: ac?.id ?? null,
      registration: ac?.registration ?? "",
      typeIcao: "",
      operation: null,
      function: usualFunction(flights, pilot.defaultFunction),
      picName: "",
      second: "",
      student: "",
      others: "",
      ifr: defaultIfrFor(pilot.defaultIfr, type),
      pilotFlying: pf,
      autoLandings: true,
      autoNight: true,
      nightManual: "",
      ifrManual: "",
      actualImc: "",
      xc: "",
      takeoffsDay: 0,
      takeoffsNight: 0,
      landingsDay: 0,
      landingsNight: 0,
      approaches: [],
      isFstd: ev?.kind === "SIM",
      fstdType: ev?.kind === "SIM" ? (ev.aircraftTypeIcao ?? "") : "",
      fstdQualification: "",
      fstdMin: "",
      remarks: "",
      simInstr: "",
      holdings: 0,
      hudTakeoffs: 0,
      hudLandings: 0,
      ground: "",
      solo: "",
      lifus: "",
      safetyPilot: "",
      purpose: "",
      via: "",
      loggedShare: 1,
    };
  }

  const people = useMemo(() => crewStats(flights, pilot.fullName), [flights, pilot.fullName]);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((s) => ({ ...s, [k]: v }));

  const plainReg = (r?: string | null) => (r ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  // the chosen aircraft, or the one of the list with the flight's registration (an imported flight)
  const selectedAircraft = aircraft.find((a) => a.id === form.aircraftId) ?? (form.registration ? aircraft.find((a) => !a.deletedAt && plainReg(a.registration) === plainReg(form.registration)) : undefined);
  const shownReg = selectedAircraft?.registration ?? (form.registration || undefined);

  /** "Paste a flight report": the airline's post-flight e-mail copied to the clipboard fills the form. */
  const pasteReport = async () => {
    tap();
    const rep = parseFlightReport(await Clipboard.getStringAsync().catch(() => ""));
    if (!rep) return Alert.alert(t("report.paste"), t("report.notFound"));
    const icao = (code?: string) => (code ? lookupAirport(code)?.icao : undefined);
    const plain = (x: string) => x.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const plane = rep.registration ? aircraft.find((a) => !a.deletedAt && plain(a.registration) === plain(rep.registration!)) : undefined;
    const named = !!(rep.takeoffBy || rep.landingBy || rep.pilotFlying);
    const tookOff = isPilot(rep.takeoffBy ?? rep.pilotFlying, pilot.fullName);
    const landed = isPilot(rep.landingBy ?? rep.pilotFlying, pilot.fullName);
    setForm((s) => ({
      ...s,
      date: rep.date ?? s.date,
      flightNumber: rep.flightNumber ?? s.flightNumber,
      depIcao: icao(rep.from) ?? s.depIcao,
      arrIcao: icao(rep.to) ?? s.arrIcao,
      out: rep.out ?? s.out,
      off: rep.off ?? s.off,
      on: rep.on ?? s.on,
      in: rep.in ?? s.in,
      aircraftId: plane?.id ?? s.aircraftId,
      registration: plane?.registration ?? rep.registration?.toUpperCase() ?? s.registration,
      ...(named ? { pilotFlying: tookOff || landed, takeoffsDay: tookOff ? 1 : 0, takeoffsNight: 0, landingsDay: landed ? 1 : 0, landingsNight: 0, autoLandings: landed } : {}),
    }));
    if (rep.registration && !plane) Alert.alert(t("report.paste"), t("report.unknownAircraft", { reg: rep.registration }));
  };
  const selectedType = selectedAircraft
    ? aircraftTypes.find((x) => x.id === selectedAircraft.aircraftTypeId)
    : form.typeIcao
      ? aircraftTypes.find((x) => x.icao.toUpperCase() === form.typeIcao.toUpperCase())
      : undefined;

  const noClock = !form.out && !form.off && !form.on && !form.in;
  const keptDuration = existing && !existing.isFstd && !form.isFstd && noClock && !existing.outUtc && !existing.offUtc ? writtenBlock(existing) : 0;
  const input: FlightFormInput = useMemo(
    () => ({
      date: form.date,
      flightNumber: form.flightNumber || undefined,
      operator: form.operator.trim() || undefined,
      depIcao: form.depIcao,
      arrIcao: form.arrIcao,
      out: form.out || undefined,
      off: form.off || undefined,
      on: form.on || undefined,
      in: form.in || undefined,
      // a flight without block times keeps its written flight time even if the field comes back empty: an edit of
      // another field (PF, remarks…) must never set its total to 0
      durationMin: parseDuration(normDuration(form.duration)) ?? (keptDuration || undefined),
      aircraftId: form.aircraftId,
      registration: shownReg,
      aircraftTypeIcao: selectedType?.icao ?? (form.typeIcao || undefined),
      aircraftModel: selectedType ? `${selectedType.manufacturer} ${selectedType.model}` : undefined,
      operation: form.operation ?? selectedAircraft?.defaultOperation ?? (selectedType?.multiPilot ? "multi_pilot" : undefined),
      function: form.function,
      picName: form.picName || undefined,
      ifr: form.ifr,
      nightOverrideMin: form.autoNight ? undefined : (parseDuration(normDuration(form.nightManual)) ?? 0),
      // the override only applies to an IFR flight (the web disables it otherwise)
      ifrOverrideMin: form.ifr ? (parseDuration(normDuration(form.ifrManual)) ?? undefined) : undefined,
      actualImcMin: parseDuration(normDuration(form.actualImc)) ?? undefined,
      xcMin: parseDuration(normDuration(form.xc)) ?? undefined,
      takeoffsDay: form.takeoffsDay,
      takeoffsNight: form.takeoffsNight,
      landingsDay: form.landingsDay,
      landingsNight: form.landingsNight,
      autoLandings: form.autoLandings,
      pilotFlying: form.pilotFlying,
      approaches: form.approaches.filter((a) => a.type.trim() && a.count > 0),
      isFstd: form.isFstd,
      fstdType: form.fstdType || undefined,
      fstdQualification: form.fstdQualification || undefined,
      fstdMin: parseDuration(normDuration(form.fstdMin)) ?? 0,
      remarks: form.remarks || undefined,
      simInstrumentMin: parseDuration(normDuration(form.simInstr)) ?? undefined,
      holdings: form.holdings || undefined,
      hudTakeoffs: form.hudTakeoffs || undefined,
      hudLandings: form.hudLandings || undefined,
      groundTrainingMin: parseDuration(normDuration(form.ground)) ?? undefined,
      soloMin: parseDuration(normDuration(form.solo)) ?? undefined,
      lifusMin: parseDuration(normDuration(form.lifus)) ?? undefined,
      safetyPilotName: form.safetyPilot || undefined,
      purpose: form.purpose || undefined,
      via: form.via.split(/[\s,;-]+/).filter(Boolean),
      loggedShare: form.loggedShare < 1 ? form.loggedShare : undefined,
    }),
    [form, selectedAircraft, selectedType, keptDuration],
  );

  const derived = useMemo(
    () => deriveFlightTimes(input, { airports: lookupAirport, aircraftType: selectedType, aircraft: selectedAircraft }),
    [input, selectedType, selectedAircraft],
  );
  const fmt = (m: number) => formatDuration(m, pilot.timeDisplay);
  const operators = useMemo(() => operatorIndex(flights, aircraft, airlines()), [flights, aircraft]);
  const recognisedOperator = form.isFstd ? undefined : operators.of({ flightNumber: form.flightNumber, registration: selectedAircraft?.registration });
  const locked = !!existing?.locked;
  // what the collapsed "advanced times" header shows: only the values the pilot entered
  const advancedSummary = [
    input.ifrOverrideMin !== undefined ? `${t("flight.ifrTime")} ${formatDuration(input.ifrOverrideMin)}` : "",
    input.actualImcMin ? `IMC ${formatDuration(input.actualImcMin)}` : "",
    input.xcMin ? `XC ${formatDuration(input.xcMin)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  // what is already filled in under "More details", while it is folded
  const detailsSummary = [
    form.flightNumber,
    form.isFstd ? "" : form.operator || recognisedOperator,
    form.loggedShare < 1 ? `${t("flight.loggedShare")} ${shareLabel(form.loggedShare)}` : "",
    form.autoNight ? "" : `${t("flight.night")} ${form.nightManual}`,
    advancedSummary,
    ...form.approaches.filter((a) => a.count > 0).map((a) => (a.count > 1 ? `${a.count} × ${a.type}` : a.type)),
    form.remarks,
  ]
    .filter(Boolean)
    .join(" · ");

  const save = async (voidSignature = false) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) || Number.isNaN(Date.parse(form.date))) return (setError(t("flight.invalidDate")), gear.fail(t("flight.invalidDate")));
    if (!form.isFstd && (!form.depIcao.trim() || !form.arrIcao.trim())) return (setError(t("flight.invalidAirports")), gear.fail(t("flight.invalidAirports")));
    setError(null);
    setSaving(true);
    gear.busy();
    try {
      const { warnings: _w, ...times } = derived;
      const flight: Partial<Flight> = {
        ...existing,
        pilotId: pilot.id,
        date: input.date,
        flightNumber: input.flightNumber,
        // as typed, else as recognised (aircraft, call sign, logbook)
        operator: input.isFstd ? undefined : input.operator ?? recognisedOperator,
        source: existing?.source ?? (rosterEvent ? "roster" : "manual"),
        rosterEventId: existing?.rosterEventId ?? rosterEvent?.id ?? null,
        depIcao: input.depIcao.toUpperCase(),
        arrIcao: input.arrIcao.toUpperCase(),
        aircraftId: input.aircraftId ?? null,
        registration: input.registration,
        aircraftTypeIcao: input.aircraftTypeIcao,
        aircraftModel: input.aircraftModel,
        ...times,
        function: input.function,
        // untouched, it stays as stored (it is part of what a signature covers)
        picName:
          existing && existing.function === input.function && form.picName === (existing.picName ?? "")
            ? existing.picName
            : input.function === "PIC" ? "SELF" : input.picName === "SELF" ? undefined : input.picName,
        // capped at block time, as the web's buildFlight does (FSTD: block time is 0)
        actualImcMin: Math.min(input.actualImcMin ?? 0, times.totalMin),
        xcMin: Math.min(input.xcMin ?? 0, times.totalMin),
        pilotFlying: input.pilotFlying,
        approaches: input.approaches ?? [],
        isFstd: input.isFstd,
        fstdType: input.isFstd ? input.fstdType : undefined,
        fstdQualification: input.isFstd ? input.fstdQualification : undefined,
        fstdMin: input.isFstd ? (input.fstdMin ?? 0) : 0,
        crew: crewFromFields(existing?.crew, { function: form.function, second: form.second, student: form.student, others: form.others, picChanged: form.picName.trim() !== (existing?.picName ?? "") }),
        remarks: input.remarks,
        ...extraFlightFields(input, times.totalMin),
        loggedShare: input.loggedShare,
        signatureId: existing?.signatureId ?? null,
        locked: existing?.locked ?? false,
      };
      // a signed flight: any change of its content voids the signature (as on the website), after a warning
      if (existing?.signatureId) {
        const sig = await store.get("signatures", existing.signatureId);
        const changed = !sig || sig.deletedAt || sig.contentHash !== (await flightHash({ ...existing, ...flight } as Flight));
        if (changed && sig && !sig.deletedAt && !voidSignature) {
          setSaving(false);
          gear.reset();
          Alert.alert(t("flight.voidSigTitle"), t("flight.voidSigBody"), [
            { text: t("common.cancel"), style: "cancel" },
            { text: t("flight.voidSigOk"), style: "destructive", onPress: () => void save(true) },
          ]);
          return;
        }
        if (changed) {
          if (sig && !sig.deletedAt) await put("signatures", { ...sig, deletedAt: new Date().toISOString() });
          flight.signatureId = null;
          flight.locked = false;
        }
      }
      const saved = await put("flights", flight);
      // the flight logged with "I'm flying now" is in the logbook: the one in progress is done
      if (live.live === "1") await saveLive(store, null);
      if (rosterEvent && (!rosterEvent.flightId || !flights.some((f) => f.id === rosterEvent.flightId))) await put("roster_events", { ...rosterEvent, flightId: saved.id });
      // the three greens, then back
      await gear.done();
      router.back();
      // a new flight: what it brought to the logbook
      if (!existing) announceGains([saved.id]);
    } catch (e) {
      gear.fail(t("common.error"));
      Alert.alert(t("common.error"), e instanceof Error && e.message === "read_only" ? t("access.readOnlyBanner") : e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const clockField = (k: Clock, label: I18nKey) => (
    <View style={{ flex: 1, gap: 4 }}>
      <Field
        label={t(label)}
        value={form[k]}
        monoValue
        placeholder="--:--"
        keyboardType="number-pad"
        maxLength={5}
        // digits only on the keypad: "0830" becomes "08:30" as it is typed
        onChangeText={(s) => {
          const d = s.replace(/\D/g, "").slice(0, 4);
          set(k, d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d);
        }}
        onBlur={() => {
          // three digits ("830") mean 08:30
          const d = form[k].replace(/\D/g, "");
          set(k, normClock(d.length === 3 ? `0${d[0]}:${d.slice(1)}` : form[k]));
        }}
        error={!!form[k] && !parseClock(form[k])}
      />
      <Pressable onPress={() => (tap(), set(k, nowClock()))} hitSlop={4} style={{ minHeight: 36, justifyContent: "center" }}>
        <Txt variant="small" color={c.accent}>
          {t("common.now")}
        </Txt>
      </Pressable>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen
        options={{
          title: existing ? t("flight.edit") : t("flight.new"),
          headerRight: () => <Button kind="ghost" small title={t("common.save")} onPress={() => void save()} loading={saving} />,
        }}
      />
      <Screen backdrop>
        {locked ? <Txt color={c.caution}>{t("flight.locked")}</Txt> : null}

        {/* Live preview of the values computed by @cielo/core deriveFlightTimes */}
        {/* nothing to show before a time is given */}
        {existing || derived.totalMin > 0 || input.fstdMin || derived.warnings.length ? (
        <Card style={{ borderColor: c.accent }}>
          <Txt variant="label">{t("flight.preview")}</Txt>
          <Row gap={space.md}>
            <Stat label={t("flight.total")} value={fmt(form.isFstd ? (input.fstdMin ?? 0) : derived.totalMin)} color={c.accent} />
            <Stat label={t("flight.air")} value={fmt(derived.airMin)} />
            <Stat label={t("flight.night")} value={fmt(derived.nightMin)} />
            <Stat label={t("flight.ifrTime")} value={fmt(derived.ifrMin)} />
          </Row>
          <Txt variant="small" mono>
            {t("flight.landings")} ☀ {derived.landingsDay} · ☾ {derived.landingsNight} — T/O ☀ {derived.takeoffsDay} · ☾ {derived.takeoffsNight}
            {form.hudTakeoffs || form.hudLandings ? ` — HUD T/O ${form.hudTakeoffs} · LDG ${form.hudLandings}` : ""}
          </Txt>
          {derived.warnings.map((w) => (
            <Txt key={w} variant="small" color={c.caution}>
              {t(`flight.warn.${w}` as I18nKey)}
            </Txt>
          ))}
        </Card>
        ) : null}

        {!existing ? (
          <Pressable onPress={() => void pasteReport()} style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: c.accent }}>
            <Ionicons name="clipboard-outline" size={15} color={c.accent} />
            <Txt style={{ fontWeight: "700", fontSize: 13.5 }} color={c.accent}>{t("report.paste")}</Txt>
          </Pressable>
        ) : null}

        <Card>
          <ToggleRow label={t("flight.fstd")} value={form.isFstd} onChange={(v) => set("isFstd", v)} />
          <DateField label={t("flight.date")} value={form.date} onChange={(v) => set("date", v)} />
          <Row>
            <Chip label={t("common.today")} selected={form.date === todayUtc()} onPress={() => set("date", todayUtc())} />
            <Chip
              label={t("common.yesterday")}
              selected={form.date === addDays(todayUtc(), -1)}
              onPress={() => set("date", addDays(todayUtc(), -1))}
            />
          </Row>
        </Card>

        {form.isFstd ? (
          <Card>
            <Field label={t("flight.fstdType")} value={form.fstdType} autoCapitalize="characters" onChangeText={(s) => set("fstdType", s)} />
            <Field label={t("flight.fstdQualification")} value={form.fstdQualification} onChangeText={(s) => set("fstdQualification", s)} />
            <DurationField label={t("flight.fstdMin")} value={form.fstdMin} onChange={(s) => set("fstdMin", s)} />
          </Card>
        ) : null}

        <Card>
          <Coach id="flight.route">
          <Row style={{ alignItems: "flex-start" }} gap={space.md}>
            <AirportField label={t("flight.dep")} value={form.depIcao} onChange={(v) => set("depIcao", v)} />
            <AirportField label={t("flight.arr")} value={form.arrIcao} onChange={(v) => set("arrIcao", v)} />
          </Row>
          </Coach>
          <Txt variant="small">{t("flight.clocksHint")}</Txt>
          <Coach id="flight.clocks">
          <Row gap={space.sm} style={{ alignItems: "flex-start" }}>
            {clockField("out", "flight.out")}
            {clockField("off", "flight.off")}
            {clockField("on", "flight.on")}
            {clockField("in", "flight.in")}
          </Row>
          </Coach>
          {/* no times (an imported line, a paper page): the flight time as written, counted in every total */}
          {!form.isFstd && !(form.out || form.off) && !(form.in || form.on) ? (
            <>
              <DurationField label={t("flight.durationNoTimes")} value={form.duration} onChange={(v) => set("duration", v)} />
              <Txt variant="small">{t("flight.durationNoTimesHint")}</Txt>
            </>
          ) : null}
          {/* actual times of the aircraft's flights that day, from FlightAware */}
          <FlightAwareFill
            registration={shownReg}
            date={form.date}
            onPick={(f) =>
              setForm((s) => ({
                ...s,
                // a flight of yesterday found from a search for today: the flight's own date
                date: (f.out ?? f.off)?.slice(0, 10) || s.date,
                depIcao: f.dep && /^[A-Z]{4}$/.test(f.dep) ? f.dep : s.depIcao,
                arrIcao: f.arr && /^[A-Z]{4}$/.test(f.arr) ? f.arr : s.arrIcao,
                out: f.out ? formatClock(f.out) : s.out,
                off: f.off ? formatClock(f.off) : s.off,
                on: f.on ? formatClock(f.on) : s.on,
                in: f.in ? formatClock(f.in) : s.in,
                // the airline's flight number (AF1234), else the callsign unless it is only the registration
                flightNumber: s.flightNumber || f.flightNumber || (f.ident && !/^[A-Z]-?[A-Z0-9]{3,5}$/.test(f.ident) ? f.ident : ""),
              }))
            }
          />
        </Card>

        <Card>
          <Txt variant="label">{t("flight.aircraft")}</Txt>
          <Coach id="flight.aircraft">
          <Pressable
            onPress={() => setPicker(true)}
            style={({ pressed }) => ({
              borderWidth: 1,
              borderColor: c.border,
              borderRadius: 10,
              padding: space.md,
              backgroundColor: c.bg,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Txt style={selectedAircraft || shownReg ? mono : undefined} color={selectedAircraft || shownReg ? c.text : c.muted}>
              {selectedAircraft ? aircraftLabel(selectedAircraft, aircraftTypes) : shownReg ?? t("flight.chooseAircraft")}
            </Txt>
            {selectedType ? (
              <Txt variant="small">
                {selectedType.manufacturer} {selectedType.model}
              </Txt>
            ) : null}
          </Pressable>
          </Coach>
          {details ? <AircraftPhoto registration={shownReg} /> : null}
          {!selectedAircraft ? (
            <AircraftTypeField
              types={aircraftTypes}
              label={t("flight.typeOnly")}
              hint={form.typeIcao ? `${t("flight.typeChosen")} ${selectedType ? `${selectedType.manufacturer} ${selectedType.model} (${selectedType.icao})` : form.typeIcao}` : t("flight.typeOnlyHint")}
              onPick={(ty) => set("typeIcao", ty.icao)}
              onCreate={(q) => setNewType(customTypeSeed(q))}
            />
          ) : null}
          {!selectedAircraft && newType ? (
            <CustomTypeForm
              initial={newType}
              onCancel={() => setNewType(null)}
              onCreated={(ty) => {
                setNewType(null);
                set("typeIcao", ty.icao);
              }}
            />
          ) : null}
          <Txt variant="label">{t("flight.function")}</Txt>
          <Row style={{ flexWrap: "wrap" }}>
            {PILOT_FUNCTIONS.map((fn) => (
              <Chip key={fn} label={fn} selected={form.function === fn} onPress={() => set("function", fn)} />
            ))}
          </Row>
          {form.function !== "PIC" ? <CrewField label={t("flight.picName")} value={form.picName === "SELF" ? "" : form.picName} onChange={(s) => set("picName", s)} people={people} /> : null}
          {inCommand(form.function) && (form.function !== "PIC" || !!crewFields({ function: "PIC", crew: existing?.crew ?? [] }).student) ? (
            <CrewField label={t("flight.student")} value={form.student} onChange={(s) => set("student", s)} people={people} />
          ) : null}
          {inCommand(form.function) ? (
            <Coach id="flight.sic">
              <CrewField label={t("flight.sic")} value={form.second} onChange={(s) => set("second", s)} people={people} />
            </Coach>
          ) : null}
          <CrewField list label={t("flight.otherCrew")} placeholder={t("flight.otherCrewHint")} value={form.others} onChange={(s) => set("others", s)} people={people} />
          <ToggleRow label={t("flight.ifr")} value={form.ifr} onChange={(v) => set("ifr", v)} />
          <ToggleRow label={t("flight.pilotFlying")} value={form.pilotFlying} onChange={(v) => setForm((s) => withPilotFlying(s, v))} />
          <ToggleRow label={t("flight.autoLandings")} value={form.autoLandings} onChange={(v) => set("autoLandings", v)} />
          {!form.autoLandings ? (
            <View style={{ gap: space.md }}>
              <Row gap={space.md}>
                <Stepper label={t("flight.takeoffsDay")} value={form.takeoffsDay} onChange={(v) => set("takeoffsDay", v)} />
                <Stepper label={t("flight.takeoffsNight")} value={form.takeoffsNight} onChange={(v) => set("takeoffsNight", v)} />
              </Row>
              <Row gap={space.md}>
                <Stepper label={t("flight.landingsDay")} value={form.landingsDay} onChange={(v) => set("landingsDay", v)} />
                <Stepper label={t("flight.landingsNight")} value={form.landingsNight} onChange={(v) => set("landingsNight", v)} />
              </Row>
            </View>
          ) : null}
          {hudPilot ? (
            <Row gap={space.md}>
              <Stepper label={t("flight.x.hudTakeoffs")} value={form.hudTakeoffs} onChange={(v) => set("hudTakeoffs", v)} />
              <Stepper label={t("flight.x.hudLandings")} value={form.hudLandings} onChange={(v) => set("hudLandings", v)} />
            </Row>
          ) : null}
        </Card>

        {/* what this pilot's authority requires stays in sight */}
        {wantedExtras ? <ExtraEntries form={form} set={set} /> : null}

        {/* the rest, folded: most flights are saved without it */}
        <Coach id="flight.more">
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: details }} onPress={toggleDetails} style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: space.lg }}>
          <Row style={{ justifyContent: "space-between" }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt style={{ fontWeight: "700" }} color={c.accent}>{t("flight.more")}</Txt>
              {!details ? <Txt variant="small">{detailsSummary || t("flight.moreHint")}</Txt> : null}
            </View>
            <Ionicons name={details ? "chevron-up" : "chevron-down"} size={18} color={c.accent} />
          </Row>
        </Pressable>
        </Coach>
        {details ? (
          <>
        <Card>
          <Field
            label={t("flight.flightNumber")}
            value={form.flightNumber}
            monoValue
            autoCapitalize="characters"
            autoCorrect={false}
            onChangeText={(s) => set("flightNumber", s)}
            placeholder="AFR1234"
          />
          {!form.isFstd ? (
            <View style={{ gap: 4 }}>
              <Txt variant="label">{t("flight.operator")}</Txt>
              <OperatorField value={form.operator} onChange={(s) => set("operator", s)} known={operators.all} placeholder={recognisedOperator ?? t("flight.operatorPh")} />
              {!form.operator && recognisedOperator ? <Txt variant="small">{t("flight.operatorRecognised")}</Txt> : null}
            </View>
          ) : null}
          <Segmented<OperationMode>
            label={t("flight.operation")}
            value={form.operation ?? selectedAircraft?.defaultOperation ?? (selectedType?.multiPilot ? "multi_pilot" : "single_pilot")}
            onChange={(v) => set("operation", v)}
            options={[
              { value: "single_pilot", label: t("flight.singlePilot") },
              { value: "multi_pilot", label: t("flight.multiPilot") },
            ]}
          />
          {(form.operation ?? selectedAircraft?.defaultOperation ?? (selectedType?.multiPilot ? "multi_pilot" : "single_pilot")) === "multi_pilot" ? (
            <Segmented<string>
              label={t("flight.loggedShare")}
              value={shareLabel(form.loggedShare)}
              onChange={(x) => set("loggedShare", LOGGED_SHARES.find((sh) => shareLabel(sh) === x) ?? 1)}
              options={LOGGED_SHARES.map((sh) => ({ value: shareLabel(sh), label: sh === 1 ? t("flight.loggedAll") : shareLabel(sh) }))}
            />
          ) : null}
          <ToggleRow label={t("flight.autoNight")} value={form.autoNight} onChange={(v) => set("autoNight", v)} />
          {!form.autoNight ? (
            <DurationField label={t("flight.nightManual")} value={form.nightManual} onChange={(s) => set("nightManual", s)} />
          ) : null}
        </Card>

        {!form.isFstd ? (
          <Card>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: advanced }}
              onPress={() => (tap(), setAdvanced((x) => !x))}
              hitSlop={6}
            >
              <Row style={{ justifyContent: "space-between" }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt variant="label">{t("flight.advanced")}</Txt>
                  {!advanced ? (
                    <Txt variant="small" mono={!!advancedSummary}>
                      {advancedSummary || t("flight.advancedAuto")}
                    </Txt>
                  ) : null}
                </View>
                <Txt color={c.accent}>{advanced ? "▴" : "▾"}</Txt>
              </Row>
            </Pressable>
            {advanced ? (
              <>
                <Txt variant="small">{t("flight.advancedHint")}</Txt>
                {form.ifr ? (
                  <DurationField
                    label={t("flight.ifrOverride")}
                    hint={t("flight.ifrOverrideHint", { time: fmt(derived.totalMin) })}
                    value={form.ifrManual}
                    onChange={(s) => set("ifrManual", s)}
                  />
                ) : (
                  <Txt variant="small">{t("flight.ifrOverrideOff")}</Txt>
                )}
                <DurationField label={t("flight.actualImc")} hint={t("flight.cappedHint")} value={form.actualImc} onChange={(s) => set("actualImc", s)} />
                <DurationField label={t("flight.xc")} hint={t("flight.cappedHint")} value={form.xc} onChange={(s) => set("xc", s)} />
              </>
            ) : null}
          </Card>
        ) : null}

        <Card>
          <Txt variant="label">{t("flight.approaches")}</Txt>
          {form.approaches.map((a, i) => {
            const update = (patch: Partial<Approach>) =>
              set(
                "approaches",
                form.approaches.map((x, j) => (j === i ? { ...x, ...patch } : x)),
              );
            return (
              // one approach on two lines: its type across the width, then runway, airfield and how many (all in one
              // line, the four overlapped on a phone)
              <View key={i} style={{ gap: space.sm, paddingTop: i ? space.sm : 0, borderTopWidth: i ? 0.5 : 0, borderTopColor: c.text + "22" }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs }}>
                  {(APPROACH_TYPES.includes(a.type) ? APPROACH_TYPES : [a.type, ...APPROACH_TYPES]).map((ty) => (
                    <Chip key={ty} label={ty} selected={a.type === ty} onPress={() => update({ type: ty })} />
                  ))}
                </ScrollView>
                <Row style={{ alignItems: "flex-end", gap: space.sm }}>
                  <Field
                    style={{ flex: 1 }}
                    label={t("flight.runway")}
                    value={a.runway ?? ""}
                    placeholder="08R"
                    monoValue
                    autoCapitalize="characters"
                    onChangeText={(s) => update({ runway: s || undefined })}
                  />
                  <Field
                    style={{ flex: 1 }}
                    label={t("flight.approachAirport")}
                    value={a.airport ?? ""}
                    placeholder={form.arrIcao || "ICAO"}
                    monoValue
                    autoCapitalize="characters"
                    maxLength={4}
                    onChangeText={(s) => update({ airport: s.toUpperCase().replace(/[^A-Z0-9]/g, "") || undefined })}
                  />
                  <Stepper label="×" value={a.count} onChange={(v) => update({ count: v })} />
                  <Pressable
                    hitSlop={8}
                    accessibilityLabel={t("common.delete")}
                    onPress={() => set("approaches", form.approaches.filter((_, j) => j !== i))}
                    style={{ paddingBottom: 10 }}
                  >
                    <Ionicons name="trash-outline" size={18} color={c.muted} />
                  </Pressable>
                </Row>
              </View>
            );
          })}
          <Button
            kind="secondary"
            small
            title={t("flight.addApproach")}
            onPress={() => set("approaches", [...form.approaches, { type: form.ifr ? "ILS CAT I" : "Visual", count: 1 }])}
          />
        </Card>

        {wantedExtras ? null : <ExtraEntries form={form} set={set} />}

        <Card>
          <Field label={t("flight.remarks")} value={form.remarks} multiline onChangeText={(s) => set("remarks", s)} />
        </Card>
          </>
        ) : null}

        {existing && !existing.isFstd ? <FlightTrackCard flightId={existing.id} /> : null}
        {existing ? <FlightSignature flight={existing} /> : null}
        {existing ? <FlightHistory flight={existing} /> : null}

        {error && gear.phase !== "error" ? <Txt color={c.warning}>{error}</Txt> : null}
        <Coach id="flight.save">
          <GearButton phase={gear.phase} message={gear.message} label={t("common.save")} doneLabel={t("gear.flightSaved")} onPress={() => void save()} />
        </Coach>
      </Screen>
      <CoachLayer />

      <AircraftPicker
        visible={picker}
        onClose={() => setPicker(false)}
        onPick={(a) => {
          const type = aircraftTypes.find((x) => x.id === a.aircraftTypeId);
          setForm((s) => ({ ...s, aircraftId: a.id, registration: a.registration, ifr: existing ? s.ifr : defaultIfrFor(pilot.defaultIfr, type) }));
          setPicker(false);
        }}
      />
    </KeyboardAvoidingView>
  );
}

/**
 * Entries some authorities require beyond the EASA columns (FAA, CASA, New Zealand, Canada): open when the
 * pilot's authority asks for them, folded otherwise.
 */
function ExtraEntries({ form, set }: { form: FormState; set: <K extends keyof FormState>(k: K, v: FormState[K]) => void }) {
  const { t, pilot } = useApp();
  const c = useTheme();
  const wanted = extraFieldsFor(frameworkOf(pilot), pilot.authority);
  const filled = !!(form.simInstr || form.holdings || form.ground || form.solo || form.lifus || form.safetyPilot || form.purpose || form.via);
  const [open, setOpen] = useState(wanted.length > 0 || filled);
  // the HUD counts are with the takeoffs and landings, not here
  const order = [...wanted, ...EXTRA_FLIGHT_FIELDS.filter((k) => !wanted.includes(k))].filter((k) => k !== "hudTakeoffs" && k !== "hudLandings");
  const field = (k: (typeof EXTRA_FLIGHT_FIELDS)[number]) => {
    switch (k) {
      case "simInstrumentMin":
        return <DurationField key={k} label={t("flight.x.simInstrumentMin")} hint={t("flight.cappedHint")} value={form.simInstr} onChange={(s) => set("simInstr", s)} />;
      case "groundTrainingMin":
        return <DurationField key={k} label={t("flight.x.groundTrainingMin")} hint={t("flight.x.groundHint")} value={form.ground} onChange={(s) => set("ground", s)} />;
      case "lifusMin":
        return <DurationField key={k} label={t("flight.x.lifusMin")} hint={t("flight.x.lifusHint")} value={form.lifus} onChange={(s) => set("lifus", s)} />;
      case "soloMin":
        return <DurationField key={k} label={t("flight.x.soloMin")} hint={t("flight.cappedHint")} value={form.solo} onChange={(s) => set("solo", s)} />;
      case "holdings":
      case "hudTakeoffs":
      case "hudLandings":
        return (
          <Row key={k} style={{ justifyContent: "space-between", alignItems: "center" }}>
            <Txt variant="label">{t(`flight.x.${k}`)}</Txt>
            <Stepper label="" value={form[k]} onChange={(v) => set(k, v)} />
          </Row>
        );
      case "safetyPilotName":
        return <Field key={k} label={t("flight.x.safetyPilotName")} value={form.safetyPilot} autoCapitalize="words" onChangeText={(s) => set("safetyPilot", s)} />;
      case "purpose":
        return <Field key={k} label={t("flight.x.purpose")} value={form.purpose} onChangeText={(s) => set("purpose", s)} />;
      case "via":
        return <Field key={k} label={t("flight.x.via")} value={form.via} placeholder="LFLY LFMN" monoValue autoCapitalize="characters" onChangeText={(s) => set("via", s.toUpperCase())} />;
    }
  };
  return (
    <Card>
      <Pressable onPress={() => setOpen((x) => !x)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <Row style={{ justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt variant="label">{t("flight.x.title")}</Txt>
            <Txt variant="small">{wanted.length ? t("flight.x.hintAuthority", { authority: pilot.authority ?? "" }) : t("flight.x.hint")}</Txt>
          </View>
          <Txt color={c.accent}>{open ? "▴" : "▾"}</Txt>
        </Row>
      </Pressable>
      {open ? order.map(field) : null}
    </Card>
  );
}
