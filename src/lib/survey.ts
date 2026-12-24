import { z } from "zod";

export const ANSWERS = ["yes", "maybe", "no"] as const;
export type Answer = (typeof ANSWERS)[number];

export const READING_PACES = ["under_1", "1_2", "3_5", "over_5"] as const;
export type ReadingPace = (typeof READING_PACES)[number];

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

export const READING_LABELS: Record<ReadingPace, string> = {
  under_1: "Less than one",
  "1_2": "1 to 2",
  "3_5": "3 to 5",
  over_5: "More than 5",
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The rules every survey answer must pass, in the browser and again on the server. */
export const surveySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Please tell us your name")
    .max(100, "Please keep your name under 100 characters"),
  email: z
    .string()
    .trim()
    .max(255, "Please keep your email under 255 characters")
    .refine((v) => v === "" || EMAIL.test(v), "That email doesn't look right"),
  city: z
    .string()
    .trim()
    .min(1, "Please tell us your city or town")
    .max(100, "Please keep this under 100 characters"),
  area: z.string().trim().max(100, "Please keep this under 100 characters"),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  wouldLend: z.enum(ANSWERS, { message: "Please pick one" }),
  wouldBorrow: z.enum(ANSWERS, { message: "Please pick one" }),
  wantsCommunity: z.enum(ANSWERS, { message: "Please pick one" }),
  booksPerMonth: z.enum(READING_PACES, { message: "Please pick one" }),
  genres: z.array(z.enum(GENRES)).max(GENRES.length),
  concerns: z.string().trim().max(1000, "Please keep this under 1000 characters"),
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

/** Location is kept to about a kilometre, never the exact spot. */
export function roughCoordinate(value: number): number {
  return Math.round(value * 100) / 100;
}
