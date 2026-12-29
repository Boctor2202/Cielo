/**
 * Geardown domain model.
 * Conventions: every duration is an integer number of minutes, every instant
 * is an ISO-8601 UTC string. Synced records carry id/createdAt/updatedAt/deletedAt.
 */

export type UUID = string;
export type ISODateTime = string; // 2026-11-10T08:35:00.000Z
export type ISODate = string; // 2026-11-10

export interface SyncedRecord {
  id: UUID;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  deletedAt?: ISODateTime | null;
}

/** The languages of the app and the site. English is the default (and the fallback of any missing text). */
export const LOCALES = ["en", "fr", "es", "de"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";
/** A language code ("fr-CA", "de", "pt") to one of ours, English otherwise. */
export const toLocale = (code: string | null | undefined): Locale => {
  const c = (code ?? "").slice(0, 2).toLowerCase();
  return (LOCALES as readonly string[]).includes(c) ? (c as Locale) : DEFAULT_LOCALE;
};
/** The BCP 47 tag used for dates and numbers. */
export const INTL_TAG: Record<Locale, string> = { en: "en-GB", fr: "fr-FR", es: "es-ES", de: "de-DE" };
export type RegulatoryFramework = "EASA" | "FAA" | "CASA";
export type SubscriptionTier = "free" | "basic" | "premium";
export type SubscriptionSource = "stripe" | "apple" | "google" | null;
export type TimeDisplay = "hhmm" | "decimal";

/** Pilot function on a given flight. */
export type PilotFunction = "PIC" | "SIC" | "PICUS" | "DUAL" | "FI" | "FE";
export const PILOT_FUNCTIONS: PilotFunction[] = ["PIC", "SIC", "PICUS", "DUAL", "FI", "FE"];

export type IfrDefault = "never" | "always" | "ask";
export type PilotFlyingRule = "always" | "never" | "alternate";

export interface Pilot extends SyncedRecord {
  email: string;
  fullName: string;
  displayName?: string;
  locale: Locale;
  regulatoryFramework: RegulatoryFramework;
  homeBaseIcao?: string;
  /** flight time limitation scheme: EASA ORO.FTL, EU-OPS Subpart Q (business aviation, air taxi) or none */
  ftlRegime?: FtlRegime;
  /** FTL estimate: minutes between report and first off-block (unset: default) */
  ftlReportMin?: number;
  /** FTL estimate: minutes between last on-block and end of duty (unset: default) */
  ftlReleaseMin?: number;
  /** FTL reference IANA time zone chosen by the pilot (unset: the home base airport's zone) */
  ftlTimezone?: string;
  /** main licensing authority (REGULATORS id: EASA, UKCAA, FAA, TCCA, GCAA…); regulatoryFramework follows it */
  authority?: string;
  /** goals set by the pilot (unset: the automatic milestones) */
  goals?: PilotGoal[];
  licenceNumber?: string;
  defaultFunction: PilotFunction;
  defaultIfr: IfrDefault;
  defaultPilotFlying: PilotFlyingRule;
  timeDisplay: TimeDisplay;
  /** the pilot's saved signature (SVG or PNG data URL), drawn once and used to sign flights */
  signatureDataUrl?: string;
  /** the role the pilot signs in with the saved signature */
  signatureRole?: "instructor" | "captain" | "examiner" | "other";
  /** own flights dated from this day are signed automatically with the saved signature (null: off) */
  autoSignFrom?: ISODate | null;
  /** Profile photo: small square JPEG data URL, resized on the device */
  photoDataUrl?: string;
  /** Position, e.g. "Captain", "First Officer", "Flight Instructor" */
  rank?: string;
  employer?: string;
  /** ISO 3166-1 alpha-2 */
  nationality?: string;
  birthDate?: ISODate | null;
  /** aircraft types the pilot currently flies (ICAO designators), chosen by the pilot */
  currentTypes?: string[] | null;
  /** the CV draft (a CvProfile from @cielo/cv), synced between devices */
  cv?: Record<string, unknown> | null;
  /** the Overview layout: widgets shown, their order and size (shared by the website and the app) */
  /** widgets: the Overview layout; dropped: widgets offered automatically that the pilot took off (the HUD one) */
  dashboard?: { widgets: { id: string; size?: "s" | "l" }[]; dropped?: string[] } | null;
  /** the app's look (theme, accent, backgrounds), kept on the account so it follows the pilot across devices */
  appearance?: { theme?: "dark" | "light" | "system"; accent?: string; dark?: string; light?: string } | null;
  phone?: string;
  bio?: string;
  subscriptionTier: SubscriptionTier;
  subscriptionSource: SubscriptionSource;
  subscriptionExpiresAt?: ISODateTime | null;
  /** Start of the free trial (server-owned): an address's first account, so a re-created account gets no new one */
  trialStartedAt?: ISODateTime | null;
}

export type AircraftCategory = "airplane" | "helicopter" | "glider" | "tmg" | "balloon" | "airship" | "ulm";
export type EngineType = "piston" | "turboprop" | "jet" | "turboshaft" | "electric" | "none";

export interface AircraftType extends SyncedRecord {
  /** ICAO type designator, e.g. A320, C172, PC12 */
  icao: string;
  manufacturer: string;
  model: string;
  category: AircraftCategory;
  engineType: EngineType;
  engineCount: number;
  /** Certified for multi-pilot operation */
  multiPilot: boolean;
  /** SEP(L), MEP(L), TR A320... */
  classOrTypeRating?: string;
  /** null = public reference data */
  ownerPilotId?: UUID | null;
}

export type OperationMode = "single_pilot" | "multi_pilot";

export interface Aircraft extends SyncedRecord {
  pilotId: UUID;
  registration: string;
  aircraftTypeId: UUID;
  variant?: string;
  operator?: string;
  complex?: boolean;
  highPerformance?: boolean;
  tailwheel?: boolean;
  defaultOperation: OperationMode;
  notes?: string;
  /** 24-bit ICAO (Mode S) address in hex, learned from ADS-B; used to fetch flight tracks */
  icaoHex?: string;
}

export interface Airport {
  id: UUID | string;
  icao: string;
  iata?: string;
  name: string;
  city?: string;
  country: string;
  lat: number;
  lon: number;
  elevationFt?: number;
  timezone?: string;
  /** 3 large airport, 2 medium, 1 small aerodrome (reference data only) */
  size?: number;
  ownerPilotId?: UUID | null;
}

export interface Approach {
  type: string; // ILS CAT I, RNP, VOR...
  runway?: string;
  count: number;
  /** where it was flown (ICAO), required by 14 CFR 61.51 for IFR currency */
  airport?: string;
}

export interface CrewMember {
  name: string;
  role: string;
}

export type FlightSource = "manual" | "import" | "roster" | "scan";

export interface Flight extends SyncedRecord {
  pilotId: UUID;
  /** UTC date of off-block */
  date: ISODate;
  flightNumber?: string;
  /** who operated the flight (airline, charter or private operator) */
  operator?: string;
  source: FlightSource;
  rosterEventId?: UUID | null;

  depIcao: string;
  arrIcao: string;
  outUtc?: ISODateTime | null;
  offUtc?: ISODateTime | null;
  onUtc?: ISODateTime | null;
  inUtc?: ISODateTime | null;

  aircraftId?: UUID | null;
  /** snapshots so the logbook stays exact if the aircraft record changes */
  registration?: string;
  aircraftTypeIcao?: string;
  aircraftModel?: string;

  totalMin: number;
  airMin: number;
  singlePilotSeMin: number;
  singlePilotMeMin: number;
  multiPilotMin: number;

  function: PilotFunction;
  picName?: string;
  picMin: number;
  picusMin: number;
  copilotMin: number;
  dualMin: number;
  instructorMin: number;
  examinerMin: number;

  nightMin: number;
  ifrMin: number;
  actualImcMin: number;
  xcMin: number;
  nightCalc: "auto" | "manual";

  takeoffsDay: number;
  takeoffsNight: number;
  landingsDay: number;
  landingsNight: number;
  pilotFlying: boolean;

  approaches: Approach[];

  isFstd: boolean;
  fstdType?: string;
  fstdQualification?: string;
  fstdMin: number;

  crew: CrewMember[];
  remarks?: string;
  signatureId?: UUID | null;
  locked: boolean;

  /* Entries some authorities require beyond the EASA columns (all optional) */
  /** simulated instrument time, under a hood or view-limiting device (FAA, CASA, NZ) */
  simInstrumentMin?: number;
  /** holding procedures flown (FAA 61.57 IFR currency) */
  holdings?: number;
  /** takeoffs and landings flown with the head-up display (HUD recency, Air France SAB codes H, G, K) */
  hudTakeoffs?: number;
  hudLandings?: number;
  /** ground training received, not flight time (FAA 61.51(b)(3)) */
  groundTrainingMin?: number;
  /** solo flight time (FAA, Transport Canada) */
  soloMin?: number;
  /** line flying under supervision (EASA ORO.FC.220, line training): part of the flight, on top of its function time */
  lifusMin?: number;
  /** safety pilot or instructor on board (FAA simulated instrument, NZ 61.29) */
  safetyPilotName?: string;
  /** purpose of the flight (NZ 61.29: training, cross-country, check…) */
  purpose?: string;
  /** intermediate stops, ICAO (NZ, Canada) */
  via?: string[];
  /** augmented crew: share of the block time logged (1/2, 1/3, 2/3, 1/4); absent = all of it */
  loggedShare?: number;
}

export interface Signature extends SyncedRecord {
  pilotId: UUID;
  flightId: UUID;
  signerName: string;
  signerRole: "instructor" | "captain" | "examiner" | "other";
  signerLicenceNumber?: string;
  signedAt: ISODateTime;
  imageDataUrl: string;
  /** SHA-256 of the canonical flight content at signing time */
  contentHash: string;
}

/** Totals carried forward from a previous (paper) logbook. */
export interface OpeningBalance extends SyncedRecord {
  pilotId: UUID;
  asOfDate: ISODate;
  label?: string;
  aircraftTypeIcao?: string | null;
  totalMin: number;
  singlePilotSeMin: number;
  singlePilotMeMin: number;
  multiPilotMin: number;
  picMin: number;
  copilotMin: number;
  dualMin: number;
  instructorMin: number;
  nightMin: number;
  ifrMin: number;
  landingsDay: number;
  landingsNight: number;
  /** takeoffs by day and night (absent on rows made before they were kept) */
  takeoffsDay?: number;
  takeoffsNight?: number;
  fstdMin: number;
}

/**
 * A logbook endorsement (FAA, AC 61-65K): received from an instructor (signed on the pilot's screen, by link,
 * or copied from paper), or given by the pilot as an instructor (their record under 14 CFR 61.189).
 */
export interface Endorsement extends SyncedRecord {
  pilotId: UUID;
  direction: "received" | "given";
  /** "A.6" for an AC 61-65K sample endorsement, "custom" otherwise */
  templateId: string;
  title: string;
  regulation?: string;
  /** the endorsement as signed, its [brackets] filled in */
  text: string;
  /** the endorsed pilot (the student, for an endorsement given) */
  studentName: string;
  aircraft?: string;
  issuedOn: ISODate;
  /** limited endorsements (solo 90 days…); the flight review is due 24 calendar months later */
  expiresOn?: ISODate | null;
  instructorName?: string;
  /** CFI or ground instructor certificate number */
  instructorCertificate?: string;
  /** "RE": flight instructor recent experience end date; "Exp": certificate expiration; none for a ground instructor */
  instructorCertKind?: "RE" | "Exp" | null;
  instructorCertDate?: ISODate | null;
  /** signature drawn by the instructor (SVG or PNG data URL) and when */
  signatureImage?: string;
  signedAt?: ISODateTime | null;
  /** SHA-256 of the signed content: a change after signing shows */
  contentHash?: string;
  source: "here" | "link" | "paper";
  /** photo or scan of a paper endorsement */
  attachmentDataUrl?: string;
  /** endorsements given: the kind of test and its result (14 CFR 61.189(b)) */
  testKind?: string;
  testResult?: string;
  notes?: string;
}

export type LicenseKind =
  | "licence"
  | "medical"
  /** legacy: ratings recorded before class / type / additional ratings were told apart (shown as type ratings) */
  | "rating"
  | "class_rating"
  | "type_rating"
  | "skill_rating"
  | "endorsement"
  | "language"
  | "radio"
  | "insurance"
  | "other";

export interface License extends SyncedRecord {
  pilotId: UUID;
  kind: LicenseKind;
  /** PPL(A), CPL(A), ATPL(A), LAPL(A), CLASS1, SEP(L), MEP(L), TR A320, IR(A), FI(A), NVFR, LPE... */
  code: string;
  authority?: string;
  number?: string;
  issuedOn?: ISODate | null;
  validUntil?: ISODate | null;
  lastCheckOn?: ISODate | null;
  alertDays: number[];
  notes?: string;
  attachmentDataUrl?: string;
}

export type RosterSource = "csv" | "ical" | "ical_url" | "manual";

export interface Roster extends SyncedRecord {
  pilotId: UUID;
  source: RosterSource;
  fileName?: string;
  periodStart?: ISODate;
  periodEnd?: ISODate;
  importedAt: ISODateTime;
}

export type RosterEventKind = "FLIGHT" | "DEADHEAD" | "STANDBY" | "SIM" | "GROUND" | "OFF" | "REST" | "LEAVE" | "OTHER";

export interface RosterEvent extends SyncedRecord {
  pilotId: UUID;
  rosterId?: UUID | null;
  kind: RosterEventKind;
  title?: string;
  reportUtc?: ISODateTime | null;
  startUtc: ISODateTime;
  endUtc: ISODateTime;
  debriefUtc?: ISODateTime | null;
  flightNumber?: string;
  depIcao?: string;
  arrIcao?: string;
  aircraftReg?: string;
  aircraftTypeIcao?: string;
  crew?: CrewMember[];
  flightId?: UUID | null;
  externalUid?: string;
  /** an option: planned but not confirmed yet (shown apart, left out of duty-time limits) */
  tentative?: boolean;
}

export type RevisionAction = "create" | "update" | "delete" | "restore" | "sign" | "unsign";

/** One change to a flight, kept for the logbook's audit trail (field by field, old and new value). */
export interface FlightRevision extends SyncedRecord {
  pilotId: UUID;
  flightId: UUID;
  /** when the change was made */
  at: ISODateTime;
  action: RevisionAction;
  /** where it was made: the app, the website, an import, or the server (a signature by another pilot or by link) */
  source: "ios" | "android" | "web" | "import" | "server";
  changes: { field: string; from: unknown; to: unknown }[];
}

/** A point of a recorded track: [unix seconds, lat, lon, barometric altitude ft (null on the ground), ground speed kt]. */
export type TrackPoint = [number, number, number, number | null, number | null];

/** The real track of a logged flight (ADS-B), stored apart from the flight so the logbook stays light. id = flight id. */
export interface FlightTrack extends SyncedRecord {
  pilotId: UUID;
  flightId: UUID;
  /** ICAO address of the aircraft */
  hex: string;
  source: "adsb.lol" | "flightaware";
  /** simplified track, oldest first */
  points: TrackPoint[];
  fetchedAt: ISODateTime;
}

export interface Layover extends SyncedRecord {
  pilotId: UUID;
  airportIcao: string;
  rosterEventId?: UUID | null;
  arrivalUtc?: ISODateTime | null;
  departureUtc?: ISODateTime | null;
  hotelName?: string;
  /** Google place ID of the crew hotel (the only Google data we may store) */
  hotelPlaceId?: string;
  address?: string;
  phone?: string;
  notes?: string;
  contacts: { name: string; phone?: string; role?: string }[];
}

export type FtlRegime = "oro" | "subq" | "none";

export type GoalKind = "total" | "pic" | "type" | "multiPilot" | "jet" | "night" | "ifr" | "landings";

/** A goal the pilot sets: hours (minutes stored) or a count, optionally by a date, optionally on one type. */
export interface PilotGoal {
  id: string;
  kind: GoalKind;
  /** minutes for hour goals, a count for landings */
  target: number;
  /** ICAO type designator, for kind "type" */
  icao?: string;
  /** deadline YYYY-MM-DD */
  by?: string;
}

/** Text kept in some languages only: the one for this language, English otherwise. */
export const pick = <T,>(byLocale: { en: T } & Partial<Record<Locale, T>>, locale: string | null | undefined): T =>
  (byLocale as Partial<Record<string, T>>)[locale ?? ""] ?? byLocale.en;
/** The BCP 47 tag of a language code, for Intl (British English by default). */
export const intlTag = (locale: string | null | undefined): string => INTL_TAG[toLocale(locale)];
/** The same for amounts in euros: English uses the Irish format (€8.99). */
export const moneyTag = (locale: string | null | undefined): string => (toLocale(locale) === "en" ? "en-IE" : INTL_TAG[toLocale(locale)]);
