-- ============================================================================
-- StudyFlow Complete Supabase SQL (Profiles + Real-Time Chat + Safety & RLS)
-- Safe to run once (and re-run) in Supabase Dashboard -> SQL Editor.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. PROFILES + USERNAME PREREQUISITE (Step 0)
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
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

alter table public.profiles
  add column if not exists username text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_username_format_chk'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_username_format_chk
      check (username = '' or username ~ '^[a-z][a-z0-9_]{2,19}$');
  end if;
end $$;

-- Case-insensitive unique index on non-empty usernames
create unique index if not exists idx_profiles_username_ci
  on public.profiles (lower(username))
  where username <> '';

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
  raw_username text := lower(trim(coalesce(meta->>'username', '')));
  safe_username text := '';
  parsed_target numeric(4,2) := 5.00;
begin
  if raw_username ~ '^[a-z][a-z0-9_]{2,19}$' then
    if not exists (
      select 1 from public.profiles
      where lower(username) = raw_username and id <> new.id
    ) then
      safe_username := raw_username;
    end if;
  end if;

  if raw_target is not null then
    begin
      parsed_target := least(16, greatest(0.5, raw_target::numeric(4,2)));
    exception when others then
      parsed_target := 5.00;
    end;
  end if;

  insert into public.profiles (
    id, email, full_name, username, phone, dob, institution,
    course, year_or_semester, preparing_for, city_country, timezone,
    daily_target_hours, bio
  )
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(meta->>'full_name', ''),
    safe_username,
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
    username = case when public.profiles.username = '' then excluded.username else public.profiles.username end,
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

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ============================================================================
-- 2. CHAT, FRIENDSHIPS, BLOCKS & REPORTS TABLES (Steps 1 & 5)
-- ============================================================================

create table if not exists public.blocked_users (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index if not exists idx_blocked_users_blocked on public.blocked_users (blocked_id);

create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  check (sender_id <> receiver_id)
);

-- Only one pending request between any pair of users regardless of direction
create unique index if not exists idx_friend_requests_unique_pending_pair
  on public.friend_requests (least(sender_id, receiver_id), greatest(sender_id, receiver_id))
  where status = 'pending';

create index if not exists idx_friend_requests_receiver on public.friend_requests (receiver_id, status, created_at desc);
create index if not exists idx_friend_requests_sender on public.friend_requests (sender_id, status, created_at desc);

create table if not exists public.friendships (
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a, user_b),
  check (user_a < user_b)
);

create index if not exists idx_friendships_user_b on public.friendships (user_b, user_a);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('direct', 'group')),
  name text,
  direct_pair_key text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  last_message_preview text not null default '',
  check (
    (type = 'direct' and name is null and direct_pair_key is not null)
    or
    (type = 'group' and direct_pair_key is null and name is not null and char_length(trim(name)) between 2 and 40)
  )
);

-- Enforce one direct conversation per pair of friends
create unique index if not exists idx_conversations_direct_pair
  on public.conversations (direct_pair_key)
  where type = 'direct';

create index if not exists idx_conversations_last_msg
  on public.conversations (last_message_at desc nulls last, created_at desc);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  status text not null default 'active' check (status in ('invited', 'active', 'left', 'removed')),
  invited_by uuid references auth.users(id) on delete set null,
  muted boolean not null default false,
  primary key (conversation_id, user_id)
);

create index if not exists idx_conv_members_user_status on public.conversation_members (user_id, status);
create index if not exists idx_conv_members_conv_status on public.conversation_members (conversation_id, status);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  client_id text
);

create unique index if not exists idx_messages_client_dedup
  on public.messages (conversation_id, sender_id, client_id)
  where client_id is not null;

create index if not exists idx_messages_conv_created
  on public.messages (conversation_id, created_at desc);

create table if not exists public.chat_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reported_user_id uuid references auth.users(id) on delete set null,
  message_id uuid references public.messages(id) on delete set null,
  reason text not null check (char_length(trim(reason)) between 3 and 500),
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_reports_created on public.chat_reports (created_at desc);

create table if not exists public.user_search_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  searched_at timestamptz not null default now()
);

create index if not exists idx_user_search_logs_user_time
  on public.user_search_logs (user_id, searched_at desc);

-- ============================================================================
-- 3. SECURITY DEFINER HELPERS (Avoid recursive RLS policies)
-- ============================================================================

