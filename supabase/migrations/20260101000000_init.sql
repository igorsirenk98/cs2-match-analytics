create extension if not exists "pgcrypto";

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(), external_id text not null unique, name text not null, short_name text not null,
  world_rank int not null default 99, roster jsonb not null default '[]'::jsonb, map_stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(), external_id text not null unique, team_a_id uuid not null references public.teams(id), team_b_id uuid not null references public.teams(id),
  event text not null, format text not null default 'BO3', start_time timestamptz not null, status text not null default 'upcoming',
  score_a int, score_b int, map_stats jsonb not null default '[]'::jsonb, updated_at timestamptz not null default now()
);
create table if not exists public.predictions (
  id uuid primary key default gen_random_uuid(), match_id uuid not null unique references public.matches(id) on delete cascade, is_locked boolean not null default false,
  probability_a numeric not null, probability_b numeric not null, score_pick text not null, winner_pick text not null, has_roster_change boolean not null default false,
  is_winner_correct boolean, is_score_correct boolean, brier_score numeric, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists matches_start_time_idx on public.matches (start_time);
create index if not exists matches_status_start_idx on public.matches (status, start_time);

create or replace function public.score_prediction_after_match()
returns trigger language plpgsql as $$
declare
  prediction public.predictions%rowtype;
  actual_a numeric;
  actual_winner text;
begin
  if new.status <> 'completed' or new.score_a is null or new.score_b is null then return new; end if;
  select * into prediction from public.predictions where match_id = new.id and is_locked = false;
  if not found then return new; end if;
  actual_a := case when new.score_a > new.score_b then 1 else 0 end;
  select case when new.score_a > new.score_b then t.name else t2.name end into actual_winner
    from public.teams t, public.teams t2 where t.id = new.team_a_id and t2.id = new.team_b_id;
  update public.predictions set
    is_locked = true,
    is_winner_correct = (prediction.winner_pick = actual_winner),
    is_score_correct = (prediction.score_pick = new.score_a::text || ':' || new.score_b::text),
    brier_score = round(power(prediction.probability_a / 100 - actual_a, 2), 4),
    updated_at = now()
  where id = prediction.id;
  return new;
end; $$;
drop trigger if exists score_prediction_after_match on public.matches;
create trigger score_prediction_after_match after update of status, score_a, score_b on public.matches
for each row execute function public.score_prediction_after_match();

alter table public.teams enable row level security;
alter table public.matches enable row level security;
alter table public.predictions enable row level security;
create policy "public read teams" on public.teams for select to anon, authenticated using (true);
create policy "public read matches" on public.matches for select to anon, authenticated using (true);
create policy "public read predictions" on public.predictions for select to anon, authenticated using (true);
