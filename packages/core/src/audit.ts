import { distanceNm } from "./geo";
import { minutesBetween } from "./time";
import { sameEntryKey } from "./duplicates";
import type { Airport, Flight } from "./types";

export type AuditSeverity = "error" | "warning" | "info";

export interface AuditIssue {
  flightId: string;
  /** i18n key, e.g. "audit.timesOrder" */
  code: AuditCode;
  severity: AuditSeverity;
  params?: Record<string, string | number>;
}

export type AuditCode =
  | "missingTimes"
  | "durationOnly"
  | "timesOrder"
  | "overlap"
  | "duplicate"
  | "continuity"
  | "nightExceedsTotal"
  | "ifrExceedsTotal"
  | "functionMismatch"
  | "pilotTimeMismatch"
  | "noLandings"
  | "landingsWithoutPF"
  | "futureDate"
  | "longBlock"
  | "implausibleSpeed"
  | "unknownAirport"
  | "missingAircraft"
  | "missingPicName";

export interface AuditOptions {
  today: string;
  airports: (icao: string) => Airport | undefined;
}

/** Runs every consistency rule over the logbook. Flights may be in any order. */
export function auditLogbook(all: Flight[], opts: AuditOptions): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const flights = all
    .filter((f) => !f.deletedAt)
    .sort((a, b) => (a.outUtc ?? a.date).localeCompare(b.outUtc ?? b.date));
  const push = (f: Flight, code: AuditCode, severity: AuditSeverity, params?: AuditIssue["params"]) =>
    issues.push({ flightId: f.id, code, severity, params });

  const seen = new Map<string, Flight>();
  let prevFlight: Flight | undefined;

  for (const f of flights) {
    if (f.date > opts.today) push(f, "futureDate", "warning");

    if (f.isFstd) {
      if (!f.fstdMin) push(f, "missingTimes", "error");
      continue;
    }

    // no block times: an error only without a flight time either. A flight time written without times (a paper
    // logbook, an old import) counts in every total; only night and FTL limits cannot be worked out from it.
    if (!f.outUtc && !f.offUtc) push(f, f.totalMin > 0 ? "durationOnly" : "missingTimes", f.totalMin > 0 ? "info" : "error");
    if (!f.registration && !f.aircraftId) push(f, "missingAircraft", "warning");

    const seq = [f.outUtc, f.offUtc, f.onUtc, f.inUtc].filter(Boolean) as string[];
    for (let i = 1; i < seq.length; i++) {
      if (Date.parse(seq[i]!) < Date.parse(seq[i - 1]!)) {
        push(f, "timesOrder", "error");
        break;
      }
    }

    if (f.nightMin > f.totalMin) push(f, "nightExceedsTotal", "error");
    if (f.ifrMin > f.totalMin) push(f, "ifrExceedsTotal", "error");

    // The seat functions (PIC, PICUS, co-pilot, dual) share the block time; instructor and examiner time are logged
    // on top of them (an instructor logs PIC and instructor time for the same flight), so they are checked apart.
    const seat = f.picMin + f.picusMin + f.copilotMin + f.dualMin;
    const any = seat + f.instructorMin + f.examinerMin;
    if (f.totalMin > 0 && any === 0) push(f, "functionMismatch", "warning", { kind: "none" });
    if (seat > f.totalMin) push(f, "functionMismatch", "error", { kind: "seat", sum: seat, total: f.totalMin });
    else if (f.instructorMin > f.totalMin || f.examinerMin > f.totalMin) push(f, "functionMismatch", "error", { kind: "instructor", total: f.totalMin });

    // SE / ME / multi-pilot columns: none filled (often an import without them) is to check, a wrong sum is a warning
    const op = f.singlePilotSeMin + f.singlePilotMeMin + f.multiPilotMin;
    if (op !== f.totalMin) push(f, "pilotTimeMismatch", op === 0 ? "info" : "warning", { sum: op, total: f.totalMin });

    const ldgs = f.landingsDay + f.landingsNight;
    if (f.pilotFlying && ldgs === 0) push(f, "noLandings", "warning");
    if (!f.pilotFlying && ldgs > 0) push(f, "landingsWithoutPF", "info");

    if (f.totalMin > 20 * 60) push(f, "longBlock", "warning", { minutes: f.totalMin });

    if (f.function !== "PIC" && !f.picName) push(f, "missingPicName", "info");

    const dep = opts.airports(f.depIcao);
    const arr = opts.airports(f.arrIcao);
    if (!dep) push(f, "unknownAirport", "info", { icao: f.depIcao });
    if (!arr && f.arrIcao !== f.depIcao) push(f, "unknownAirport", "info", { icao: f.arrIcao });
    if (dep && arr && f.airMin > 0) {
      const kt = distanceNm(dep, arr) / (f.airMin / 60);
      if (kt > 650) push(f, "implausibleSpeed", "warning", { kt: Math.round(kt) });
    }

    // with an off-block time: the same start on the same aircraft is the same flight. Without times (old paper
    // logbooks: several circuits sessions a day) only an entry identical in every logged field is a copy.
    const key = f.outUtc ? `${f.date}|${f.depIcao}|${f.arrIcao}|${f.outUtc}|${f.registration ?? ""}` : `same|${sameEntryKey(f)}`;
    const dup = seen.get(key);
    if (dup) push(f, "duplicate", "error", { other: dup.id });
    else seen.set(key, f);

    if (prevFlight && !prevFlight.isFstd) {
      const prevEnd = prevFlight.inUtc ?? prevFlight.onUtc;
      const thisStart = f.outUtc ?? f.offUtc;
      if (prevEnd && thisStart && minutesBetween(thisStart, prevEnd) > 0) {
        push(f, "overlap", "error", { other: prevFlight.id });
      }
      const gapH = prevEnd && thisStart ? minutesBetween(prevEnd, thisStart) / 60 : Infinity;
      // only within one rotation: the same aircraft, or the same operator within the day. A line flight at CDG and
      // a club flight at Toussus the next morning are two separate activities, not a broken chain.
      const sameAircraft = !!f.registration && f.registration === prevFlight.registration;
      const sameOperator = !!f.operator && f.operator === prevFlight.operator;
      if (prevFlight.arrIcao !== f.depIcao && (sameAircraft ? gapH < 36 : sameOperator && gapH < 12)) {
        push(f, "continuity", "info", { prev: prevFlight.arrIcao, dep: f.depIcao });
      }
    }
    prevFlight = f;
  }
  return issues;
}

/**
 * Key of an issue as explained by the pilot: it holds the flight's last change, so an explanation stops applying
 * (the issue shows again) as soon as the flight is edited and the check runs on new data.
 */
export const auditKey = (i: AuditIssue, flight: { updatedAt?: string } | undefined) => `${i.flightId}|${i.code}|${flight?.updatedAt ?? ""}`;

/** Every check the audit runs, for the documentation and the "N checks" wording ("durationOnly" is the soft form of "missingTimes"). */
export const AUDIT_CHECKS: AuditCode[] = [
  "missingTimes", "timesOrder", "overlap", "duplicate", "continuity", "nightExceedsTotal", "ifrExceedsTotal", "functionMismatch",
  "pilotTimeMismatch", "noLandings", "landingsWithoutPF", "futureDate", "longBlock", "implausibleSpeed", "unknownAirport",
  "missingAircraft", "missingPicName",
];