create or replace function public.is_conversation_member(
  p_conversation_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = p_user_id
      and cm.status = 'active'
  );
$$;

create or replace function public.is_conversation_admin(
  p_conversation_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = p_user_id
      and cm.status = 'active'
      and cm.role = 'admin'
  );
$$;

create or replace function public.has_conversation_invite(
  p_conversation_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = p_conversation_id
      and cm.user_id = p_user_id
      and cm.status = 'invited'
  );
$$;

create or replace function public.are_friends(
  p_user_1 uuid,
  p_user_2 uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.friendships f
    where f.user_a = least(p_user_1, p_user_2)
      and f.user_b = greatest(p_user_1, p_user_2)
  );
$$;

create or replace function public.is_blocked_between(
  p_user_1 uuid,
  p_user_2 uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p_user_1 is null or p_user_2 is null then false
    else exists (
      select 1
      from public.blocked_users b
      where (b.blocker_id = p_user_1 and b.blocked_id = p_user_2)
         or (b.blocker_id = p_user_2 and b.blocked_id = p_user_1)
    )
  end;
$$;

-- ============================================================================
-- 4. ROW-LEVEL SECURITY POLICIES ON ALL CHAT TABLES
-- ============================================================================

alter table public.blocked_users enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.chat_reports enable row level security;
alter table public.user_search_logs enable row level security;

-- blocked_users
drop policy if exists "Users manage own blocks" on public.blocked_users;
create policy "Users manage own blocks"
  on public.blocked_users for all to authenticated
  using (blocker_id = auth.uid())
  with check (blocker_id = auth.uid());

-- friend_requests (visible only to sender and receiver; mutations via RPC)
drop policy if exists "Users view own friend requests" on public.friend_requests;
create policy "Users view own friend requests"
  on public.friend_requests for select to authenticated
  using (auth.uid() in (sender_id, receiver_id));

-- friendships (visible only to the two friends; mutations via RPC)
drop policy if exists "Users view own friendships" on public.friendships;
create policy "Users view own friendships"
  on public.friendships for select to authenticated
  using (auth.uid() in (user_a, user_b));

-- conversations (visible to active or invited members)
drop policy if exists "Members view conversations" on public.conversations;
create policy "Members view conversations"
  on public.conversations for select to authenticated
  using (
    public.is_conversation_member(id, auth.uid())
    or public.has_conversation_invite(id, auth.uid())
  );

-- conversation_members
drop policy if exists "Members view conversation memberships" on public.conversation_members;
create policy "Members view conversation memberships"
  on public.conversation_members for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_conversation_member(conversation_id, auth.uid())
  );

-- messages (active members only; hide messages from blocked users; edit/delete own only)
drop policy if exists "Active members read messages" on public.messages;
create policy "Active members read messages"
  on public.messages for select to authenticated
  using (
    public.is_conversation_member(conversation_id, auth.uid())
    and not public.is_blocked_between(auth.uid(), sender_id)
  );

drop policy if exists "Active members send messages" on public.messages;
create policy "Active members send messages"
  on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id, auth.uid())
  );

drop policy if exists "Senders edit or soft-delete own messages" on public.messages;
create policy "Senders edit or soft-delete own messages"
  on public.messages for update to authenticated
  using (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id, auth.uid())
  )
  with check (
    sender_id = auth.uid()
    and public.is_conversation_member(conversation_id, auth.uid())
  );

-- chat_reports
drop policy if exists "Users submit own reports" on public.chat_reports;
create policy "Users submit own reports"
  on public.chat_reports for insert to authenticated
  with check (reporter_id = auth.uid());

drop policy if exists "Users view own reports" on public.chat_reports;
create policy "Users view own reports"
  on public.chat_reports for select to authenticated
  using (reporter_id = auth.uid());

-- ============================================================================
-- 5. TRIGGERS (Message preview, Rate limiting, Account deletion cleanup)
-- ============================================================================

create or replace function public.enforce_message_insert_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conv_type text;
  v_other_id uuid;
  v_recent_count integer;
