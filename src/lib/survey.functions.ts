import { createServerFn } from "@tanstack/react-start";

import { surveySchema, type SurveyInput } from "./survey";
import { visitorSummary } from "./responses";

export const submitSurvey = createServerFn({ method: "POST" })
  .inputValidator((input: SurveyInput) => surveySchema.parse(input))
  .handler(async ({ data }) => {
    const { saveSurveyResponse } = await import("./survey.server");
    const result = await saveSurveyResponse(data);
    if (!result.ok || data.trap) return { ...result, summary: null };
    try {
      const { readSummary } = await import("./responses.server");
      return { ...result, summary: visitorSummary(await readSummary()) };
    } catch {
      return { ...result, summary: null };
    }
  });
