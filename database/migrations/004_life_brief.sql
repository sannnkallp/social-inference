
-- 004: the Life Brief, saved with the profile (only its owner gets it back)
alter table public.profiles add column life_brief text not null default '' check (char_length(life_brief) <= 6000);
