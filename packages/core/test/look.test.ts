import { describe, expect, it } from "vitest";
import { cleanLook, lookColors, lookFromProposal, cleanProposal } from "../src";

describe("the app's look", () => {
  it("keeps only the colours the app has", () => {
    expect(cleanLook({ theme: "dark", accent: "copper", dark: "forest", light: "paper", font: "x" })).toEqual({ theme: "dark", accent: "copper", dark: "forest", light: "paper" });
    expect(cleanLook({ accent: "purple", dark: "pearl", light: "midnight" })).toEqual({});
    expect(cleanLook(null)).toEqual({});
  });
  it("gives each mode its background and the accent shade that reads on it", () => {
    expect(lookColors({ accent: "copper", dark: "forest" }, "dark")).toMatchObject({ bg: "#0B1A14", accent: "#E0A47A", onAccent: "#0B1A14" });
    expect(lookColors({ accent: "copper", light: "paper" }, "light")).toMatchObject({ bg: "#FAF7F0", accent: "#9A3412", onAccent: "#FFFFFF" });
    // nothing chosen: the house colours
    expect(lookColors({}, "dark")).toMatchObject({ bg: "#0A1626", accent: "#22C55E" });
  });
  it("Roger's background puts the app in its mode, unless it follows the device", () => {
    expect(lookFromProposal({ backdrop: "paper", accent: "indigo" }, { theme: "dark", dark: "midnight" })).toMatchObject({ theme: "light", light: "paper", accent: "indigo", dark: "midnight" });
    expect(lookFromProposal({ backdrop: "forest" }, { theme: "system" })).toMatchObject({ theme: "system", dark: "forest" });
    expect(cleanProposal({ kind: "appearance", appearance: { accent: "copper", backdrop: "forest" } })).toEqual({ kind: "appearance", appearance: { accent: "copper", backdrop: "forest" } });
  });
});
