export type Card = { id: string; claim: string; why: string; clip?: string; kind?: "claim" | "question" };
export type Prompt = { q: string; h: string };
/** A content reference we show him before a shoot: a reel, an image, a folder. */
export type Reference = { title: string; url: string; note?: string };

/**
 * What a round asks of the client. Two kinds of round:
 *  questionnaire: the onboarding cards, sent once when he is onboarded (number 0)
 *  shoot: questions, the drive, references and photos for one shoot (number 1, 2, 3)
 */
export type RoundConfig = {
  lede?: string;
  intro?: string;
  cards: Card[];
  prompts: Prompt[];
  shootOptions: string[];
  photoAsks: string[]; // "A photo of the listing we will film at"
  references?: Reference[];
  secondsPerPrompt?: number;
  carousel?: Carousel; // the designed carousel for this shoot, saved from HQ
};

/** One slide of an Instagram carousel, 1080 x 1350. */
export type CarouselSlide = {
  style: "photo" | "dark" | "light";
  photoId?: string | null; // one of the shoot's photos
  focus?: number; // 0..100, where the photo is anchored vertically
  focusX?: number; // 0..100, across
  lines: string[]; // *word* turns italic in the house accent face
  size?: "s" | "m" | "l";
  pos?: "top" | "middle" | "bottom";
};
export type Carousel = { slides: CarouselSlide[]; handle?: string; updated_at?: string };

export type RoundKind = "questionnaire" | "shoot";

/** The shoot plan we send him once we have planned the day. */
export type ShootPlan = {
  date?: string; // "Sat 15 Nov"
  callTime?: string; // "9:00 AM"
  place?: string; // "Your place, then the office"
  runOfDay?: string; // free text, one line per stop
  wear?: string;
  bring?: string;
  checklist?: string[]; // day-before ticks
  note?: string;
};

export type ClientConfig = {
  area?: string;
  akshayName?: string;
};

export type Client = {
  id: string;
  slug: string;
  name: string;
  first_name: string;
  portrait_url: string | null;
  wa_number: string | null;
  status: "handshake" | "thinking" | "plan" | "shoot" | "running" | "paused";
  config: ClientConfig;
  shoot_days: string[];
  created_at: string;
  updated_at: string;
};

export type Round = {
  id: string;
  client_id: string;
  kind: RoundKind;
  number: number;
  title: string;
  status: "draft" | "live" | "done";
  config: RoundConfig;
  plan: ShootPlan;
  plan_status: "none" | "sent" | "accepted";
  plan_accepted_at: string | null;
  sent_at: string | null;
  checklist_done: string[];
  shoot_date: string | null;
  shoot_note: string | null;
  created_at: string;
  updated_at: string;
};

/** What HQ and the client strip show for a shoot. Derived, never stored. */
export type ShootStage = "not sent" | "live" | "answered" | "planned" | "confirmed" | "done";

export type CardAnswer = {
  id: string;
  client_id: string;
  round_id: string | null;
  card_id: string;
  verdict: "yes" | "no" | "skip";
  note: string;
  recording_id: string | null;
  updated_at: string;
};

export type Recording = {
  id: string;
  client_id: string;
  round_id: string | null;
  kind: "fix" | "drive" | "answer";
  card_id: string | null;
  storage_path: string;
  mime: string;
  duration_secs: number;
  transcript: string | null;
  transcript_status: "pending" | "running" | "done" | "failed";
  transcript_error: string | null;
  created_at: string;
};

export type Photo = {
  id: string;
  client_id: string;
  round_id: string | null;
  prompt: string;
  storage_path: string;
  mime: string;
  created_at: string;
};

export type Brief = {
  id: string;
  client_id: string;
  content: string;
  model: string | null;
  edited_content: string | null;
  created_at: string;
};

export type Ask = {
  id: string;
  client_id: string;
  question: string;
  status: "open" | "answered";
  answer_text: string;
  recording_id: string | null;
  created_at: string;
  answered_at: string | null;
};

export type Event = {
  id: number;
  client_id: string;
  type: string;
  payload: Record<string, unknown>;
  created_at: string;
};

/** A card on the team board. */
export type TaskStatus = "todo" | "doing" | "review" | "done";
export type Task = {
  id: string;
  client_id: string | null;
  title: string;
  notes: string;
  status: TaskStatus;
  assignee: string;
  due: string | null; // YYYY-MM-DD
  position: number;
  created_by: string;
  created_at: string;
  updated_at: string;
};

/** A Drive folder or any link where assets live. */
export type LinkCategory = "raw" | "edits" | "brand" | "docs" | "other";
export type AssetLink = {
  id: string;
  client_id: string | null;
  title: string;
  url: string;
  category: LinkCategory;
  note: string;
  created_by: string;
  created_at: string;
};

/** What Claude wrote from one answer: the story, a follow-up if the answer is thin, hooks and a script. */
export type StoryCard = {
  id: string;
  client_id: string;
  round_id: string;
  card_id: string;
  recording_id: string | null;
  answer_hash: string;
  status: "running" | "done" | "failed";
  error: string | null;
  model: string | null;
  story: { lines: string[]; hook: string; film: string; private: string | null };
  followup: { question: string; why: string; sent: boolean } | null;
  hooks: { hooks: string[]; script: string; caption: string } | null;
  created_at: string;
  updated_at: string;
};
