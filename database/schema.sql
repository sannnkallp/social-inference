-- Social Inference: database schema (Supabase / PostgreSQL 15+)
-- Run in the Supabase SQL editor, or: psql "$DATABASE_URL" -f database/schema.sql
-- Row Level Security (RLS) is on for every user-owned table. Server code uses the
-- service role key, which bypasses RLS, so it must never reach the browser.

create extension if not exists pgcrypto;
create extension if not exists vector;

-- ---------- Enums ----------
create type visibility_level  as enum ('public', 'private', 'hidden');
create type memory_tier       as enum ('working', 'episodic', 'semantic', 'procedural');
create type memory_source     as enum ('stated', 'observed', 'inferred');
create type connection_state  as enum ('proposed', 'awaiting_a', 'awaiting_b', 'accepted', 'rejected', 'blocked', 'expired');
create type thread_kind       as enum ('ai_talk', 'human');
create type sender_kind       as enum ('human', 'agent', 'system');
create type request_kind      as enum ('connection', 'opportunity', 'invitation');
create type request_status    as enum ('pending', 'accepted', 'declined', 'expired');
create type listing_kind      as enum ('buy', 'sell');
create type application_state as enum ('sent', 'viewed', 'replied', 'declined');
create type report_status     as enum ('open', 'reviewing', 'resolved', 'dismissed');
create type actor_kind        as enum ('user', 'agent', 'system', 'admin');

