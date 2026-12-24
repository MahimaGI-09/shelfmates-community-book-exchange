import { describe, expect, it } from "vitest";

import { parseRupees, surveyErrors, surveySchema } from "@/lib/survey";

const complete = {
  booksLast3Months: "3_5",
  sources: ["Library"],
  genres: [],
  wantedTitles: "",
  feeTwoWeeks: 50,
  depositOk: 200,
  wouldPickUp: "yes",
  phone: "",
  agreed: true,
  trap: "",
};

describe("survey rules", () => {
  it("accepts a complete answer without a phone number, genres or titles", () => {
    expect(surveySchema.safeParse(complete).success).toBe(true);
  });

  it("needs the books read, where they come from and the pickup question answered", () => {
    const errors = surveyErrors({
      ...complete,
      booksLast3Months: "",
      sources: [],
      wouldPickUp: "",
    });
    expect(Object.keys(errors).sort()).toEqual(["booksLast3Months", "sources", "wouldPickUp"]);
  });

  it("needs both the 2-week fee and the deposit", () => {
    const errors = surveyErrors({ ...complete, feeTwoWeeks: null, depositOk: null });
    expect(Object.keys(errors).sort()).toEqual(["depositOk", "feeTwoWeeks"]);
  });

  it("accepts a fee of 0 but not a negative amount", () => {
    expect(surveyErrors({ ...complete, feeTwoWeeks: 0 })).toEqual({});
    expect(surveyErrors({ ...complete, feeTwoWeeks: -10 })).toHaveProperty("feeTwoWeeks");
  });

  it("refuses a phone number that is filled in but not valid", () => {
    expect(surveyErrors({ ...complete, phone: "12ab" })).toHaveProperty("phone");
    expect(surveyErrors({ ...complete, phone: "+91 98765 43210" })).toEqual({});
  });

  it("refuses answers when the terms box is not ticked", () => {
    expect(surveyErrors({ ...complete, agreed: false })).toHaveProperty("agreed");
  });

  it("reads typed amounts as whole rupees", () => {
    expect(parseRupees("₹1,500")).toBe(1500);
    expect(parseRupees("")).toBeNull();
    expect(parseRupees("fifty")).toBeNull();
  });
});
