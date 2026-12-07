import { supabaseAdmin } from "./supabase-admin";
import { getClientById, getRound } from "./db";
import type { StoryCard } from "./types";

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

/**
 * One story card per answered question: the story in three lines, his best sentence verbatim,
 * what to film, what must stay private; one follow-up if the answer is thin; three hooks,
 * a 30-second voiceover script and a caption in his own register.
 * Runs after a transcript lands or a typed answer is long enough. Nothing here reaches the client.
 */
export async function buildStoryCard(clientId: string, roundId: string, cardId: string): Promise<StoryCard | null> {
  const sb = supabaseAdmin();
  const [client, round] = await Promise.all([getClientById(clientId), getRound(roundId)]);
  if (!client || !round) return null;
  const card = round.config.cards.find((c) => c.id === cardId);
  if (!card) return null;
  const { data: a } = await sb.from("card_answers").select("*").eq("round_id", roundId).eq("card_id", cardId).maybeSingle();
  if (!a) return null;
  let transcript = "";
  if (a.recording_id) {
    const { data: rec } = await sb.from("recordings").select("transcript, transcript_status").eq("id", a.recording_id).maybeSingle();
    if (rec?.transcript_status === "done") transcript = rec.transcript || "";
  }
  const said = [a.note ? `Typed: ${a.note}` : "", transcript ? `Said (transcript): ${transcript}` : ""].filter(Boolean).join("\n\n");
  if (said.replace(/^(Typed|Said \(transcript\)): /gm, "").trim().length < 80) return null; // nothing to build from

  const source = `${a.verdict}|${a.note || ""}|${transcript}`;
  const hash = await sha(source);
  const { data: existing } = await sb.from("story_cards").select("*").eq("round_id", roundId).eq("card_id", cardId).maybeSingle();
  if (existing && existing.answer_hash === hash && existing.status === "done") return existing as StoryCard;

  await sb.from("story_cards").upsert({ client_id: clientId, round_id: roundId, card_id: cardId, recording_id: a.recording_id, answer_hash: hash, status: "running", error: null }, { onConflict: "round_id,card_id" });

  try {
    const out = await ask(client.first_name, client.config.area || "", card.claim, card.why, said);
    const { data } = await sb.from("story_cards").upsert({
      client_id: clientId, round_id: roundId, card_id: cardId, recording_id: a.recording_id, answer_hash: hash, status: "done", error: null, model: MODEL,
      story: out.story, followup: out.followup, hooks: out.hooks,
    }, { onConflict: "round_id,card_id" }).select("*").single();
    return data as StoryCard;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await sb.from("story_cards").update({ status: "failed", error: msg.slice(0, 500) }).eq("round_id", roundId).eq("card_id", cardId);
    throw e;
  }
}

/** Every answered question on a round that has no card yet, or whose answer changed. */
export async function buildStoryCardsForRound(clientId: string, roundId: string): Promise<number> {
  const sb = supabaseAdmin();
  const { data: answers } = await sb.from("card_answers").select("card_id").eq("round_id", roundId);
  let n = 0;
  for (const a of answers || []) { try { const c = await buildStoryCard(clientId, roundId, a.card_id); if (c) n++; } catch (e) { console.error("story card failed", a.card_id, e); } }
  return n;
}

type Out = { story: StoryCard["story"]; followup: StoryCard["followup"]; hooks: StoryCard["hooks"] };

async function ask(firstName: string, area: string, question: string, nudge: string, said: string): Promise<Out> {
  const system = `You work inside a small personal brand studio that films real estate agents and founders in Melbourne. You read one client answer and turn it into working notes for the team. Plain English, short sentences. No em dashes, no exclamation marks, no emoji, no marketing words (leverage, elevate, journey, authentic, game-changer, unlock). Never invent facts, numbers or names that are not in the answer. If he mixed Hindi or Punjabi with English, keep that mix in the hooks and the script, written in Latin script. Leave out client names, addresses and sale prices from everything except the private field, and if he said "background only" about something, it goes in private and nowhere else.
Return JSON only, this exact shape:
{
  "story": {
    "lines": ["three short lines that tell the story, each under 18 words"],
    "hook": "his single best sentence, verbatim from the answer, the one you would open a reel with",
    "film": "one line: what we point the camera at to show this story (a place, an action, an object)",
    "private": "anything he said that must not be used, or null"
  },
  "followup": { "question": "one plain question, under 20 words, that gets the missing piece", "why": "under 12 words" } or null if the answer already has a clear moment, a stake and an outcome,
  "hooks": {
    "hooks": ["three opening lines for a reel, each under 14 words, in his register, the first one close to his own words"],
    "script": "a 30 second voiceover in first person, about 75 words, built only from what he said, his rhythm, no sales pitch",
    "caption": "one caption, under 30 words, no hashtags"
  }
}`;
  const user = `Client: ${firstName}${area ? `, ${area}` : ""}.
Question we asked: ${question}
Nudge under it: ${nudge}

What he answered:
${said}`;
  let text = await callModel(system, user);
  let json: Partial<Out>;
  try { json = parseJson(text); }
  catch {
    // One retry, asking for the JSON alone. If that fails too, the error carries the start of what came back.
    text = await callModel(system + "\nReturn only the JSON object. No prose before or after it.", user);
    try { json = parseJson(text); } catch (e) { throw new Error(`model did not return JSON (${e instanceof Error ? e.message : "parse"}): ${text.slice(0, 200)}`); }
  }
  const story = json.story || { lines: [], hook: "", film: "", private: null };
  return {
    story: { lines: (story.lines || []).map(String).slice(0, 3), hook: String(story.hook || ""), film: String(story.film || ""), private: story.private ? String(story.private) : null },
    followup: json.followup && json.followup.question ? { question: String(json.followup.question), why: String(json.followup.why || ""), sent: false } : null,
    hooks: json.hooks ? { hooks: (json.hooks.hooks || []).map(String).slice(0, 3), script: String(json.hooks.script || ""), caption: String(json.hooks.caption || "") } : null,
  };
}

function parseJson(text: string): Partial<Out> {
  const cleaned = text.replace(/```(?:json)?/g, "").trim();
  const a = cleaned.indexOf("{"); const b = cleaned.lastIndexOf("}");
  if (a === -1 || b === -1 || b <= a) throw new Error("no object in reply");
  return JSON.parse(cleaned.slice(a, b + 1)) as Partial<Out>;
}

async function callModel(system: string, user: string): Promise<string> {
  const anthropic = process.env.ANTHROPIC_API_KEY;
  if (anthropic) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": anthropic, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, max_tokens: 4000, system, messages: [{ role: "user", content: user }] }),
    });
    if (!r.ok) throw new Error(`Anthropic ${r.status}: ${(await r.text()).slice(0, 300)}`);
    const j = (await r.json()) as { content: { type: string; text?: string }[] };
    return j.content.filter((c) => c.type === "text").map((c) => c.text || "").join("\n").trim();
  }
  const openai = process.env.OPENAI_API_KEY;
  if (!openai) throw new Error("Set ANTHROPIC_API_KEY or OPENAI_API_KEY");
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${openai}`, "content-type": "application/json" },
    body: JSON.stringify({ model: "gpt-4.1", max_tokens: 4000, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const j = (await r.json()) as { choices: { message: { content: string } }[] };
  return (j.choices[0]?.message?.content || "").trim();
}

async function sha(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