begin
  if new.sender_id is null then
    raise exception 'Sender is required';
  end if;

  if not public.is_conversation_member(new.conversation_id, new.sender_id) then
    raise exception 'NOT_CONVERSATION_MEMBER';
  end if;

  select c.type into v_conv_type
  from public.conversations c
  where c.id = new.conversation_id;

  if v_conv_type = 'direct' then
    select cm.user_id into v_other_id
    from public.conversation_members cm
    where cm.conversation_id = new.conversation_id
      and cm.user_id <> new.sender_id
    limit 1;

    if v_other_id is not null and public.is_blocked_between(new.sender_id, v_other_id) then
      raise exception 'USER_BLOCKED';
    end if;

    if v_other_id is not null and not public.are_friends(new.sender_id, v_other_id) then
      raise exception 'NOT_FRIENDS';
    end if;
  end if;

  -- Rate limit: max 20 messages per 10 seconds per user
  select count(*) into v_recent_count
  from public.messages m
  where m.sender_id = new.sender_id
    and m.created_at > now() - interval '10 seconds';

  if v_recent_count >= 20 then
    raise exception 'RATE_LIMIT_MESSAGES';
  end if;

  new.body := trim(new.body);
  return new;
end;
$$;

drop trigger if exists trg_messages_before_insert on public.messages;
create trigger trg_messages_before_insert
  before insert on public.messages
  for each row execute function public.enforce_message_insert_rules();

create or replace function public.update_conversation_last_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conv_type text;
  v_sender_name text;
  v_preview text;
begin
  select c.type into v_conv_type
  from public.conversations c
  where c.id = new.conversation_id;

  if new.deleted_at is not null then
    v_preview := 'This message was deleted';
  else
    v_preview := left(regexp_replace(new.body, '\s+', ' ', 'g'), 100);
    if v_conv_type = 'group' then
      select coalesce(
        nullif(split_part(trim(p.full_name), ' ', 1), ''),
        nullif(p.username, ''),
        'Deleted user'
      )
      into v_sender_name
      from public.profiles p
      where p.id = new.sender_id;

      if v_sender_name is null then
        v_sender_name := 'Deleted user';
      end if;
      v_preview := left(v_sender_name || ': ' || v_preview, 110);
    end if;
  end if;

  if tg_op = 'INSERT' then
    update public.conversations
    set last_message_at = new.created_at,
        last_message_preview = v_preview
    where id = new.conversation_id;
  elsif tg_op = 'UPDATE' then
    -- Only update preview if this is the latest message in the conversation
    if not exists (
      select 1 from public.messages m
      where m.conversation_id = new.conversation_id
        and m.created_at > new.created_at
    ) then
      update public.conversations
      set last_message_preview = v_preview
      where id = new.conversation_id;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_messages_after_write on public.messages;
create trigger trg_messages_after_write
  after insert or update of body, deleted_at on public.messages
  for each row execute function public.update_conversation_last_message();

-- Clean up memberships, friendships, and promote next group admin on account deletion
-- while keeping messages anonymized (sender_id becomes NULL via FK ON DELETE SET NULL)
create or replace function public.handle_user_deleted_chat_cleanup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  rec record;
  v_next_admin uuid;
begin
  -- Promote longest-standing active member if user was the last admin of a group
  for rec in
    select cm.conversation_id
    from public.conversation_members cm
    join public.conversations c on c.id = cm.conversation_id
    where cm.user_id = old.id
      and cm.status = 'active'
      and cm.role = 'admin'
      and c.type = 'group'
  loop
    if not exists (
      select 1 from public.conversation_members other
      where other.conversation_id = rec.conversation_id
        and other.user_id <> old.id
        and other.status = 'active'
        and other.role = 'admin'
    ) then
      select other.user_id into v_next_admin
      from public.conversation_members other
      where other.conversation_id = rec.conversation_id
        and other.user_id <> old.id
        and other.status = 'active'
      order by other.joined_at asc
      limit 1;

      if v_next_admin is not null then
        update public.conversation_members
        set role = 'admin'
        where conversation_id = rec.conversation_id
          and user_id = v_next_admin;
      end if;
    end if;
  end loop;

  delete from public.friend_requests where sender_id = old.id or receiver_id = old.id;
  delete from public.friendships where user_a = old.id or user_b = old.id;
  delete from public.blocked_users where blocker_id = old.id or blocked_id = old.id;
  delete from public.conversation_members where user_id = old.id;
  update public.messages set sender_id = null where sender_id = old.id;

  return old;
end;
$$;

drop trigger if exists on_auth_user_deleted_chat on auth.users;
create trigger on_auth_user_deleted_chat
  before delete on auth.users
  for each row execute function public.handle_user_deleted_chat_cleanup();

-- ============================================================================
-- 6. RPC FUNCTIONS (Step 0, Step 1, Step 5)
-- ============================================================================

