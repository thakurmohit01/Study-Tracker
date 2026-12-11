-- StudyFlow Supabase Profiles Schema, Trigger, and Row-Level Security
-- Run this SQL in your Supabase Dashboard -> SQL Editor

-- 1. Create profiles table (no avatar column; LetterAvatar renders dynamically from full_name/username)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  username text not null default '',
  phone text not null default '',
  dob date,
  institution text not null default '',
  course text not null default '',
  year_or_semester text not null default '',
  preparing_for text not null default '',
  city_country text not null default '',
  timezone text not null default 'UTC',
  daily_target_hours numeric(4,2) not null default 5.00 check (daily_target_hours between 0.5 and 16),
  bio text not null default '' check (char_length(bio) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Auto-update updated_at on profile updates
create or replace function public.set_profile_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_profile_updated_at();

-- 3. Trigger function on auth.users to copy signUp options.data metadata into public.profiles
-- Works even when email confirmation is enabled and no active session exists yet.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  raw_dob text := nullif(trim(meta->>'dob'), '');
  raw_target text := nullif(trim(meta->>'daily_target_hours'), '');
  parsed_target numeric(4,2) := 5.00;
begin
  if raw_target is not null then
    begin
      parsed_target := least(16, greatest(0.5, raw_target::numeric(4,2)));
    exception when others then
      parsed_target := 5.00;
    end;
  end if;

  insert into public.profiles (
    id,
    email,
    full_name,
    username,
    phone,
    dob,
    institution,
    course,
    year_or_semester,
    preparing_for,
    city_country,
    timezone,
    daily_target_hours,
    bio
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(meta->>'full_name', ''),
    coalesce(meta->>'username', ''),
    coalesce(meta->>'phone', ''),
    case when raw_dob ~ '^\d{4}-\d{2}-\d{2}$' then raw_dob::date else null end,
    coalesce(meta->>'institution', ''),
    coalesce(meta->>'course', ''),
    coalesce(meta->>'year_or_semester', ''),
    coalesce(meta->>'preparing_for', ''),
    coalesce(meta->>'city_country', ''),
    coalesce(nullif(meta->>'timezone', ''), 'UTC'),
    parsed_target,
    left(coalesce(meta->>'bio', ''), 160)
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = excluded.full_name,
    username = excluded.username,
    phone = excluded.phone,
    dob = excluded.dob,
    institution = excluded.institution,
    course = excluded.course,
    year_or_semester = excluded.year_or_semester,
    preparing_for = excluded.preparing_for,
    city_country = excluded.city_country,
    timezone = excluded.timezone,
    daily_target_hours = excluded.daily_target_hours,
    bio = excluded.bio;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Enable Row Level Security and allow users to read/update only their own row
alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);
