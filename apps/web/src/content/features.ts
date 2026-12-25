import { BadgeCheck, Bot, Briefcase, CalendarClock, CalendarRange, ClipboardList, CloudOff, FileDown, FileSignature, FileUser, Hotel, Map, Moon, PenLine, ScanSearch, Upload } from "lucide-react";

/** The features of the site, each with a page of its own (/features/<slug>, the same slug in every language). */
export const FEATURE_KEYS = ["logbook", "import", "audit", "roger", "licenses", "ftl", "roster", "prebrief", "sleep", "stats", "layovers", "signature", "faa", "offline", "jobs", "cv"] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export const FEATURE_ICONS = { prebrief: ClipboardList, sleep: Moon, roger: Bot, faa: FileSignature, roster: CalendarRange, layovers: Hotel, logbook: FileDown, import: Upload, audit: ScanSearch, licenses: BadgeCheck, ftl: CalendarClock, stats: Map, signature: PenLine, offline: CloudOff, jobs: Briefcase, cv: FileUser } satisfies Record<FeatureKey, unknown>;

export const FEATURE_SLUGS: Record<FeatureKey, string> = {
  logbook: "electronic-pilot-logbook",
  import: "logbook-import",
  audit: "logbook-audit",
  roger: "roger-assistant",
  licenses: "licences-medical",
  ftl: "ftl-rest-limits",
  roster: "roster-sync",
  prebrief: "notam-weather-briefing",
  sleep: "sleep-fatigue",
  stats: "statistics",
  layovers: "layovers",
  signature: "flight-signature",
  faa: "faa-endorsements-8710",
  offline: "offline-sync",
  jobs: "pilot-jobs",
  cv: "pilot-cv",
};

export const featureBySlug = (slug: string) => FEATURE_KEYS.find((k) => FEATURE_SLUGS[k] === slug);

/** the menu's columns */
export const FEATURE_GROUPS: { key: "logbook" | "flying" | "career"; items: FeatureKey[] }[] = [
  { key: "logbook", items: ["logbook", "import", "audit", "signature", "faa", "offline"] },
  { key: "flying", items: ["roster", "ftl", "prebrief", "sleep", "layovers", "roger"] },
  { key: "career", items: ["licenses", "stats", "cv", "jobs"] },
];

/** the plan that includes each feature (none shown when it depends on the use) */
export const FEATURE_PLAN: Partial<Record<FeatureKey, "basic" | "max">> = {
  logbook: "basic", import: "basic", licenses: "basic", stats: "basic", offline: "basic", signature: "basic",
  audit: "max", roger: "max", ftl: "max", roster: "max", prebrief: "max", sleep: "max", layovers: "max", jobs: "max", cv: "max",
};
