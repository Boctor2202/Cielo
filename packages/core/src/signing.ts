import type { Flight, Pilot, Signature } from "./types";

/** What an export or a screen shows of a flight's signature. */
export interface SignedInfo {
  signerName: string;
  signerRole: Signature["signerRole"];
  signerLicenceNumber?: string;
  signedAt: string;
  imageDataUrl: string;
  /** false when the flight was changed after it was signed (its content no longer matches the hash) */
  valid: boolean;
}

export const SIGNER_ROLE_SHORT: Record<Signature["signerRole"], string> = { captain: "CPT", instructor: "FI", examiner: "FE", other: "" };

/** "Signed J. Martin (CPT) 18/11/26", or that the flight was changed after the signature. */
export function signedLabel(s: SignedInfo): string {
  if (!s.valid) return "Signature invalid (flight changed after signing)";
  const d = s.signedAt.slice(0, 10).split("-");
  const role = SIGNER_ROLE_SHORT[s.signerRole];
  return `Signed ${s.signerName}${role ? ` (${role})` : ""} ${d[2]}/${d[1]}/${d[0]?.slice(2)}`;
}

/**
 * The pilot's own flights to sign automatically: from the day the option was turned on, unsigned, and dated
 * before today (the day after the flight, so that day's corrections come first).
 */
export function autoSignDue(flights: Flight[], pilot: Pick<Pilot, "autoSignFrom" | "signatureDataUrl">, today: string, skip: ReadonlySet<string> = new Set()): Flight[] {
  if (!pilot.autoSignFrom || !pilot.signatureDataUrl) return [];
  return flights.filter((f) => !f.deletedAt && !f.signatureId && !skip.has(f.id) && f.date >= pilot.autoSignFrom! && f.date < today);
}

/**
 * The flights whose signature the pilot removed and that have not changed since (the removal itself writes the
 * flight, so a minute's margin): automatic signature leaves them alone, else it signs them again at once. Once the
 * flight is corrected (by hand, or by an Air France EP5 import), it is signed again the usual way.
 */
export function unsignedByHand(flights: Pick<Flight, "id" | "updatedAt" | "signatureId">[], signatures: Pick<Signature, "flightId" | "deletedAt">[]): Set<string> {
  const removedAt = new Map<string, number>();
  for (const s of signatures) {
    if (!s.deletedAt || !s.flightId) continue;
    const t = Date.parse(s.deletedAt);
    if (t > (removedAt.get(s.flightId) ?? 0)) removedAt.set(s.flightId, t);
  }
  const out = new Set<string>();
  for (const f of flights) {
    const t = removedAt.get(f.id);
    if (t !== undefined && !f.signatureId && Date.parse(f.updatedAt) - t < 60_000) out.add(f.id);
  }
  return out;
}

/** The signature record of a flight signed with the pilot's saved signature (the hash is computed by the caller). */
export function ownSignature(pilot: Pick<Pilot, "id" | "fullName" | "displayName" | "licenceNumber" | "signatureDataUrl" | "signatureRole">, flight: Flight, contentHash: string, now = new Date().toISOString()) {
  return {
    pilotId: pilot.id,
    flightId: flight.id,
    signerName: (pilot.fullName || pilot.displayName || "").trim(),
    signerRole: pilot.signatureRole ?? "captain",
    signerLicenceNumber: pilot.licenceNumber || undefined,
    signedAt: now,
    imageDataUrl: pilot.signatureDataUrl ?? "",
    contentHash,
  } satisfies Omit<Signature, "id" | "createdAt" | "updatedAt" | "deletedAt">;
}

/**
 * The flights signed only with the pilot's own saved signature (automatic signature, or "sign with my signature"):
 * an airline statement may replace them, they are signed again afterwards. A signature drawn by a captain or an
 * instructor, or one made with a signature the pilot has since replaced, is never counted.
 */
export function selfSignedIds(flights: Pick<Flight, "id" | "signatureId" | "deletedAt">[], signatures: Pick<Signature, "id" | "imageDataUrl" | "deletedAt">[], pilot: Pick<Pilot, "signatureDataUrl">): Set<string> {
  const out = new Set<string>();
  if (!pilot.signatureDataUrl) return out;
  const own = new Set(signatures.filter((s) => !s.deletedAt && s.imageDataUrl === pilot.signatureDataUrl).map((s) => s.id));
  for (const f of flights) if (!f.deletedAt && f.signatureId && own.has(f.signatureId)) out.add(f.id);
  return out;
}
