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
  });
});
