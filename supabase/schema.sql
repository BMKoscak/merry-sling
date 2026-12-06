-- Merry Sling! global leaderboard. Paste into Supabase > SQL Editor and run once.

create table if not exists public.scores (
  level      text        not null,
  pid        uuid        not null,                 -- random per-browser player id (never exposed to readers)
  name       text        not null check (name ~ '^[A-Za-z0-9 _.!-]{1,16}$'),
  score      integer     not null check (score between 0 and 5000000),
  stars      smallint    not null check (stars between 0 and 3),
  updated_at timestamptz not null default now(),
  primary key (level, pid)
);
create index if not exists scores_level_score on public.scores (level, score desc);

alter table public.scores enable row level security;
drop policy if exists "anyone can read scores" on public.scores;
create policy "anyone can read scores" on public.scores for select to anon, authenticated using (true);
-- no insert/update/delete policies: all writes go through submit_score() below

-- readers can see everything except the player id
revoke all on public.scores from anon, authenticated;
grant select (level, name, score, stars, updated_at) on public.scores to anon, authenticated;

create or replace function public.submit_score(p_level text, p_pid uuid, p_name text, p_score integer, p_stars integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  mine integer;
begin
  -- s1..s24 story, a2026-1..a2026-24 advent, c-xxxxxxx shared custom levels
  if p_level !~ '^(s([1-9]|1[0-9]|2[0-4])|a20[0-9]{2}-([1-9]|1[0-9]|2[0-4])|c-[0-9a-z]{7})$' then
    raise exception 'bad level';
  end if;
  insert into scores as s (level, pid, name, score, stars)
  values (p_level, p_pid, p_name, p_score, p_stars)
  on conflict (level, pid) do update
    set name = excluded.name,
        stars = greatest(s.stars, excluded.stars),
        updated_at = case when excluded.score > s.score then now() else s.updated_at end,
        score = greatest(s.score, excluded.score);
  select score into mine from scores where level = p_level and pid = p_pid;
  return (select count(*) + 1 from scores where level = p_level and score > mine);
end;
$$;

revoke all on function public.submit_score(text, uuid, text, integer, integer) from public;
grant execute on function public.submit_score(text, uuid, text, integer, integer) to anon, authenticated;
