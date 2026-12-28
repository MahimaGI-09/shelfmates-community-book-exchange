import { notifyOwner } from "@lovable.dev/email-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { ANSWER_LABELS, BOOK_COUNT_LABELS, type SurveyInput } from "./survey";

export async function saveSurveyResponse(data: SurveyInput): Promise<{ ok: boolean }> {
  const id = crypto.randomUUID();
  const isBot = data.trap.length > 0;

  const { error } = await supabaseAdmin.from("survey_responses").insert({
    id,
    books_last_3_months: data.booksLast3Months,
    sources: [...data.sources],
    genres: [...data.genres],
    wanted_titles: data.wantedTitles === "" ? null : data.wantedTitles,
    fee_two_weeks: data.feeTwoWeeks,
    deposit_ok: data.depositOk,
    would_pick_up: data.wouldPickUp,
    phone: data.phone === "" ? null : data.phone,
    agreed_to_terms: data.agreed,
    flagged_as_bot: isBot,
  });

  if (error) {
    console.error("survey response not saved", error.message);
    return { ok: false };
  }
  if (isBot) return { ok: true };

  const text = [
    `Books read in the last 3 months: ${BOOK_COUNT_LABELS[data.booksLast3Months]}`,
    `Gets books from: ${data.sources.join(", ")}`,
    `Genres wanted: ${data.genres.length > 0 ? data.genres.join(", ") : "not given"}`,
    `Titles wanted: ${data.wantedTitles === "" ? "not given" : data.wantedTitles}`,
    `Would pay for 2 weeks: Rs ${data.feeTwoWeeks}`,
    `Deposit that is OK: Rs ${data.depositOk}`,
    `Would pick up near home: ${ANSWER_LABELS[data.wouldPickUp]}`,
    `Phone: ${data.phone === "" ? "not given" : data.phone}`,
  ].join("\n");

  const result = await notifyOwner(
    { subject: "New Chapster & Co. survey answer", text },
    { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `survey-${id}` },
  );
  console.log("owner notification", JSON.stringify(result));

  return { ok: true };
}
