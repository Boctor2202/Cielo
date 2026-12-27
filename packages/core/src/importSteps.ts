/**
 * The steps of a logbook import, kept 90 days so a pilot whose import did not work can be helped (migration 0049):
 * the step, the kind of file and an error code, never the document, its name or its flights.
 */
export const IMPORT_STEPS = ["open", "file", "read", "done", "error"] as const;
export type ImportStep = (typeof IMPORT_STEPS)[number];
export const IMPORT_FILE_TYPES = ["pdf", "csv", "xlsx", "xls", "photo", "text", "other"] as const;
export type ImportFileType = (typeof IMPORT_FILE_TYPES)[number];

export interface ImportStepRow {
  step: ImportStep;
  file_type: ImportFileType | null;
  error: string | null;
  platform: string;
  created_at: string;
}

/** The kind of file, from its name and type only. */
export function importFileType(name: string, mime?: string | null): ImportFileType {
  const m = (mime ?? "").toLowerCase();
  if (/\.pdf$/i.test(name) || m === "application/pdf") return "pdf";
  if (/\.xlsx$/i.test(name) || m.includes("spreadsheetml")) return "xlsx";
  // Windows gives a .csv the type of an Excel file: the name is looked at first
  if (/\.(csv|tsv|txt)$/i.test(name)) return "csv";
  if (/\.xls$/i.test(name) || m === "application/vnd.ms-excel") return "xls";
  if (m.startsWith("image/") || /\.(jpe?g|png|heic|webp)$/i.test(name)) return "photo";
  if (m.startsWith("text/")) return "csv";
  return "other";
}

/** An error as stored: a short code, anything else (a browser's own message) becomes "error". */
export const importErrorCode = (e: unknown): string => (typeof e === "string" && /^[a-z_]{1,24}$/.test(e) ? e : "error");

/** Where a pilot's imports stand: documents tried, and the last thing that happened (a mere visit does not hide it). */
export function importTrail(rows: ImportStepRow[]): { tries: number; last: ImportStepRow } | null {
  const sorted = [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const last = sorted.filter((r) => r.step !== "open").at(-1) ?? sorted.at(-1);
  return last ? { tries: sorted.filter((r) => r.step === "file").length, last } : null;
}
