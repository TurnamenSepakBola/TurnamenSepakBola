-- TMS v2 multi-event / multi-category schema for Supabase
create extension if not exists pgcrypto;

create table if not exists public.tournaments(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null,
 slug text not null unique,
 event_date date,
 venue text,
 default_format text not null default 'group_knockout' check(default_format in ('group_knockout','round_robin','knockout')),
 field_count integer not null default 2,
 start_time time not null default '07:30',
 match_minutes integer not null default 30,
 break_minutes integer not null default 0,
 is_public boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists public.categories(
 id uuid primary key default gen_random_uuid(),
 tournament_id uuid not null references public.tournaments(id) on delete cascade,
 name text not null,
 age_label text,
 team_limit integer default 0,
 competition_format text not null default 'group_knockout' check(competition_format in ('group_knockout','round_robin','knockout')),
 created_at timestamptz not null default now(),
 unique(tournament_id,name)
);
create table if not exists public.tournament_groups(
 id uuid primary key default gen_random_uuid(),
 tournament_id uuid not null references public.tournaments(id) on delete cascade,
 category_id uuid not null references public.categories(id) on delete cascade,
 name text not null,
 unique(category_id,name)
);
create table if not exists public.teams(
 id uuid primary key default gen_random_uuid(),
 tournament_id uuid not null references public.tournaments(id) on delete cascade,
 category_id uuid not null references public.categories(id) on delete cascade,
 group_id uuid references public.tournament_groups(id) on delete set null,
 name text not null,
 manager text,
 phone text,
 paid boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists public.players(
 id uuid primary key default gen_random_uuid(),
 tournament_id uuid not null references public.tournaments(id) on delete cascade,
 team_id uuid not null references public.teams(id) on delete cascade,
 full_name text not null,
 jersey_number integer,
 birth_date date,
 eligibility_status text not null default 'pending' check(eligibility_status in ('pending','verified','rejected')),
 created_at timestamptz not null default now()
);
create table if not exists public.matches(
 id uuid primary key default gen_random_uuid(),
 tournament_id uuid not null references public.tournaments(id) on delete cascade,
 category_id uuid not null references public.categories(id) on delete cascade,
 group_id uuid references public.tournament_groups(id) on delete set null,
 match_date date,
 kickoff time,
 field text,
 stage text not null default 'Penyisihan',
 home_team_id uuid references public.teams(id) on delete set null,
 away_team_id uuid references public.teams(id) on delete set null,
 home_score integer,
 away_score integer,
 status text not null default 'scheduled' check(status in ('scheduled','live','finished','cancelled')),
 notes text,
 created_at timestamptz not null default now(),
 check(home_team_id is null or away_team_id is null or home_team_id <> away_team_id)
);
create table if not exists public.payments(
 id uuid primary key default gen_random_uuid(),
 tournament_id uuid not null references public.tournaments(id) on delete cascade,
 team_id uuid not null references public.teams(id) on delete cascade,
 amount numeric(14,2) not null default 0,
 payment_date date,
 method text,
 status text not null default 'unpaid' check(status in ('unpaid','partial','paid')),
 notes text,
 created_at timestamptz not null default now()
);
create index if not exists categories_tournament_idx on public.categories(tournament_id);
create index if not exists teams_tournament_category_idx on public.teams(tournament_id,category_id);
create index if not exists matches_tournament_category_date_idx on public.matches(tournament_id,category_id,match_date);

-- RLS: owner full access. Public visitors can read only data belonging to a published tournament.
alter table public.tournaments enable row level security;
alter table public.categories enable row level security;
alter table public.tournament_groups enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.matches enable row level security;
alter table public.payments enable row level security;

drop policy if exists "owner manages tournaments" on public.tournaments;
create policy "owner manages tournaments" on public.tournaments for all to authenticated
 using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists "public reads published tournaments" on public.tournaments;
create policy "public reads published tournaments" on public.tournaments for select to anon,authenticated using(is_public=true);

-- Child tables: owner access via parent ownership, public read only if parent event is public.
do $$ declare tbl text; begin
 foreach tbl in array array['categories','tournament_groups','teams','players','matches','payments'] loop
  execute format('drop policy if exists "owner manages %1$s" on public.%1$I',tbl);
  execute format('create policy "owner manages %1$s" on public.%1$I for all to authenticated using(exists(select 1 from public.tournaments t where t.id=%1$I.tournament_id and t.owner_id=auth.uid())) with check(exists(select 1 from public.tournaments t where t.id=%1$I.tournament_id and t.owner_id=auth.uid()))',tbl);
 end loop;
end $$;

-- Only public-facing data gets anonymous SELECT. Player personal data, payments and private phone numbers
-- should NOT be publicly selectable. Remove broad public SELECT policies if creating them later.
drop policy if exists "public reads categories" on public.categories;
create policy "public reads categories" on public.categories for select to anon,authenticated
 using(exists(select 1 from public.tournaments t where t.id=categories.tournament_id and t.is_public=true));
drop policy if exists "public reads groups" on public.tournament_groups;
create policy "public reads groups" on public.tournament_groups for select to anon,authenticated
 using(exists(select 1 from public.tournaments t where t.id=tournament_groups.tournament_id and t.is_public=true));
-- Never expose the teams table directly: it contains manager names and private contact data.
-- Public pages must use the sanitized tms_public_pages projection below.
drop policy if exists "public reads teams" on public.teams;
revoke select on public.teams from anon;
-- Public microsites read only the sanitized projection, never the operational tables.
revoke select on public.tournaments, public.categories, public.tournament_groups, public.matches from anon;
drop policy if exists "public reads matches" on public.matches;
create policy "public reads matches" on public.matches for select to anon,authenticated
 using(exists(select 1 from public.tournaments t where t.id=matches.tournament_id and t.is_public=true));

-- Do not create anon read policy for players or payments.


-- TMS browser workspace persistence.
-- Private workspace JSON stores the complete admin dataset and is owner-only.
create table if not exists public.tms_workspaces(
 owner_id uuid primary key references auth.users(id) on delete cascade,
 data jsonb not null default '{"events":[]}'::jsonb,
 updated_at timestamptz not null default now()
);
alter table public.tms_workspaces enable row level security;
drop policy if exists "owner manages TMS workspace" on public.tms_workspaces;
create policy "owner manages TMS workspace" on public.tms_workspaces
 for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
grant select,insert,update,delete on public.tms_workspaces to authenticated;

-- Sanitized public projection: excludes manager contact details, players and payment records.
create table if not exists public.tms_public_pages(
 slug text primary key,
 owner_id uuid not null references auth.users(id) on delete cascade,
 is_public boolean not null default true,
 data jsonb not null,
 updated_at timestamptz not null default now()
);
alter table public.tms_public_pages enable row level security;
drop policy if exists "public reads published TMS pages" on public.tms_public_pages;
create policy "public reads published TMS pages" on public.tms_public_pages
 for select to anon,authenticated using(is_public=true);
drop policy if exists "owner manages TMS public pages" on public.tms_public_pages;
create policy "owner manages TMS public pages" on public.tms_public_pages
 for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
grant select on public.tms_public_pages to anon,authenticated;
grant insert,update,delete,select on public.tms_public_pages to authenticated;
