import { z } from "zod";

const counts = z.record(z.string(), z.number());
export const summarySchema = z.object({ total: z.number(), books: counts, sources: counts, genres: counts, pickup: counts, fee: counts, feeMedian: z.number().nullable(), depositMedian: z.number().nullable() });
export type Summary = z.infer<typeof summarySchema>;
export const PUBLIC_MINIMUM = 10;
export function visitorSummary(summary: Summary): Summary | null {
  return summary.total >= PUBLIC_MINIMUM ? summary : null;
}
export function csvCell(value: unknown): string {
  const text = Array.isArray(value) ? value.join("; ") : String(value ?? "");
  // Neutralise spreadsheet formulas, including leading whitespace.
  const safe = /^\s*[=+@-]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}
