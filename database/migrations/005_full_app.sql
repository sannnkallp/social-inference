-- 005: everything else the app needs live: groups, listings, jobs and applications, dating, invites,
-- promotions and ad leads, photos, reports, and a few profile settings.
-- Same rule as 001: RLS on, no policies; only the "si" Edge Function (service role) reads and writes.

-- ---------- Profile settings ----------
alter table public.profiles
  add column photo_url     text not null default '' check (char_length(photo_url) <= 300),
  add column relationship  text not null default '' check (relationship in ('', 'Prefer not to say', 'Single', 'In a relationship', 'Married')),
  add column dating        boolean not null default false,
  add column dating_18_at  timestamptz,                 -- when they confirmed they are 18 or older
  add column verified      boolean not null default false,  -- set by the team after an ID check
  add column ai_perms      jsonb not null default '{}'::jsonb,
  add column invited_by    uuid references public.profiles(id) on delete set null;
create index profiles_invited_by on public.profiles (invited_by);
create index profiles_dating on public.profiles (dating) where dating;

-- ---------- Photos (files live in the public "photos" storage bucket) ----------
create table public.profile_photos (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  path        text not null,
  url         text not null,
  shared      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index profile_photos_user on public.profile_photos (user_id, id desc);

-- ---------- Groups: each member is a person together with their AI ----------
create table public.groups (
  id          bigserial primary key,
  name        text not null check (char_length(name) between 1 and 40),
  topic       text not null default 'Networking' check (char_length(topic) <= 30),
  admin       uuid references public.profiles(id) on delete set null,
  is_city     boolean not null default false,          -- open city groups new people join by default
  created_at  timestamptz not null default now()
);
create index groups_admin on public.groups (admin);
create table public.group_members (
  group_id    bigint not null references public.groups(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  joined_at   timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user on public.group_members (user_id);
create table public.group_messages (
  id          bigserial primary key,
  group_id    bigint not null references public.groups(id) on delete cascade,
  sender      uuid references public.profiles(id) on delete set null,   -- null for system lines
  kind        text not null default 'human' check (kind in ('human', 'sys', 'ai')),
  body        text not null check (char_length(body) between 1 and 1000),
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index group_messages_group on public.group_messages (group_id, id);
create index group_messages_sender on public.group_messages (sender);

-- ---------- Market listings ----------
create table public.listings (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  kind        text not null check (kind in ('Buy', 'Sell')),
  title       text not null check (char_length(title) between 3 and 100),
  price       text not null check (char_length(price) between 1 and 40),
  area        text not null default '' check (char_length(area) <= 40),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index listings_recent on public.listings (active, id desc);
create index listings_user on public.listings (user_id);

-- ---------- Jobs and applications ----------
create table public.jobs (
  id          bigserial primary key,
  posted_by   uuid references public.profiles(id) on delete cascade,
  company     text not null check (char_length(company) between 1 and 60),
  role        text not null check (char_length(role) between 2 and 80),
  tags        text[] not null default '{}',
  pay         text not null default '' check (char_length(pay) <= 40),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index jobs_recent on public.jobs (active, id desc);
create index jobs_posted_by on public.jobs (posted_by);
create table public.applications (
  id          bigserial primary key,
  job_id      bigint not null references public.jobs(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  note        text not null default '' check (char_length(note) <= 300),
  created_at  timestamptz not null default now(),
  unique (job_id, user_id)
);
create index applications_user on public.applications (user_id);

-- ---------- Dating: likes and passes (18+, opt-in) ----------
create table public.dating_actions (
  from_user   uuid not null references public.profiles(id) on delete cascade,
  to_user     uuid not null references public.profiles(id) on delete cascade,
  action      text not null check (action in ('like', 'pass', 'report')),
  created_at  timestamptz not null default now(),
  primary key (from_user, to_user),
  check (from_user <> to_user)
);
create index dating_actions_to on public.dating_actions (to_user);

-- ---------- Safety reports ----------
create table public.reports (
  id          bigserial primary key,
  from_user   uuid references public.profiles(id) on delete set null,
  about_user  uuid references public.profiles(id) on delete cascade,
  context     text not null default '' check (char_length(context) <= 40),
  reason      text not null default '' check (char_length(reason) <= 500),
  status      text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at  timestamptz not null default now()
);
create index reports_from on public.reports (from_user);
create index reports_about on public.reports (about_user);

-- ---------- Promotions on Home, and businesses asking to advertise ----------
create table public.promotions (
  id          bigserial primary key,
  tag         text not null default 'Sponsored' check (char_length(tag) <= 20),
  name        text not null check (char_length(name) <= 40),
  line        text not null check (char_length(line) <= 80),
  vis         text not null default '' check (char_length(vis) <= 3),
  color       text not null default '#1F5BFF' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  cta         text not null default 'View offer' check (char_length(cta) <= 20),
  url         text not null default '' check (char_length(url) <= 300),
  is_ad_slot  boolean not null default false,          -- the "Advertise here" slide
  sort        integer not null default 0,
  active      boolean not null default true,
  starts_at   timestamptz,
  ends_at     timestamptz,
  created_at  timestamptz not null default now()
);
create table public.ad_leads (
  id          bigserial primary key,
  user_id     uuid references public.profiles(id) on delete set null,
  business    text not null default '' check (char_length(business) <= 60),
  source      text not null default 'home' check (char_length(source) <= 20),
  created_at  timestamptz not null default now()
);
create index ad_leads_user on public.ad_leads (user_id);
create table public.promo_clicks (
  id          bigserial primary key,
  promo_id    bigint not null references public.promotions(id) on delete cascade,
  user_id     uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index promo_clicks_promo on public.promo_clicks (promo_id);
create index promo_clicks_user on public.promo_clicks (user_id);

-- ---------- Lock everything down ----------
alter table public.profile_photos enable row level security;
alter table public.groups         enable row level security;
alter table public.group_members  enable row level security;
alter table public.group_messages enable row level security;
alter table public.listings       enable row level security;
alter table public.jobs           enable row level security;
alter table public.applications   enable row level security;
alter table public.dating_actions enable row level security;
alter table public.reports        enable row level security;
alter table public.promotions     enable row level security;
alter table public.ad_leads       enable row level security;
alter table public.promo_clicks   enable row level security;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- ---------- Photos bucket: public to read (profile pictures), only the server writes ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- ---------- Starting content: city groups, listings, jobs, promotions ----------
with g as (
  insert into public.groups (name, topic, admin, is_city)
  select x.name, x.topic, (select id from public.profiles where username = x.admin), true
  from (values ('Bandra Founders', 'Startups', 'ana_designs'), ('Sunday Runners', 'Running', 'priya.run'),
               ('Film Night Mumbai', 'Films', 'zara.khan')) as x(name, topic, admin)
  returning id, name
)
insert into public.group_members (group_id, user_id)
select g.id, p.id from g join (values
  ('Bandra Founders', 'ana_designs'), ('Bandra Founders', 'zara.khan'), ('Bandra Founders', 'dev.shah'),
  ('Sunday Runners', 'priya.run'), ('Sunday Runners', 'kabir.r'), ('Sunday Runners', 'ravi.menon'),
  ('Film Night Mumbai', 'zara.khan'), ('Film Night Mumbai', 'anaya.s'), ('Film Night Mumbai', 'meera.j')
) as m(gname, u) on m.gname = g.name join public.profiles p on p.username = m.u;

insert into public.listings (user_id, kind, title, price, area)
select p.id, x.kind, x.title, x.price, x.area from (values
  ('ravi.menon', 'Sell', 'Used bicycle, good condition', '₹6,000', 'Bandra'),
  ('ana_designs', 'Buy', 'Looking for a 2BHK near the station', '₹35k / month', 'Bandra West'),
  ('dev.shah', 'Sell', 'Studio lighting kit', '₹4,500', 'Juhu'),
  ('priya.run', 'Sell', 'Road bike, barely used', '₹18,000', 'Marine Drive'),
  ('kabir.r', 'Buy', 'Looking for a used road bike', '₹15,000–20,000', 'Khar')
) as x(u, kind, title, price, area) join public.profiles p on p.username = x.u;

insert into public.jobs (posted_by, company, role, tags, pay)
select (select id from public.profiles where username = x.u), x.company, x.role, x.tags, x.pay from (values
  ('zara.khan', 'Zara''s startup (sample)', 'Brand designer', array['Design','Startups','Freelance'], '₹30k–45k / month'),
  ('kabir.r', 'Lower Parel agency (sample)', 'CRM freelancer, 2 months', array['CRM','Web','Freelance'], '₹60k total'),
  (null, 'Juhu Surf Studio (sample)', 'Weekend event host', array['Events','Meetups','Music'], '₹800 / hour')
) as x(u, company, role, tags, pay);

insert into public.promotions (tag, name, line, vis, color, cta, is_ad_slot, sort) values
  ('For businesses', 'Advertise here', 'Reach people whose AIs want what you sell', '+', '#1F5BFF', 'Advertise', true, 100);

-- Everyone who already had a profile joins the city groups too
insert into public.group_members (group_id, user_id)
select g.id, p.id from public.groups g cross join public.profiles p where g.is_city and not p.is_sample
on conflict do nothing;
