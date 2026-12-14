-- 007: logins. Email (unique) and password, plus an optional phone number. Passwords are stored as
-- PBKDF2-SHA256 hashes with a random salt, never as text. One account can be signed in on several
-- phones: each phone's device key (its SHA-256) is a row in "devices". Failed logins are counted to slow guessing.
alter table public.profiles
  add column email     text check (email is null or (char_length(email) <= 120 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  add column phone     text check (phone is null or phone ~ '^\+?[0-9]{8,15}$'),
  add column pw_hash   text,
  add column pw_salt   text,
  add column pw_iter   integer;
create unique index profiles_email_lower on public.profiles (lower(email)) where email is not null;
create unique index profiles_phone on public.profiles (phone) where phone is not null;

create table public.devices (
  device_hash  text primary key,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  last_seen    timestamptz not null default now()
);
create index devices_user on public.devices (user_id);
-- phones that were already linked keep working
insert into public.devices (device_hash, user_id)
select device_hash, id from public.profiles where device_hash is not null
on conflict do nothing;

create table public.login_attempts (
  id           bigserial primary key,
  email        text not null,
  device_hash  text not null,
  ok           boolean not null,
  created_at   timestamptz not null default now()
);
create index login_attempts_email on public.login_attempts (lower(email), created_at desc);
create index login_attempts_device on public.login_attempts (device_hash, created_at desc);

alter table public.devices        enable row level security;
alter table public.login_attempts enable row level security;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
