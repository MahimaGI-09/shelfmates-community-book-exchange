import { notifyOwner } from "@lovable.dev/email-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { ANSWER_LABELS, READING_LABELS, roughCoordinate, type SurveyInput } from "./survey";

export async function saveSurveyResponse(data: SurveyInput): Promise<{ ok: boolean }> {
  const id = crypto.randomUUID();
  const isBot = data.trap.length > 0;

  const { error } = await supabaseAdmin.from("survey_responses").insert({
    id,
    name: data.name,
    email: data.email === "" ? null : data.email,
    city: data.city,
    area: data.area === "" ? null : data.area,
    latitude: data.latitude === null ? null : roughCoordinate(data.latitude),
    longitude: data.longitude === null ? null : roughCoordinate(data.longitude),
    would_lend: data.wouldLend,
    would_borrow: data.wouldBorrow,
    wants_community: data.wantsCommunity,
    books_per_month: data.booksPerMonth,
    genres: [...data.genres],
    concerns: data.concerns === "" ? null : data.concerns,
    agreed_to_terms: data.agreed,
    flagged_as_bot: isBot,
  });

  if (error) {
    console.error("survey response not saved", error.message);
    return { ok: false };
  }
  if (isBot) return { ok: true };

  const text = [
    `Name: ${data.name}`,
    `Email: ${data.email === "" ? "not given" : data.email}`,
    `City: ${data.city}${data.area === "" ? "" : ` (${data.area})`}`,
    "",
    `Would lend books: ${ANSWER_LABELS[data.wouldLend]}`,
    `Would borrow books: ${ANSWER_LABELS[data.wouldBorrow]}`,
    `Wants a readers' community: ${ANSWER_LABELS[data.wantsCommunity]}`,
    `Books a month: ${READING_LABELS[data.booksPerMonth]}`,
    `Likes: ${data.genres.length > 0 ? data.genres.join(", ") : "not given"}`,
    "",
    `Worries or ideas: ${data.concerns === "" ? "none" : data.concerns}`,
  ].join("\n");

  const result = await notifyOwner(
    {
      subject: "New Shelfmates survey answer",
      text,
      ...(data.email === "" ? {} : { replyTo: data.email }),
    },
    { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `survey-${id}` },
  );
  console.log("owner notification", JSON.stringify(result));

  return { ok: true };
}
