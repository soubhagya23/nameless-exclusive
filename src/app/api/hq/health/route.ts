import { NextResponse } from "next/server";
import { hqUser } from "@/lib/supabase-server";
import { supabaseAdmin } from "@/lib/supabase-admin";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Check = { ok: boolean; ms: number; note: string };
async function timed(fn: () => Promise<string>): Promise<Check> {
  const t = Date.now();
  try { const note = await fn(); return { ok: true, ms: Date.now() - t, note }; }
  catch (e) { return { ok: false, ms: Date.now() - t, note: e instanceof Error ? e.message : String(e) }; }
}

/** HQ-only: is everything we depend on actually answering right now. */
export async function GET() {
  const user = await hqUser();
  if (!user) return NextResponse.json({ error: "sign in to HQ first" }, { status: 401 });
  const sb = supabaseAdmin();

  const checks = {
    database: await timed(async () => {
      const { count, error } = await sb.from("clients").select("id", { count: "exact", head: true });
      if (error) throw new Error(error.message);
      return `${count ?? 0} clients`;
    }),
    storage: await timed(async () => {
      const { data, error } = await sb.storage.listBuckets();
      if (error) throw new Error(error.message);
      const names = (data || []).map((b) => b.name);
      if (!names.includes("recordings")) throw new Error("recordings bucket missing");
      return `buckets: ${names.join(", ")}`;
    }),
    transcription_openai: await timed(async () => {
      if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY not set");
      const r = await fetch("https://api.openai.com/v1/models/gpt-4o-transcribe", { headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` } });
      if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 160)}`);
      return "key works, gpt-4o-transcribe available";
    }),
    brief_anthropic: await timed(async () => {
      if (!process.env.ANTHROPIC_API_KEY) return "no key set, briefs use OpenAI instead";
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: MODEL, max_tokens: 5, messages: [{ role: "user", content: "Say ok." }] }),
      });
      if (!r.ok) throw new Error(`Anthropic ${r.status}: ${(await r.text()).slice(0, 160)}`);
      return `key works, ${MODEL} answered`;
    }),
    recent_transcripts: await timed(async () => {
      const { data, error } = await sb.from("recordings").select("transcript_status, created_at").order("created_at", { ascending: false }).limit(10);
      if (error) throw new Error(error.message);
      const rows = data || [];
      const failed = rows.filter((r) => r.transcript_status === "failed").length;
      const pending = rows.filter((r) => r.transcript_status === "pending").length;
      return rows.length ? `last ${rows.length}: ${rows.length - failed - pending} done, ${pending} pending, ${failed} failed` : "no recordings yet";
    }),
  };
  const all = Object.values(checks).every((c) => c.ok);
  return NextResponse.json({ ok: all, checked_at: new Date().toISOString(), checks }, { status: all ? 200 : 503 });
}
