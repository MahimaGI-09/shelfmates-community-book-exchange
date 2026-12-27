import { createHash, timingSafeEqual } from "node:crypto";
import { getRequestHeader, setResponseHeader, useSession } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { summarySchema, csvCell } from "./responses";

function passwordHash(value: string) { return createHash("sha256").update(value).digest(); }
function expectedHash() {
  const password = process.env["RESPONSES_PASSWORD"];
  return password && password.length >= 12 ? passwordHash(password) : null;
}
function session() {
  const secret = process.env["RESPONSES_SESSION_SECRET"];
  if (!secret || secret.length < 32) throw new Error("Private page is not configured");
  return useSession<{ passwordHash?: string }>({ password: secret, name: "shelfmates-owner-v1", maxAge: 60 * 60 * 8, cookie: { httpOnly: true, secure: true, sameSite: "none", partitioned: true, path: "/" } });
}
export async function ownerAccess() {
  setResponseHeader("Cache-Control", "private, no-store");
  const expected = expectedHash();
  if (!expected || !process.env["RESPONSES_SESSION_SECRET"]) return false;
  const current = await session();
  const actual = current.data.passwordHash;
  return Boolean(actual && actual.length === 64 && timingSafeEqual(Buffer.from(actual, "hex"), expected));
}
export async function unlockResponses(password: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  const expected = expectedHash();
  if (!expected) return { ok: false, message: "The owner password needs to be set (at least 12 characters)." };
  const address = getRequestHeader("cf-connecting-ip") ?? "none";
  const keys = [`owner:${address}`, "owner:global"];
  for (const [index, key] of keys.entries()) {
    const { data, error } = await supabaseAdmin.rpc("take_response_access_attempt", { _key: key, _limit: index === 0 ? 30 : 3000, _window: index === 0 ? "15 minutes" : "1 hour" });
    if (error || data !== true) return { ok: false, message: "Too many attempts. Please try again later." };
  }
  if (!timingSafeEqual(passwordHash(password), expected)) return { ok: false, message: "That password isn't right. Please try again." };
  await supabaseAdmin.from("response_access_attempts").delete().eq("key", keys[0]!);
  await supabaseAdmin.rpc("return_response_access_attempt", { _key: "owner:global" });
  const current = await session();
  await current.update({ passwordHash: expected.toString("hex") });
  return { ok: true, message: "" };
}
export async function lockResponses() { const current = await session(); await current.clear(); setResponseHeader("Cache-Control", "private, no-store"); return { ok: true }; }
export async function readSummary() {
  const { data, error } = await supabaseAdmin.rpc("survey_summary");
  if (error) throw new Error("Couldn't load the community totals");
  return summarySchema.parse(data);
}
const columns = "id,created_at,books_last_3_months,sources,genres,wanted_titles,fee_two_weeks,deposit_ok,would_pick_up,phone,agreed_to_terms,flagged_as_bot" as const;
async function requireOwner() { if (!await ownerAccess()) throw new Error("Please unlock the private page first"); }
export async function readResponses(page: number) {
  if (!await ownerAccess()) return { unlocked: false as const };
  const offset = (page - 1) * 25;
  const rows = [];
  let count = 0;
  while (rows.length < 25) {
    const result = await supabaseAdmin.from("survey_responses").select(columns, { count: "exact" }).order("created_at", { ascending: false }).order("id").range(offset + rows.length, offset + 24);
    if (result.error) throw new Error("Couldn't load your answers");
    count = result.count ?? 0;
    if (!result.data.length) break;
    rows.push(...result.data);
  }
  return { unlocked: true as const, rows, count, summary: await readSummary() };
}
export async function exportResponses(cursor?: string) {
  await requireOwner();
  const headers = ["Response ID", "Received (UTC)", "Books in 3 months", "Book sources", "Genres", "Titles or authors", "2-week fee (INR)", "Deposit (INR)", "Pickup", "Phone", "Consent", "Flagged as bot"];
  const lines = cursor ? [] : [headers.map(csvCell).join(",")];
  let query = supabaseAdmin.from("survey_responses").select(columns).order("id").limit(500);
  if (cursor) query = query.gt("id", cursor);
  const { data, error } = await query;
  if (error) throw new Error("Download failed. Please try again; no incomplete file was created.");
  for (const row of data) lines.push([row.id, row.created_at, row.books_last_3_months, row.sources, row.genres, row.wanted_titles, row.fee_two_weeks, row.deposit_ok, row.would_pick_up, row.phone, row.agreed_to_terms, row.flagged_as_bot].map(csvCell).join(","));
  return { csv: lines.join("\r\n"), cursor: data.length ? data[data.length - 1]!.id : null };
}
