-- Social Inference: live core (MVP). Run once on a fresh Supabase project.
-- The browser never touches these tables directly. Every table has Row Level Security ON and
-- no policies, so only the "si" Edge Function (service role) can read or write them.
-- Each phone/browser gets a random device key; the server stores only its SHA-256 hash.

create extension if not exists pgcrypto;

create table public.profiles (
  id            uuid primary key default gen_random_uuid(),
  device_hash   text unique,
  username      text not null check (username ~ '^[a-z0-9_.]{3,20}$'),
  full_name     text not null check (char_length(full_name) between 1 and 60),
  color         text not null default '#1F5BFF' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  city          text not null default 'Mumbai' check (char_length(city) <= 40),
  area          text not null default '' check (char_length(area) <= 40),
  bio           text not null default '' check (char_length(bio) <= 300),
  website       text not null default '' check (char_length(website) <= 200),
  interests     text[] not null default '{}',
  open_to       text[] not null default '{}',
  looking_for   text[] not null default '{}',
  visibility    text not null default 'private' check (visibility in ('public','private','hidden')),
  ai_active     boolean not null default true,
  rules         jsonb not null default '{}'::jsonb,
  account       jsonb not null default '{}'::jsonb,
  is_sample     boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  last_seen     timestamptz not null default now()
);
create unique index profiles_username_lower on public.profiles (lower(username));

create table public.info_items (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  text        text not null check (char_length(text) between 4 and 160),
  shared      boolean not null default true,
  reach       integer not null default 0,
  created_at  timestamptz not null default now()
);
create index info_items_user on public.info_items (user_id, id desc);

create table public.follows (
  follower    uuid not null references public.profiles(id) on delete cascade,
  followee    uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);
create index follows_followee on public.follows (followee);

create table public.thoughts (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  text        text not null check (char_length(text) between 4 and 280),
  lang        text not null default 'English',
  tone        smallint not null default 0,
  shared      boolean not null default true,
  likes       integer not null default 0,
  created_at  timestamptz not null default now()
);
create index thoughts_user on public.thoughts (user_id, id desc);

create table public.thought_replies (
  id          bigserial primary key,
  thought_id  bigint not null references public.thoughts(id) on delete cascade,
  from_user   uuid not null references public.profiles(id) on delete cascade,
  text        text not null check (char_length(text) <= 400),
  created_at  timestamptz not null default now()
);
create index thought_replies_t on public.thought_replies (thought_id);
create index thought_replies_from on public.thought_replies (from_user);

-- One AI-to-AI talk per pair per day (IST). a_user is the side whose SI2 run started it.
create table public.ai_talks (
  id          bigserial primary key,
  a_user      uuid not null references public.profiles(id) on delete cascade,
  b_user      uuid not null references public.profiles(id) on delete cascade,
  day         date not null,
  score       real not null default 0,
  kind        text not null default 'Connection',
  kept        boolean not null default false,
  engine      text not null default 'rules',
  transcript  jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  check (a_user <> b_user)
);
create unique index ai_talks_pair_day on public.ai_talks (least(a_user, b_user), greatest(a_user, b_user), day);
create index ai_talks_a on public.ai_talks (a_user, day);
create index ai_talks_b on public.ai_talks (b_user, day);

create table public.brief_items (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  day         date not null,
  from_user   uuid references public.profiles(id) on delete set null,
  kind        text not null check (kind in ('Connection','Work','Buyer','Plan','Group','Info')),
  line        text not null check (char_length(line) <= 300),
  talk_id     bigint references public.ai_talks(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index brief_items_user_day on public.brief_items (user_id, day desc);
create index brief_items_from on public.brief_items (from_user);
create index brief_items_talk on public.brief_items (talk_id);

create table public.chats (
  id          bigserial primary key,
  a_user      uuid not null references public.profiles(id) on delete cascade,
  b_user      uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  check (a_user < b_user),
  unique (a_user, b_user)
);
create index chats_b on public.chats (b_user);

create table public.messages (
  id          bigserial primary key,
  chat_id     bigint not null references public.chats(id) on delete cascade,
  sender      uuid not null references public.profiles(id) on delete cascade,
  kind        text not null default 'text' check (kind in ('text','brief')),
  body        text not null check (char_length(body) between 1 and 1000),
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index messages_chat on public.messages (chat_id, id);
create index messages_sender on public.messages (sender, created_at);

create table public.requests (
  id          bigserial primary key,
  from_user   uuid not null references public.profiles(id) on delete cascade,
  to_user     uuid not null references public.profiles(id) on delete cascade,
  kind        text not null check (kind in ('Connection','Opportunity','Invitation')),
  what        text not null check (char_length(what) <= 300),
  status      text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at  timestamptz not null default now(),
  unique (from_user, to_user)
);
create index requests_to on public.requests (to_user, status);

alter table public.profiles        enable row level security;
alter table public.info_items      enable row level security;
alter table public.follows         enable row level security;
alter table public.thoughts        enable row level security;
alter table public.thought_replies enable row level security;
alter table public.ai_talks        enable row level security;
alter table public.brief_items     enable row level security;
alter table public.chats           enable row level security;
alter table public.messages        enable row level security;
alter table public.requests        enable row level security;
-- No policies on purpose: anon and authenticated roles get nothing. Only the Edge Function reads and writes.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
