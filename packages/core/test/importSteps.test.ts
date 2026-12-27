import { describe, expect, it } from "vitest";
import { importErrorCode, importFileType, importTrail, type ImportStepRow } from "../src";

const row = (step: ImportStepRow["step"], at: string, error: string | null = null): ImportStepRow => ({ step, file_type: null, error, platform: "ios", created_at: at });

describe("import steps", () => {
  it("tells the kind of file", () => {
    expect(importFileType("Logbook.PDF")).toBe("pdf");
    expect(importFileType("a.csv", "application/vnd.ms-excel")).toBe("csv");
    expect(importFileType("a.xls")).toBe("xls");
    expect(importFileType("a.xlsx")).toBe("xlsx");
    expect(importFileType("photo", "image/jpeg")).toBe("photo");
    expect(importFileType("logbook.db")).toBe("other");
  });
  it("keeps codes only", () => {
    expect(importErrorCode("too_big")).toBe("too_big");
    expect(importErrorCode("Failed to fetch https://x")).toBe("error");
    expect(importErrorCode(undefined)).toBe("error");
  });
  it("sums up a pilot's attempts", () => {
    expect(importTrail([])).toBeNull();
    expect(importTrail([row("open", "2026-01-01")])).toMatchObject({ tries: 0, last: { step: "open" } });
    expect(importTrail([row("open", "2026-01-05"), row("error", "2026-01-03", "xls"), row("file", "2026-01-02"), row("open", "2026-01-01")])).toMatchObject({ tries: 1, last: { step: "error", error: "xls" } });
  });
});
