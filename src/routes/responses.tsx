import { ChapsterLogo } from "@/components/shelf/ChapsterLogo";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { LockKeyhole, Download } from "lucide-react";
import { getResponses, unlockOwner, lockOwner, downloadResponses } from "@/lib/responses.functions";
import { ResponseCharts } from "@/components/shelf/ResponseCharts";

export const Route = createFileRoute("/responses")({
  validateSearch: z.object({ page: z.number().optional() }),
  loaderDeps: ({ search }) => ({ page: Math.min(1000000, Math.max(1, Math.floor(search.page ?? 1))) }),
  loader: ({ deps }) => getResponses({ data: deps }),
  head: () => ({ meta: [{ title: "Your responses — Chapster & Co." }, { name: "description", content: "Private survey responses for the Chapster & Co. owner." }, { name: "robots", content: "noindex, nofollow" }, { property: "og:title", content: "Your responses — Chapster & Co." }, { property: "og:description", content: "Private survey responses for the Chapster & Co. owner." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  errorComponent: () => <main className="mx-auto max-w-lg p-10"><ChapsterLogo /><h1 className="mt-6 text-3xl">Couldn't load responses.</h1><p className="my-5">Please refresh and try again.</p><Link to="/">Back to Chapster & Co.</Link></main>,
  notFoundComponent: () => <main className="mx-auto max-w-lg space-y-6 p-10"><ChapsterLogo /><Link to="/">Back to Chapster & Co.</Link></main>,
  component: Responses,
});
function Responses() {
  const result = Route.useLoaderData();
  const router = useRouter();
  const { page: rawPage } = Route.useSearch();
  const page = Math.min(1000000, Math.max(1, Math.floor(rawPage ?? 1)));
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [csv, setCsv] = useState<string | null>(null);
  const unlock = useServerFn(unlockOwner);
  const lock = useServerFn(lockOwner);
  const download = useServerFn(downloadResponses);
  const signIn = useMutation({ mutationFn: unlock, onSuccess: async data => { setPassword(""); if (data.ok) { setMessage(""); await router.invalidate(); } else setMessage(data.message); }, onError: () => setMessage("Couldn't open the page. Please try again.") });
  const signOut = useMutation({ mutationFn: lock, onSuccess: async () => { setCsv(null); await router.invalidate(); }, onError: () => setMessage("Couldn't lock the page. Please try again.") });
  const prepare = useMutation({ mutationFn: async () => {
    const chunks: string[] = [];
    let cursor: string | undefined;
    for (;;) {
      const part = await download({ data: cursor ? { cursor } : {} });
      if (part.csv) chunks.push(part.csv);
      if (!part.cursor) break;
      cursor = part.cursor;
    }
    return "\uFEFF" + chunks.join("\r\n");
  }, onSuccess: data => setCsv(data), onError: () => setMessage("Couldn't prepare the download. Please try again.") });
  function save() {
    if (!csv) return;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "chapster-co-responses.csv"; document.body.appendChild(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return <main className="mx-auto min-h-screen max-w-6xl px-6 py-10 sm:px-10"><Link to="/" aria-label="Back to Chapster & Co." className="inline-block rounded-lg focus-visible:ring-2 focus-visible:ring-ring"><ChapsterLogo /></Link>{!result.unlocked ? <div className="neu-raised mx-auto mt-20 max-w-md rounded-[2rem] p-8 sm:p-10"><LockKeyhole className="mb-6 size-8 text-accent"/><p className="text-sm tracking-widest text-muted-foreground uppercase">Just for you</p><h1 className="mt-2 text-3xl font-semibold">Your community, on paper.</h1><p className="mt-4 text-muted-foreground">Unlock to see every answer and download your own spreadsheet.</p><form className="mt-8 space-y-5" onSubmit={e => { e.preventDefault(); signIn.mutate({ data: { password } }); }}><label className="block">Owner password<input type="password" autoComplete="current-password" required maxLength={512} className="field mt-3" value={password} onChange={e => setPassword(e.target.value)}/></label><button disabled={signIn.isPending} className="w-full rounded-full bg-coral px-6 py-4 font-medium text-coral-foreground">{signIn.isPending ? "Opening…" : "Unlock responses"}</button></form>{message && <p role="alert" className="mt-4 text-destructive">{message}</p>}</div> : <><div className="mt-14 flex flex-wrap items-center justify-between gap-5"><div><p className="text-muted-foreground">Your private reading room</p><h1 className="mt-2 text-4xl font-semibold">All the little answers.</h1><p className="mt-3">{result.count} saved {result.count === 1 ? "response" : "responses"}</p></div><div className="flex flex-wrap gap-3"><button className="neu-raised-sm rounded-full px-5 py-3" onClick={() => router.invalidate()}>Refresh</button><button className="neu-raised-sm rounded-full px-5 py-3" disabled={prepare.isPending} onClick={() => { setMessage(""); setCsv(null); prepare.mutate(); }}>{prepare.isPending ? "Preparing…" : "Prepare spreadsheet"}</button>{csv && <button className="flex items-center gap-2 rounded-full bg-coral px-5 py-3 text-coral-foreground" onClick={save}><Download className="size-4"/>Download CSV</button>}<button className="neu-raised-sm rounded-full px-5 py-3" disabled={signOut.isPending} onClick={() => signOut.mutate({})}>Lock page</button></div></div>{message && <p role="alert" className="mt-5 text-destructive">{message}</p>}<ResponseCharts summary={result.summary} privateView/><h2 className="mt-14 mb-5 text-2xl font-semibold">Individual responses</h2><p className="mb-4 text-sm text-muted-foreground">Private details stay on this page. Keep downloaded copies private too.</p><div className="overflow-x-auto rounded-2xl border"><table className="w-full min-w-[1100px] text-left text-sm"><thead className="bg-muted"><tr>{["Received", "Books read", "Sources", "Genres", "Titles / authors", "2-week fee", "Deposit", "Pickup", "Phone", "Consent", "Bot flag"].map(h => <th key={h} className="p-4 font-medium">{h}</th>)}</tr></thead><tbody>{result.rows.map(row => <tr key={row.id} className="border-t">{[new Date(row.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST", row.books_last_3_months?.replaceAll("_", "–"), row.sources.join(", "), row.genres.join(", "), row.wanted_titles, row.fee_two_weeks === null ? null : `₹${row.fee_two_weeks}`, row.deposit_ok === null ? null : `₹${row.deposit_ok}`, row.would_pick_up, row.phone, row.agreed_to_terms ? "Yes" : "No", row.flagged_as_bot ? "Flagged" : "No"].map((value, i) => <td key={i} className="max-w-64 p-4 align-top break-words">{value || "—"}</td>)}</tr>)}</tbody></table>{!result.rows.length && <p className="p-8">No responses on this page yet.</p>}</div><nav aria-label="Response pages" className="mt-6 flex justify-between">{page > 1 ? <Link to="/responses" search={{ page: page - 1 }}>← Previous</Link> : <span/>}<p>Page {page}</p>{page * 25 < result.count ? <Link to="/responses" search={{ page: page + 1 }}>Next →</Link> : <span/>}</nav></>}</main>;
}
