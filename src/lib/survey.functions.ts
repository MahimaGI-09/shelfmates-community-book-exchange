import { createServerFn } from "@tanstack/react-start";

import { surveySchema, type SurveyInput } from "./survey";
import { saveSurveyResponse } from "./survey.server";

export const submitSurvey = createServerFn({ method: "POST" })
  .inputValidator((input: SurveyInput) => surveySchema.parse(input))
  .handler(async ({ data }) => saveSurveyResponse(data));
