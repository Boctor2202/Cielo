import { describe, expect, it } from "vitest";
import { ACCENT_IDS, DARK_GROUND_IDS, LIGHT_GROUND_IDS, contrast, lookColors, textOn } from "./look";

describe("look colours", () => {
  it("text follows the background: light on deep ones, dark on pale ones", () => {
    expect(textOn("#1A1410")).toBe("#E8EEF5");
    expect(textOn("#FAF7F0")).toBe("#0A1626");
  });
  it("every background and accent reads well", () => {
    for (const [mode, ids] of [["dark", DARK_GROUND_IDS], ["light", LIGHT_GROUND_IDS]] as const)
      for (const g of ids)
        for (const accent of ACCENT_IDS) {
          const k = lookColors({ accent, dark: g as never, light: g as never }, mode);
          expect(contrast(k.text, k.bg)).toBeGreaterThanOrEqual(7);
          expect(contrast(k.text, k.surface2)).toBeGreaterThanOrEqual(7);
          expect(contrast(k.muted, k.surface)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(k.onAccent, k.accent)).toBeGreaterThanOrEqual(4.5);
        }
  });
});
