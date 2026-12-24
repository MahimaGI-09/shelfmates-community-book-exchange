import { z } from "zod";

export const ANSWERS = ["yes", "maybe", "no"] as const;
export type Answer = (typeof ANSWERS)[number];

export const BOOK_COUNTS = ["none", "1_2", "3_5", "6_10", "over_10"] as const;
export type BookCount = (typeof BOOK_COUNTS)[number];

export const SOURCES = [
  "Buy new from a bookshop",
  "Buy online",
  "Second-hand shops",
  "Library",
  "Borrow from friends or family",
  "E-books",
  "Audiobooks",
] as const;
export type Source = (typeof SOURCES)[number];

export const GENRES = [
  "Fiction",
  "Non-fiction",
  "Mystery & thriller",
  "Romance",
  "Fantasy & sci-fi",
  "Self-help",
  "Biographies",
  "Comics & manga",
  "Children's books",
  "Study & academic",
] as const;
export type Genre = (typeof GENRES)[number];

export const ANSWER_LABELS: Record<Answer, string> = {
  yes: "Yes",
  maybe: "Maybe",
  no: "No",
};

export const BOOK_COUNT_LABELS: Record<BookCount, string> = {
  none: "None",
  "1_2": "1 to 2",
  "3_5": "3 to 5",
  "6_10": "6 to 10",
  over_10: "More than 10",
};

const PHONE = /^\+?[0-9][0-9\s-]{5,17}[0-9]$/;
const MAX_RUPEES = 100000;

const rupees = (missing: string) =>
  z
    .number({ message: missing })
    .int("Please use a whole number")
    .min(0, "This can't be less than 0")
    .max(MAX_RUPEES, "That looks too high");

/** The rules every survey answer must pass, in the browser and again on the server. */
export const surveySchema = z.object({
  booksLast3Months: z.enum(BOOK_COUNTS, { message: "Please pick one" }),
  sources: z
    .array(z.enum(SOURCES))
    .min(1, "Please pick at least one")
    .max(SOURCES.length),
  genres: z.array(z.enum(GENRES)).max(GENRES.length),
  wantedTitles: z.string().trim().max(500, "Please keep this under 500 characters"),
  feeTwoWeeks: rupees("Please tell us what you'd pay"),
  depositOk: rupees("Please tell us what deposit is OK"),
  wouldPickUp: z.enum(ANSWERS, { message: "Please pick one" }),
  phone: z
    .string()
    .trim()
    .max(20, "That number looks too long")
    .refine((v) => v === "" || PHONE.test(v), "That number doesn't look right"),
  agreed: z.literal(true, { message: "Please tick this box to send your answers" }),
  /** Hidden field: people leave it empty, bots fill it. */
  trap: z.string().max(200),
});

export type SurveyInput = z.infer<typeof surveySchema>;

export type SurveyField = keyof SurveyInput;

/** First message per field, for showing next to the question. */
export function surveyErrors(input: unknown): Partial<Record<SurveyField, string>> {
  const result = surveySchema.safeParse(input);
  if (result.success) return {};
  const errors: Partial<Record<SurveyField, string>> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !(key in errors)) {
      errors[key as SurveyField] = issue.message;
    }
  }
  return errors;
}

/** Turns what was typed into an amount box into a whole number, or null when it isn't one. */
export function parseRupees(text: string): number | null {
  const cleaned = text.replace(/[₹,\s]/g, "");
  if (!/^\d+$/.test(cleaned)) return null;
  return Number(cleaned);
}
