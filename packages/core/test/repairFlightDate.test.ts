import { describe, expect, it } from "vitest";
import { repairFlightDate } from "../src";

describe("repairFlightDate", () => {
  it("leaves a well-formed date alone", () => {
    expect(repairFlightDate({ date: "2019-01-04" })).toBeUndefined();
  });
  it("takes the UTC day of the block times", () => {
    expect(repairFlightDate({ date: "19-01-04", outUtc: "2019-01-04T05:10:00.000Z" })).toBe("2019-01-04");
    expect(repairFlightDate({ date: "19-01-04", outUtc: null, offUtc: "2019-01-04T23:50:00Z" })).toBe("2019-01-04");
  });
  it("reads a written date when there is no time", () => {
    expect(repairFlightDate({ date: "04/01/2019" })).toBe("2019-01-04");
    expect(repairFlightDate({ date: "nonsense" })).toBeUndefined();
    expect(repairFlightDate({ date: "19-01-04" })).toBe("2019-01-04");
  });
});

describe("parseFlexibleDate in the European order", () => {
  it("reads DD/MM/YYYY and refuses a day the month does not have", async () => {
    const { parseFlexibleDate } = await import("../src");
    expect(parseFlexibleDate("04/01/2019", "dmy")).toBe("2019-01-04");
    expect(parseFlexibleDate("31/02/2024", "dmy")).toBeNull();
    expect(parseFlexibleDate("29/02/2024", "dmy")).toBe("2024-02-29");
    expect(parseFlexibleDate("19-01-04", "ymd")).toBe("2019-01-04");
  });
});
