import { describe, expect, it } from "vitest";
import { csvCell, visitorSummary, type Summary } from "@/lib/responses";
const summary: Summary = { total: 10, books: {}, sources: {}, genres: {}, pickup: {}, fee: {}, feeMedian: 50, depositMedian: 200 };
describe("response privacy and exports", () => {
  it("withholds visitor statistics below ten responses", () => { expect(visitorSummary({ ...summary, total: 9 })).toBeNull(); expect(visitorSummary(summary)).toEqual(summary); });
  it("keeps commas, quotes and newlines in one CSV cell", () => { expect(csvCell('A, "book"\nB')).toBe('"A, ""book""\nB"'); });
  it("neutralises formulas and phone numbers with a plus", () => { expect(csvCell("=1+1")).toBe('"\'=1+1"'); expect(csvCell(" +919876543210")).toBe('"\' +919876543210"'); });
});