-- ---------- Users and profiles ----------
-- auth.users is managed by Supabase Auth (email, phone OTP).
create table profiles (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  username           text not null check (username ~ '^[a-z0-9_.]{3,20}$'),
  first_name         text not null check (char_length(first_name) between 1 and 40),
  email              text,
  city               text not null default 'Mumbai',
  city_confirmed     boolean not null default false,
  interests          text[] not null default '{}',
  open_to            text[] not null default '{}',
  photo_path         text,                       -- Storage path, not a public URL
  website            text check (website is null or char_length(website) <= 200),
  relationship_status text check (relationship_status in ('prefer_not_to_say','single','in_a_relationship','married')),
  visibility         visibility_level not null default 'private',   -- set in Settings
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create unique index profiles_username_lower on profiles (lower(username));

create table user_settings (
  user_id            uuid primary key references profiles(user_id) on delete cascade,
  ask_before_plans   boolean not null default true,
  first_name_only    boolean not null default true,
  pause_at_night     boolean not null default false,
  dating_enabled     boolean not null default false,
  updated_at         timestamptz not null default now()
);

create table user_photos (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references profiles(user_id) on delete cascade,
  storage_path       text not null,
  shared             boolean not null default false,   -- may be attached to AI requests
  sort_order         int not null default 0,
  created_at         timestamptz not null default now()
);

-- ---------- Life Brief (required onboarding) ----------
create table life_briefs (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references profiles(user_id) on delete cascade,
  scrubbed_text      text not null,        -- after sensitive-line removal; this is what agents read
  removed_lines      int not null default 0,
  version            int not null default 1,
  is_current         boolean not null default true,
  created_at         timestamptz not null default now()
);
create unique index life_briefs_one_current on life_briefs(user_id) where is_current;

create table consents (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references profiles(user_id) on delete cascade,
  purpose            text not null,        -- e.g. 'agent_matching', 'dating', 'job_applications'
  version            text not null,
  granted_at         timestamptz not null default now(),
  revoked_at         timestamptz
);

-- ---------- Agents and memory ----------
create table agents (
  user_id            uuid primary key references profiles(user_id) on delete cascade,
  paused             boolean not null default false,
  autonomy_level     int not null default 3 check (autonomy_level between 0 and 5),
  daily_call_budget  int not null default 200,
  updated_at         timestamptz not null default now()
);

create table memory_items (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references profiles(user_id) on delete cascade,
  tier               memory_tier not null,
  kind               text not null,        -- e.g. 'preference', 'availability', 'episode', 'playbook'
  content            jsonb not null,
  source             memory_source not null,
  confidence         real not null default 1.0 check (confidence between 0 and 1),
  embedding          vector(1536),         -- filled by the embedding job
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  expires_at         timestamptz,
  deleted_at         timestamptz           -- soft delete; hard delete runs on user request
);
create index memory_items_user_tier on memory_items(user_id, tier) where deleted_at is null;
create index memory_items_embedding on memory_items using hnsw (embedding vector_cosine_ops);

-- ---------- Places and live agent presence ----------
-- Agents are placed at public places. Never store a user's real GPS position here.
create table places (
  id                 uuid primary key default gen_random_uuid(),
  city               text not null,
  name               text not null,
  category           text not null,        -- station, cafe, shop, park, venue
  lat                double precision not null,
  lng                double precision not null,
  purpose            text
);

create table agent_presence (
  user_id            uuid primary key references agents(user_id) on delete cascade,
  place_id           uuid references places(id),
  status             text not null default 'idle',   -- idle, walking, talking, resting
  updated_at         timestamptz not null default now()
);

-- ---------- Connections, requests, and threads ----------
create table connections (
  id                 uuid primary key default gen_random_uuid(),
  user_a             uuid not null references profiles(user_id) on delete cascade,
  user_b             uuid not null references profiles(user_id) on delete cascade,
  state              connection_state not null default 'proposed',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (user_a <> user_b),
  check (user_a < user_b)                 -- one row per pair, ordered
);
create unique index connections_pair on connections(user_a, user_b);

create table requests (
  id                 uuid primary key default gen_random_uuid(),
  to_user_id         uuid not null references profiles(user_id) on delete cascade,
  from_user_id       uuid references profiles(user_id) on delete set null,
  kind               request_kind not null,
  summary            text not null,
  attachments        jsonb not null default '[]',     -- only items the sender allowed
  status             request_status not null default 'pending',
  created_at         timestamptz not null default now(),
  decided_at         timestamptz
);
create index requests_inbox on requests(to_user_id, status);

create table threads (
  id                 uuid primary key default gen_random_uuid(),
  kind               thread_kind not null,
  connection_id      uuid references connections(id) on delete cascade,
  turn_count         int not null default 0,
  max_turns          int not null default 4,
  status             text not null default 'open',
  created_at         timestamptz not null default now()
);

create table thread_members (
  thread_id          uuid references threads(id) on delete cascade,
  user_id            uuid references profiles(user_id) on delete cascade,
  primary key (thread_id, user_id)
);

create table messages (
  id                 uuid primary key default gen_random_uuid(),
  thread_id          uuid not null references threads(id) on delete cascade,
  sender_kind        sender_kind not null,
  sender_user_id     uuid references profiles(user_id) on delete set null,
  body               text,
  envelope           jsonb,                -- structured agent message: intent, payload, stage
  attachments        jsonb not null default '[]',
  photo_path         text,
  created_at         timestamptz not null default now(),
  check (body is not null or photo_path is not null or envelope is not null)
);
create index messages_thread_time on messages(thread_id, created_at);

-- ---------- Jobs, companies, and applications ----------
create table companies (
  id                 uuid primary key default gen_random_uuid(),
  owner_user_id      uuid references profiles(user_id) on delete set null,
  name               text not null,
  verified           boolean not null default false,
  created_at         timestamptz not null default now()
);

create table jobs (
  id                 uuid primary key default gen_random_uuid(),
  company_id         uuid not null references companies(id) on delete cascade,
  role               text not null,
  tags               text[] not null default '{}',
  pay_text           text,
  status             text not null default 'open',
  created_at         timestamptz not null default now()
);

create table job_applications (
  id                 uuid primary key default gen_random_uuid(),
  job_id             uuid not null references jobs(id) on delete cascade,
  user_id            uuid not null references profiles(user_id) on delete cascade,
  match_score        int check (match_score between 0 and 100),
  attachments        jsonb not null default '[]',
  state              application_state not null default 'sent',
  created_at         timestamptz not null default now(),
  unique (job_id, user_id)
);

-- ---------- Marketplace listings ----------
create table listings (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references profiles(user_id) on delete cascade,
  kind               listing_kind not null,
  title              text not null,
  price_text         text,
  area               text,
  status             text not null default 'active',
  created_at         timestamptz not null default now()
);

-- ---------- Narratives (public takes on events) ----------
create table narratives (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references profiles(user_id) on delete cascade,
  body               text not null check (char_length(body) between 8 and 500),
  language           text not null check (language in ('English','Hindi','Hinglish','Marathi')),
  tone               text not null check (tone in ('casual','professional')),
  likes_count        int not null default 0,
  moderation_status  text not null default 'visible',
  created_at         timestamptz not null default now()
);

create table narrative_likes (
  narrative_id       uuid references narratives(id) on delete cascade,
  user_id            uuid references profiles(user_id) on delete cascade,
  primary key (narrative_id, user_id)
);

create table narrative_replies (
  id                 uuid primary key default gen_random_uuid(),
  narrative_id       uuid not null references narratives(id) on delete cascade,
  agent_user_id      uuid references profiles(user_id) on delete set null,
  body               text not null,
  language           text not null,
  is_ai              boolean not null default true,      -- always true for agent replies
  created_at         timestamptz not null default now()
);

-- ---------- Dating (opt-in, 18+, verified only) ----------
create table dating_profiles (
  user_id            uuid primary key references profiles(user_id) on delete cascade,
  age                int not null check (age >= 18),
  area               text,
  bio                text check (char_length(bio) <= 300),
  tags               text[] not null default '{}',
  verified           boolean not null default false,     -- set only by the verification flow
  active             boolean not null default false
);

create table dating_actions (
  actor_id           uuid references profiles(user_id) on delete cascade,
  target_id          uuid references profiles(user_id) on delete cascade,
  action             text not null check (action in ('pass','interested')),
  created_at         timestamptz not null default now(),
  primary key (actor_id, target_id),
  check (actor_id <> target_id)
);

create table dating_matches (
  id                 uuid primary key default gen_random_uuid(),
  user_a             uuid not null references profiles(user_id) on delete cascade,
  user_b             uuid not null references profiles(user_id) on delete cascade,
  proposed_plan      jsonb,                              -- place, time; sent only after approval
  status             text not null default 'proposed',
  created_at         timestamptz not null default now(),
  check (user_a < user_b)
);

-- ---------- Safety, audit, notifications ----------
create table reports (
  id                 uuid primary key default gen_random_uuid(),
  reporter_id        uuid references profiles(user_id) on delete set null,
  target_type        text not null check (target_type in ('user','agent','message','narrative','listing','job')),
  target_id          uuid not null,
  reason             text not null,
  status             report_status not null default 'open',
  created_at         timestamptz not null default now()
);

create table blocks (
  blocker_id         uuid references profiles(user_id) on delete cascade,
  blocked_id         uuid references profiles(user_id) on delete cascade,
  created_at         timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

create table audit_log (
  id                 bigint generated always as identity primary key,
  actor_kind         actor_kind not null,
  actor_id           uuid,
  action             text not null,         -- e.g. 'agent.sent_request', 'settings.visibility_changed'
  target_type        text,
  target_id          uuid,
  metadata           jsonb not null default '{}',
  created_at         timestamptz not null default now()
);
-- Append-only: no update or delete policies are ever created for this table.

create table notifications (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references profiles(user_id) on delete cascade,
  kind               text not null,
  payload            jsonb not null default '{}',
  read_at            timestamptz,
  created_at         timestamptz not null default now()
);

create table daily_briefs (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references profiles(user_id) on delete cascade,
  brief_date         date not null,
  payload            jsonb not null,       -- built from events; the model only writes the prose
  created_at         timestamptz not null default now(),
  unique (user_id, brief_date)
);

-- ---------- Follows (one-way, locked: no unfollow) ----------
-- A follow row is never updated or deleted by the user. If a follower unfollows,
-- the server deletes that follower row (service role), so it leaves the list at once.
create table follows (
  follower_id        uuid not null references profiles(user_id) on delete cascade,
  followed_id        uuid not null references profiles(user_id) on delete cascade,
  created_at         timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

-- ---------- Row Level Security ----------
alter table profiles enable row level security;
alter table user_settings enable row level security;
alter table user_photos enable row level security;
alter table life_briefs enable row level security;
alter table consents enable row level security;
alter table agents enable row level security;
alter table memory_items enable row level security;
alter table connections enable row level security;
alter table requests enable row level security;
alter table threads enable row level security;
alter table thread_members enable row level security;
alter table messages enable row level security;
alter table job_applications enable row level security;
alter table listings enable row level security;
alter table narratives enable row level security;
alter table narrative_likes enable row level security;
alter table narrative_replies enable row level security;
alter table dating_profiles enable row level security;
alter table dating_actions enable row level security;
alter table dating_matches enable row level security;
alter table reports enable row level security;
alter table blocks enable row level security;
alter table notifications enable row level security;
alter table daily_briefs enable row level security;
alter table audit_log enable row level security;

alter table follows enable row level security;
create policy follows_read on follows for select using (auth.uid() in (follower_id, followed_id));
create policy follows_insert on follows for insert with check (auth.uid() = follower_id);
-- No update and no delete policies: users cannot unfollow.

-- Owners read and write their own rows.
create policy own_profile on profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy own_settings on user_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy own_photos on user_photos for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy own_brief on life_briefs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy own_memory on memory_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy own_agent on agents for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy own_notifications on notifications for select using (auth.uid() = user_id);
create policy own_daily_brief on daily_briefs for select using (auth.uid() = user_id);
create policy own_blocks on blocks for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

-- Public profile fields for people who can be found (visibility = public or private with a connection).
create view public_profiles as
  select p.user_id, p.first_name, p.city, p.interests, p.open_to
  from profiles p
  where p.visibility = 'public';

-- Connections and requests: only the two people involved.
create policy own_connections on connections for select using (auth.uid() in (user_a, user_b));
create policy own_requests on requests for select using (auth.uid() in (to_user_id, from_user_id));
create policy own_requests_update on requests for update using (auth.uid() = to_user_id);

-- Messages: visible to thread members only.
create policy thread_members_read on thread_members for select using (auth.uid() = user_id);
create policy thread_messages_read on messages for select using (
  exists (select 1 from thread_members m where m.thread_id = messages.thread_id and m.user_id = auth.uid())
);

-- Applications: the applicant sees their own.
create policy own_applications on job_applications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Marketplace, narratives and replies: public read, owner write.
create policy listings_read on listings for select using (status = 'active');
create policy listings_write on listings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy narratives_read on narratives for select using (moderation_status = 'visible');
create policy narratives_write on narratives for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy narrative_replies_read on narrative_replies for select using (true);
create policy narrative_likes_own on narrative_likes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Dating: a profile is visible only when active; actions and matches are private to the two people.
create policy dating_read on dating_profiles for select using (active = true or auth.uid() = user_id);
create policy dating_write on dating_profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy dating_actions_own on dating_actions for all using (auth.uid() = actor_id) with check (auth.uid() = actor_id);
create policy dating_matches_read on dating_matches for select using (auth.uid() in (user_a, user_b));

-- Reports: reporters see their own; moderators use the service role.
create policy own_reports on reports for select using (auth.uid() = reporter_id);
create policy own_reports_insert on reports for insert with check (auth.uid() = reporter_id);

-- ---------- Triggers ----------
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger profiles_touch before update on profiles for each row execute function touch_updated_at();
create trigger settings_touch before update on user_settings for each row execute function touch_updated_at();
create trigger agents_touch before update on agents for each row execute function touch_updated_at();
create trigger memory_touch before update on memory_items for each row execute function touch_updated_at();
create trigger connections_touch before update on connections for each row execute function touch_updated_at();

-- Keep the like counter in step with the likes table.
create or replace function bump_likes() returns trigger language plpgsql as $$
begin
  if (tg_op = 'INSERT') then update narratives set likes_count = likes_count + 1 where id = new.narrative_id;
  elsif (tg_op = 'DELETE') then update narratives set likes_count = likes_count - 1 where id = old.narrative_id;
  end if;
  return null;
end $$;
create trigger narrative_likes_count after insert or delete on narrative_likes for each row execute function bump_likes();

-- ---------- Seed data (demo) ----------
insert into places (city, name, category, lat, lng, purpose) values
  ('Mumbai', 'Bandra Station',  'station',   19.0544, 72.8406, 'check the crowd for a weekend meetup'),
  ('Mumbai', 'Carter Road',     'park',      19.0606, 72.8195, 'look for a designer for a client'),
  ('Mumbai', 'Linking Road',    'shop',      19.0606, 72.8362, 'browse shops for a print partner'),
  ('Mumbai', 'Bandstand',       'park',      19.0474, 72.8198, 'scout the Sunday run group'),
  ('Mumbai', 'Cafe corner',     'cafe',      19.0588, 72.8300, 'find someone to get coffee with');
