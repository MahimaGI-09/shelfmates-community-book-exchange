import { describe, expect, it } from "vitest";

import { roughCoordinate, surveyErrors, surveySchema } from "@/lib/survey";

const complete = {
  name: "Asha",
  email: "",
  city: "Pune",
  area: "",
  latitude: null,
  longitude: null,
  wouldLend: "yes",
  wouldBorrow: "maybe",
  wantsCommunity: "yes",
  booksPerMonth: "1_2",
  genres: ["Fiction"],
  concerns: "",
  agreed: true,
  trap: "",
};

describe("survey rules", () => {
  it("accepts a complete answer without an email", () => {
    expect(surveySchema.safeParse(complete).success).toBe(true);
  });

  it("needs the lending, borrowing and community questions answered", () => {
    const errors = surveyErrors({
      ...complete,
      wouldLend: "",
      wouldBorrow: "",
      wantsCommunity: "",
    });
    expect(Object.keys(errors).sort()).toEqual(["wantsCommunity", "wouldBorrow", "wouldLend"]);
  });

  it("needs a name and a city, so lenders can be found nearby", () => {
    const errors = surveyErrors({ ...complete, name: "  ", city: "" });
    expect(Object.keys(errors).sort()).toEqual(["city", "name"]);
  });

  it("refuses answers when the terms box is not ticked", () => {
    expect(surveyErrors({ ...complete, agreed: false })).toHaveProperty("agreed");
  });

  it("refuses an email that is filled in but not valid", () => {
    expect(surveyErrors({ ...complete, email: "asha@" })).toHaveProperty("email");
  });

  it("keeps a location to roughly a kilometre", () => {
    expect(roughCoordinate(18.520431)).toBe(18.52);
  });
});
