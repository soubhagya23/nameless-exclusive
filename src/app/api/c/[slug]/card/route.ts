import { NextResponse, after } from "next/server";
export const maxDuration = 60;
import { buildStoryCard } from "@/lib/stories";
import { getClientBySlug, getRound, logEvent } from "@/lib/db";
import { supabaseAdmin } from "@/lib/supabase-admin";

/** Which kind of device the tap came from, for the activity feed. Never the full user agent. */
function deviceOf(req: Request) {
  const ua = req.headers.get("user-agent") || "";
  if (/iPhone/i.test(ua)) return "iPhone"; if (/iPad/i.test(ua)) return "iPad"; if (/Android/i.test(ua)) return "Android";
  if (/Macintosh/i.test(ua)) return "Mac"; if (/Windows/i.test(ua)) return "Windows"; return "";
}

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const client = await getClientBySlug(slug);
  if (!client) return NextResponse.json({ error: "not found" }, { status: 404 });
  const body = await req.json().catch(() => null);
  const round = await getRound(String(body?.roundId || ""));
  if (!round || round.client_id !== client.id || round.status !== "live") return NextResponse.json({ error: "round not live" }, { status: 409 });
  const card_id = String(body?.card_id || "");
  const verdict = String(body?.verdict || "");
  if (!round.config.cards.some((c) => c.id === card_id) || !["yes", "no", "skip", "reopen"].includes(verdict)) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  if (verdict === "reopen") {
    // Only a skip can be taken back. A sent answer stays sent.
    const { error } = await supabaseAdmin().from("card_answers").delete().eq("round_id", round.id).eq("card_id", card_id).eq("verdict", "skip");
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await logEvent(client.id, "card_reopened", { round: round.number, card_id, device: deviceOf(req) });
    return NextResponse.json({ ok: true });
  }
  const note = String(body?.note || "").slice(0, 2000);
  const recording_id = body?.recording_id ? String(body.recording_id) : null;
  const { error } = await supabaseAdmin()
    .from("card_answers")
    .upsert({ client_id: client.id, round_id: round.id, card_id, verdict, note, recording_id }, { onConflict: "round_id,card_id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await logEvent(client.id, "card", { round: round.number, card_id, verdict, note, device: deviceOf(req) });
  // A real answer (voice, or a typed one with something in it) gets a story card written in the background.
  if (verdict !== "skip" && (recording_id || note.length >= 80)) after(async () => { try { await buildStoryCard(client.id, round.id, card_id); } catch (e) { console.error("story card failed", e); } });
  return NextResponse.json({ ok: true });
}