create or replace function public.check_username_available(p_username text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text := lower(trim(coalesce(p_username, '')));
begin
  if v_clean !~ '^[a-z][a-z0-9_]{2,19}$' then
    return false;
  end if;

  return not exists (
    select 1
    from public.profiles p
    where lower(p.username) = v_clean
      and p.id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
  );
end;
$$;

create or replace function public.set_my_username(p_username text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := lower(trim(coalesce(p_username, '')));
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if v_clean !~ '^[a-z][a-z0-9_]{2,19}$' then
    raise exception 'INVALID_USERNAME';
  end if;

  if exists (
    select 1 from public.profiles p
    where lower(p.username) = v_clean and p.id <> v_uid
  ) then
    raise exception 'USERNAME_TAKEN';
  end if;

  update public.profiles
  set username = v_clean
  where id = v_uid;

  return v_clean;
end;
$$;

create or replace function public.search_users(p_query text)
returns table (
  id uuid,
  username text,
  display_name text,
  relationship_status text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := lower(regexp_replace(trim(coalesce(p_query, '')), '^@', ''));
  v_recent_searches integer;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  if char_length(v_clean) < 2 then
    return;
  end if;

  -- Rate limit: max 30 username searches per minute per user
  delete from public.user_search_logs
  where user_id = v_uid and searched_at < now() - interval '2 minutes';

  select count(*) into v_recent_searches
  from public.user_search_logs
  where user_id = v_uid and searched_at > now() - interval '1 minute';

  if v_recent_searches >= 30 then
    raise exception 'RATE_LIMIT_SEARCH';
  end if;

  insert into public.user_search_logs (user_id) values (v_uid);

  return query
  select
    p.id,
    p.username,
    coalesce(nullif(trim(p.full_name), ''), p.username) as display_name,
    case
      when public.are_friends(v_uid, p.id) then 'friends'
      when exists (
        select 1 from public.friend_requests fr
        where fr.sender_id = v_uid and fr.receiver_id = p.id and fr.status = 'pending'
      ) then 'requested'
      when exists (
        select 1 from public.friend_requests fr
        where fr.sender_id = p.id and fr.receiver_id = v_uid and fr.status = 'pending'
      ) then 'incoming'
      else 'none'
    end as relationship_status
  from public.profiles p
  where p.id <> v_uid
    and p.username <> ''
    and lower(p.username) like v_clean || '%'
    and not public.is_blocked_between(v_uid, p.id)
  order by lower(p.username) asc
  limit 10;
end;
$$;

create or replace function public.send_friend_request(p_target_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_req_id uuid;
  v_hourly_count integer;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if p_target_user_id is null or p_target_user_id = v_uid then
    raise exception 'INVALID_TARGET';
  end if;
  if not exists (select 1 from public.profiles where id = p_target_user_id and username <> '') then
    raise exception 'USER_NOT_FOUND';
  end if;
  if public.is_blocked_between(v_uid, p_target_user_id) then
    raise exception 'USER_BLOCKED';
  end if;
  if public.are_friends(v_uid, p_target_user_id) then
    raise exception 'ALREADY_FRIENDS';
  end if;

  -- Rate limit: max 20 friend requests per hour
  select count(*) into v_hourly_count
  from public.friend_requests
  where sender_id = v_uid and created_at > now() - interval '1 hour';

  if v_hourly_count >= 20 then
    raise exception 'RATE_LIMIT_FRIEND_REQUESTS';
  end if;

  -- If an incoming pending request already exists from target, auto-accept? Keep explicit: throw friendly state
  if exists (
    select 1 from public.friend_requests
    where status = 'pending'
      and least(sender_id, receiver_id) = least(v_uid, p_target_user_id)
      and greatest(sender_id, receiver_id) = greatest(v_uid, p_target_user_id)
  ) then
    raise exception 'REQUEST_ALREADY_PENDING';
  end if;

  insert into public.friend_requests (sender_id, receiver_id, status)
  values (v_uid, p_target_user_id, 'pending')
  returning id into v_req_id;

  return v_req_id;
end;
$$;

create or replace function public.cancel_friend_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  update public.friend_requests
  set status = 'cancelled'
  where id = p_request_id
    and sender_id = v_uid
    and status = 'pending';

  if not found then
    raise exception 'REQUEST_NOT_FOUND';
  end if;
end;
$$;

create or replace function public.respond_to_friend_request(p_request_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_req record;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if p_action not in ('accept', 'decline') then
    raise exception 'INVALID_ACTION';
  end if;

  select * into v_req
  from public.friend_requests
  where id = p_request_id
    and receiver_id = v_uid
    and status = 'pending'
  for update;

  if not found then
    raise exception 'REQUEST_NOT_FOUND';
  end if;

  if p_action = 'decline' then
    update public.friend_requests
    set status = 'declined'
    where id = p_request_id;
    return;
  end if;

  if public.is_blocked_between(v_req.sender_id, v_req.receiver_id) then
    raise exception 'USER_BLOCKED';
  end if;

  update public.friend_requests
  set status = 'accepted'
  where id = p_request_id;

  insert into public.friendships (user_a, user_b)
  values (least(v_req.sender_id, v_req.receiver_id), greatest(v_req.sender_id, v_req.receiver_id))
  on conflict do nothing;
end;
$$;

create or replace function public.remove_friend(p_friend_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  delete from public.friendships
  where user_a = least(v_uid, p_friend_id)
    and user_b = greatest(v_uid, p_friend_id);
end;
$$;

create or replace function public.get_friends_list()
returns table (
  id uuid,
  username text,
  display_name text,
  direct_conversation_id uuid
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.username,
    coalesce(nullif(trim(p.full_name), ''), p.username) as display_name,
    c.id as direct_conversation_id
  from public.friendships f
  join public.profiles p
    on p.id = case when f.user_a = auth.uid() then f.user_b else f.user_a end
  left join public.conversations c
    on c.type = 'direct'
   and c.direct_pair_key = least(auth.uid(), p.id)::text || ':' || greatest(auth.uid(), p.id)::text
  where (f.user_a = auth.uid() or f.user_b = auth.uid())
    and not public.is_blocked_between(auth.uid(), p.id)
  order by lower(coalesce(nullif(trim(p.full_name), ''), p.username)) asc;
$$;

create or replace function public.get_or_create_direct_conversation(p_friend_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_pair_key text;
  v_conv_id uuid;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if p_friend_id is null or p_friend_id = v_uid then
    raise exception 'INVALID_TARGET';
  end if;
  if public.is_blocked_between(v_uid, p_friend_id) then
    raise exception 'USER_BLOCKED';
  end if;
  if not public.are_friends(v_uid, p_friend_id) then
    raise exception 'NOT_FRIENDS';
  end if;

  v_pair_key := least(v_uid, p_friend_id)::text || ':' || greatest(v_uid, p_friend_id)::text;

  select id into v_conv_id
  from public.conversations
  where type = 'direct' and direct_pair_key = v_pair_key;

  if v_conv_id is null then
    insert into public.conversations (type, name, direct_pair_key, created_by)
    values ('direct', null, v_pair_key, v_uid)
    on conflict (direct_pair_key) where type = 'direct' do update
      set direct_pair_key = excluded.direct_pair_key
    returning id into v_conv_id;
  end if;

  insert into public.conversation_members (conversation_id, user_id, role, status)
  values (v_conv_id, v_uid, 'member', 'active')
  on conflict (conversation_id, user_id) do update set status = 'active';

  insert into public.conversation_members (conversation_id, user_id, role, status)
  values (v_conv_id, p_friend_id, 'member', 'active')
  on conflict (conversation_id, user_id) do update set status = 'active';

  return v_conv_id;
end;
$$;

create or replace function public.create_group(p_name text, p_usernames text[] default '{}')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean_name text := trim(coalesce(p_name, ''));
  v_conv_id uuid;
  v_uname text;
  v_target_id uuid;
  v_count integer := 1;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if char_length(v_clean_name) < 2 or char_length(v_clean_name) > 40 then
    raise exception 'INVALID_GROUP_NAME';
  end if;

  insert into public.conversations (type, name, direct_pair_key, created_by)
  values ('group', v_clean_name, null, v_uid)
  returning id into v_conv_id;

  insert into public.conversation_members (conversation_id, user_id, role, status, invited_by)
  values (v_conv_id, v_uid, 'admin', 'active', v_uid);

  if p_usernames is not null then
    foreach v_uname in array p_usernames
    loop
      v_uname := lower(regexp_replace(trim(coalesce(v_uname, '')), '^@', ''));
      if v_uname = '' then
        continue;
      end if;

      select p.id into v_target_id
      from public.profiles p
      where lower(p.username) = v_uname;

      if v_target_id is null or v_target_id = v_uid then
        continue;
      end if;

      if public.is_blocked_between(v_uid, v_target_id) then
        continue;
      end if;

      if v_count >= 50 then
        raise exception 'GROUP_MAX_MEMBERS';
      end if;

      insert into public.conversation_members (conversation_id, user_id, role, status, invited_by)
      values (v_conv_id, v_target_id, 'member', 'invited', v_uid)
      on conflict (conversation_id, user_id) do nothing;

      if found then
        v_count := v_count + 1;
      end if;
    end loop;
  end if;

  return v_conv_id;
end;
$$;

create or replace function public.invite_to_group(p_conversation_id uuid, p_username text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean_uname text := lower(regexp_replace(trim(coalesce(p_username, '')), '^@', ''));
  v_conv_type text;
  v_target_id uuid;
  v_member_count integer;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select type into v_conv_type from public.conversations where id = p_conversation_id;
  if v_conv_type <> 'group' then
    raise exception 'NOT_A_GROUP';
  end if;

  if not public.is_conversation_member(p_conversation_id, v_uid) then
    raise exception 'NOT_CONVERSATION_MEMBER';
  end if;

  select p.id into v_target_id
  from public.profiles p
  where lower(p.username) = v_clean_uname and p.username <> '';

  if v_target_id is null then
    raise exception 'USER_NOT_FOUND';
  end if;

  if public.is_blocked_between(v_uid, v_target_id) then
    raise exception 'USER_BLOCKED';
  end if;

  select count(*) into v_member_count
  from public.conversation_members
  where conversation_id = p_conversation_id and status in ('active', 'invited');

  if v_member_count >= 50 then
    raise exception 'GROUP_MAX_MEMBERS';
  end if;

  if exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id
      and user_id = v_target_id
      and status in ('active', 'invited')
  ) then
    raise exception 'ALREADY_IN_GROUP';
  end if;

  insert into public.conversation_members (conversation_id, user_id, role, status, invited_by)
  values (p_conversation_id, v_target_id, 'member', 'invited', v_uid)
  on conflict (conversation_id, user_id) do update
    set status = 'invited',
        role = 'member',
        invited_by = v_uid;
end;
$$;

create or replace function public.respond_to_group_invite(p_conversation_id uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if p_action not in ('accept', 'decline') then
    raise exception 'INVALID_ACTION';
  end if;

  if not exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id
      and user_id = v_uid
      and status = 'invited'
  ) then
    raise exception 'INVITE_NOT_FOUND';
  end if;

  if p_action = 'accept' then
    update public.conversation_members
    set status = 'active',
        joined_at = now(),
        last_read_at = now()
    where conversation_id = p_conversation_id
      and user_id = v_uid;
  else
    update public.conversation_members
    set status = 'left'
    where conversation_id = p_conversation_id
      and user_id = v_uid;
  end if;
end;
$$;

create or replace function public.leave_group(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_conv_type text;
  v_role text;
  v_next_admin uuid;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select type into v_conv_type from public.conversations where id = p_conversation_id;
  if v_conv_type <> 'group' then
    raise exception 'NOT_A_GROUP';
  end if;

  select role into v_role
  from public.conversation_members
  where conversation_id = p_conversation_id
    and user_id = v_uid
    and status = 'active';

  if v_role is null then
    raise exception 'NOT_CONVERSATION_MEMBER';
  end if;

  update public.conversation_members
  set status = 'left'
  where conversation_id = p_conversation_id
    and user_id = v_uid;

  -- Promote longest-standing active member if the last admin left
  if v_role = 'admin' and not exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id
      and status = 'active'
      and role = 'admin'
  ) then
    select user_id into v_next_admin
    from public.conversation_members
    where conversation_id = p_conversation_id
      and status = 'active'
    order by joined_at asc
    limit 1;

    if v_next_admin is not null then
      update public.conversation_members
      set role = 'admin'
      where conversation_id = p_conversation_id
        and user_id = v_next_admin;
    end if;
  end if;
end;
$$;

create or replace function public.remove_group_member(p_conversation_id uuid, p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if not public.is_conversation_admin(p_conversation_id, v_uid) then
    raise exception 'ADMIN_ONLY';
  end if;
  if p_member_id = v_uid then
    raise exception 'USE_LEAVE_GROUP';
  end if;

  update public.conversation_members
  set status = 'removed'
  where conversation_id = p_conversation_id
    and user_id = p_member_id
    and status in ('active', 'invited');
end;
$$;

create or replace function public.rename_group(p_conversation_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := trim(coalesce(p_name, ''));
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if not public.is_conversation_admin(p_conversation_id, v_uid) then
    raise exception 'ADMIN_ONLY';
  end if;
  if char_length(v_clean) < 2 or char_length(v_clean) > 40 then
    raise exception 'INVALID_GROUP_NAME';
  end if;

  update public.conversations
  set name = v_clean
  where id = p_conversation_id and type = 'group';
end;
$$;

create or replace function public.toggle_mute_conversation(p_conversation_id uuid, p_muted boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  update public.conversation_members
  set muted = coalesce(p_muted, false)
  where conversation_id = p_conversation_id
    and user_id = v_uid
    and status = 'active';
end;
$$;

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  update public.conversation_members
  set last_read_at = now()
  where conversation_id = p_conversation_id
    and user_id = v_uid
    and status = 'active';
end;
$$;

create or replace function public.get_my_conversations()
returns table (
  id uuid,
  type text,
  name text,
  created_by uuid,
  created_at timestamptz,
  last_message_at timestamptz,
  last_message_preview text,
  my_role text,
  my_last_read_at timestamptz,
  muted boolean,
  unread_count bigint,
  member_count bigint,
  other_user_id uuid,
  other_username text,
  other_display_name text,
  other_last_read_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.type,
    c.name,
    c.created_by,
    c.created_at,
    c.last_message_at,
    c.last_message_preview,
    me.role as my_role,
    me.last_read_at as my_last_read_at,
    me.muted,
    (
      select count(*)
      from public.messages m
      where m.conversation_id = c.id
        and m.created_at > me.last_read_at
        and m.sender_id is distinct from auth.uid()
        and m.deleted_at is null
        and not public.is_blocked_between(auth.uid(), m.sender_id)
    ) as unread_count,
    (
      select count(*)
      from public.conversation_members cm
      where cm.conversation_id = c.id
        and cm.status = 'active'
    ) as member_count,
    other_p.id as other_user_id,
    other_p.username as other_username,
    coalesce(nullif(trim(other_p.full_name), ''), other_p.username) as other_display_name,
    other_cm.last_read_at as other_last_read_at
  from public.conversation_members me
  join public.conversations c on c.id = me.conversation_id
  left join public.conversation_members other_cm
    on c.type = 'direct'
   and other_cm.conversation_id = c.id
   and other_cm.user_id <> auth.uid()
  left join public.profiles other_p
    on other_p.id = other_cm.user_id
  where me.user_id = auth.uid()
    and me.status = 'active'
    and (c.type = 'group' or not public.is_blocked_between(auth.uid(), other_cm.user_id))
  order by coalesce(c.last_message_at, c.created_at) desc;
$$;

create or replace function public.get_my_invites()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'friend_requests',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', fr.id,
            'sender_id', fr.sender_id,
            'sender_username', p.username,
            'sender_display_name', coalesce(nullif(trim(p.full_name), ''), p.username),
            'created_at', fr.created_at
          )
          order by fr.created_at desc
        )
        from public.friend_requests fr
        join public.profiles p on p.id = fr.sender_id
        where fr.receiver_id = auth.uid()
          and fr.status = 'pending'
          and not public.is_blocked_between(auth.uid(), fr.sender_id)
      ),
      '[]'::jsonb
    ),
    'group_invites',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'conversation_id', c.id,
            'group_name', c.name,
            'invited_by', cm.invited_by,
            'inviter_username', coalesce(inv.username, ''),
            'inviter_display_name', coalesce(nullif(trim(inv.full_name), ''), inv.username, 'Someone'),
            'joined_at', cm.joined_at
          )
          order by cm.joined_at desc
        )
        from public.conversation_members cm
        join public.conversations c on c.id = cm.conversation_id
        left join public.profiles inv on inv.id = cm.invited_by
        where cm.user_id = auth.uid()
          and cm.status = 'invited'
          and c.type = 'group'
          and (cm.invited_by is null or not public.is_blocked_between(auth.uid(), cm.invited_by))
      ),
      '[]'::jsonb
    )
  );
$$;

create or replace function public.get_conversation_members_safe(p_conversation_id uuid)
returns table (
  user_id uuid,
  username text,
  display_name text,
  role text,
  status text,
  joined_at timestamptz,
  last_read_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_conversation_member(p_conversation_id, auth.uid()) then
    raise exception 'NOT_CONVERSATION_MEMBER';
  end if;

  return query
  select
    cm.user_id,
    p.username,
    coalesce(nullif(trim(p.full_name), ''), p.username) as display_name,
    cm.role,
    cm.status,
    cm.joined_at,
    cm.last_read_at
  from public.conversation_members cm
  join public.profiles p on p.id = cm.user_id
  where cm.conversation_id = p_conversation_id
    and cm.status in ('active', 'invited')
  order by (cm.role = 'admin') desc, cm.joined_at asc;
end;
$$;

create or replace function public.block_user(p_target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if p_target_user_id is null or p_target_user_id = v_uid then
    raise exception 'INVALID_TARGET';
  end if;

  insert into public.blocked_users (blocker_id, blocked_id)
  values (v_uid, p_target_user_id)
  on conflict do nothing;

  delete from public.friendships
  where user_a = least(v_uid, p_target_user_id)
    and user_b = greatest(v_uid, p_target_user_id);

  update public.friend_requests
  set status = 'cancelled'
  where status = 'pending'
    and least(sender_id, receiver_id) = least(v_uid, p_target_user_id)
    and greatest(sender_id, receiver_id) = greatest(v_uid, p_target_user_id);
end;
$$;

create or replace function public.unblock_user(p_target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.blocked_users
  where blocker_id = auth.uid()
    and blocked_id = p_target_user_id;
end;
$$;

create or replace function public.get_blocked_users()
returns table (
  user_id uuid,
  username text,
  display_name text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id as user_id,
    p.username,
    coalesce(nullif(trim(p.full_name), ''), p.username) as display_name,
    b.created_at
  from public.blocked_users b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$$;

create or replace function public.report_content(
  p_reported_user_id uuid,
  p_message_id uuid,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := trim(coalesce(p_reason, ''));
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if char_length(v_clean) < 3 or char_length(v_clean) > 500 then
    raise exception 'INVALID_REPORT_REASON';
  end if;

  insert into public.chat_reports (reporter_id, reported_user_id, message_id, reason)
  values (v_uid, p_reported_user_id, p_message_id, v_clean)
  returning id into v_id;

  return v_id;
end;
$$;

-- ============================================================================
-- 7. SUPABASE REALTIME PUBLICATION
-- ============================================================================

do $$
begin
  begin
    alter publication supabase_realtime add table public.messages;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.conversation_members;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.friend_requests;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.friendships;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.conversations;
  exception when duplicate_object then null;
  end;
end $$;

-- ============================================================================
-- 8. ROLE GRANTS (Required for PostgREST / authenticated & anon access)
-- ============================================================================

grant usage on schema public to anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.blocked_users to authenticated;
grant select on public.friend_requests to authenticated;
grant select on public.friendships to authenticated;
grant select on public.conversations to authenticated;
grant select on public.conversation_members to authenticated;
grant select, insert, update on public.messages to authenticated;
grant select, insert on public.chat_reports to authenticated;

grant execute on function public.check_username_available(text) to anon, authenticated;
grant execute on function public.set_my_username(text) to authenticated;
grant execute on function public.search_users(text) to authenticated;
grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.cancel_friend_request(uuid) to authenticated;
grant execute on function public.respond_to_friend_request(uuid, text) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.get_friends_list() to authenticated;
grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;
grant execute on function public.create_group(text, text[]) to authenticated;
grant execute on function public.invite_to_group(uuid, text) to authenticated;
grant execute on function public.respond_to_group_invite(uuid, text) to authenticated;
grant execute on function public.leave_group(uuid) to authenticated;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;
grant execute on function public.rename_group(uuid, text) to authenticated;
grant execute on function public.toggle_mute_conversation(uuid, boolean) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.get_my_conversations() to authenticated;
grant execute on function public.get_my_invites() to authenticated;
grant execute on function public.get_conversation_members_safe(uuid) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.get_blocked_users() to authenticated;
grant execute on function public.report_content(uuid, uuid, text) to authenticated;
grant execute on function public.is_conversation_member(uuid, uuid) to authenticated;
grant execute on function public.is_conversation_admin(uuid, uuid) to authenticated;
grant execute on function public.has_conversation_invite(uuid, uuid) to authenticated;
grant execute on function public.are_friends(uuid, uuid) to authenticated;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;
