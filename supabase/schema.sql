-- refs. personal accounts: favorites and private refs. Run once in Supabase → SQL editor.
create table public.favorites (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ref_id text not null check (char_length(ref_id) between 1 and 40),
  created_at timestamptz not null default now(),
  primary key (user_id, ref_id)
);

create table public.user_refs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_.-]{1,40}$'),
  url text not null check (url ~ '^https://' and char_length(url) <= 2000),
  title text not null default '' check (char_length(title) <= 200),
  description text not null default '' check (char_length(description) <= 400),
  type text not null default 'other' check (char_length(type) <= 20),
  stack text not null default '' check (char_length(stack) <= 40),
  tags text[] not null default '{}' check (cardinality(tags) <= 12),
  note text not null default '' check (char_length(note) <= 1000),
  image text not null default '' check (image = '' or (image ~ '^https://' and char_length(image) <= 2000)),
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  unique (user_id, url)
);

-- everyone sees and changes only their own rows
alter table public.favorites enable row level security;
alter table public.user_refs enable row level security;
create policy "own favorites" on public.favorites for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own refs" on public.user_refs for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.favorites, public.user_refs from anon, authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert, update, delete on public.user_refs to authenticated;

-- free plan limits: 50 own refs, 1000 favorites
create function public.enforce_row_limit() returns trigger language plpgsql set search_path = '' as $$
declare n bigint;
begin
  perform pg_advisory_xact_lock(hashtext(tg_table_name || new.user_id::text));
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into n using new.user_id;
  if n >= tg_argv[0]::bigint then raise exception 'limit_reached' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger user_refs_limit before insert on public.user_refs for each row execute function public.enforce_row_limit('50');
create trigger favorites_limit before insert on public.favorites for each row execute function public.enforce_row_limit('1000');

-- waitlist for paid plans: anyone can add an email, nobody can read the list through the site
create table public.waitlist (
  email text not null check (email ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' and char_length(email) <= 254 and email = lower(email)),
  plan text not null check (plan in ('pro_month', 'pro_year', 'lifetime')),
  created_at timestamptz not null default now(),
  primary key (email, plan)
);
alter table public.waitlist enable row level security;
create policy "join the waitlist" on public.waitlist for insert to anon, authenticated with check (true);
revoke all on public.waitlist from anon, authenticated;
grant insert (email, plan) on public.waitlist to anon, authenticated;
