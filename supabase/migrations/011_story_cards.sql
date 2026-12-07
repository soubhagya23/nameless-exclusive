-- 011: story cards. One per answered question: the story, a follow-up if thin, hooks and a script. Written by Claude, read in HQ only.
create table if not exists story_cards (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  round_id uuid not null references rounds(id) on delete cascade,
  card_id text not null,
  recording_id uuid references recordings(id) on delete set null,
  answer_hash text not null default '',
  status text not null default 'running' check (status in ('running','done','failed')),
  error text,
  model text,
  story jsonb not null default '{}'::jsonb,
  followup jsonb,
  hooks jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (round_id, card_id)
);
create index if not exists idx_story_cards_client on story_cards(client_id, round_id);
alter table story_cards enable row level security;
drop trigger if exists story_cards_updated_at on story_cards;
create trigger story_cards_updated_at before update on story_cards for each row execute function set_updated_at();
