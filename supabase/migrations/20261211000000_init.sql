-- Nomoy CRM — initial schema
-- One shared team workspace. Admin invites members. All team members share contacts.

-- ───────────────────────── Profiles & team ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  role text not null default 'pending' check (role in ('admin','member','pending','disabled')),
  -- digital card fields
  slug text unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,30}$'),
  title text,
  company text default 'Nomoy',
  phone text,
  whatsapp text,
  website text,
  linkedin text,
  location text,
  bio text,
  avatar_path text,
  card_accent text default '#0A84FF',
  card_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.invites (
  email text primary key check (email = lower(email)),
  role text not null default 'member' check (role in ('admin','member')),
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin','member'));
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- New auth user → profile. First user ever becomes admin; others need an invite.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role text := 'pending';
  v_inv invites%rowtype;
begin
  if not exists (select 1 from profiles) then
    v_role := 'admin';
  else
    select * into v_inv from invites where email = lower(new.email);
    if found then
      v_role := v_inv.role;
      update invites set accepted_at = now() where email = v_inv.email;
    end if;
  end if;
  insert into profiles (id, email, full_name, role)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), v_role);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- An invite created for someone who already signed up (pending) activates them.
create or replace function public.apply_invite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update profiles set role = new.role where email = new.email and role = 'pending';
  if found then
    new.accepted_at := now();
  end if;
  return new;
end $$;
create trigger on_invite_created before insert on public.invites
  for each row execute function public.apply_invite();

-- Members cannot change their own role.
create or replace function public.guard_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.email is distinct from old.email) and not public.is_admin() and auth.role() <> 'service_role' then
    raise exception 'Only an admin can change roles';
  end if;
  return new;
end $$;
create trigger guard_profile_role before update on public.profiles
  for each row execute function public.guard_role();

-- ───────────────────────── CRM core ─────────────────────────
create table public.events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  venue text,
  city text,
  starts_on date,
  ends_on date,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null default auth.uid(),
  first_name text,
  last_name text,
  title text,
  company text,
  emails text[] not null default '{}',
  phones text[] not null default '{}',
  website text,
  linkedin text,
  address text,
  city text,
  country text,
  lat double precision,
  lng double precision,
  about text,                 -- who they are / what they do
  tags text[] not null default '{}',
  source text not null default 'manual' check (source in ('manual','scan','email','card_exchange','import')),
  event_id uuid references public.events(id) on delete set null,
  met_at timestamptz,
  met_lat double precision,
  met_lng double precision,
  card_front_path text,
  card_back_path text,
  next_step text,
  next_step_due date,
  last_contacted_at timestamptz,
  needs_review boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index contacts_emails_idx on public.contacts using gin (emails);
create index contacts_event_idx on public.contacts (event_id);
create index contacts_last_idx on public.contacts (last_contacted_at);

create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.contacts(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete set null default auth.uid(),
  type text not null default 'note' check (type in ('note','met','call','email','meeting','whatsapp')),
  occurred_at timestamptz not null default now(),
  summary text not null,
  body text,
  email_message_id uuid,
  created_at timestamptz not null default now()
);
create index interactions_contact_idx on public.interactions (contact_id, occurred_at desc);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references public.contacts(id) on delete cascade,
  title text not null,
  kind text not null default 'follow_up' check (kind in ('follow_up','to_send')),
  due_on date,
  done_at timestamptz,
  assignee_id uuid references public.profiles(id) on delete set null default auth.uid(),
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index tasks_open_idx on public.tasks (due_on) where done_at is null;

-- last_contacted_at follows the newest non-note interaction (notes count too: any touch)
create or replace function public.touch_contact() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update contacts
     set last_contacted_at = greatest(coalesce(last_contacted_at, new.occurred_at), new.occurred_at),
         updated_at = now()
   where id = new.contact_id and new.type <> 'note';
  return new;
end $$;
create trigger interactions_touch after insert on public.interactions
  for each row execute function public.touch_contact();

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger contacts_updated before update on public.contacts
  for each row execute function public.set_updated_at();

-- ───────────────────────── Email (Gmail) ─────────────────────────
create table public.email_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null default 'gmail',
  email text not null,
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (user_id, email)
);
-- Secrets live in a table with RLS on and NO policies → only the service role can read it.
create table public.email_tokens (
  account_id uuid primary key references public.email_accounts(id) on delete cascade,
  refresh_token text not null,
  access_token text,
  expires_at timestamptz
);

create table public.email_messages (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.email_accounts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete cascade,
  provider_id text not null,
  thread_id text,
  direction text not null check (direction in ('in','out')),
  from_addr text,
  to_addrs text[],
  subject text,
  snippet text,
  sent_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (account_id, provider_id)
);

-- ───────────────────────── Digital card ─────────────────────────
create table public.card_views (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  source text not null default 'link' check (source in ('link','qr','nfc')),
  action text not null default 'view' check (action in ('view','save','exchange')),
  created_at timestamptz not null default now()
);

create table public.card_exchanges (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  email text,
  phone text,
  company text,
  title text,
  message text,
  contact_id uuid references public.contacts(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Row-level security ─────────────────────────
alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.events enable row level security;
alter table public.contacts enable row level security;
alter table public.interactions enable row level security;
alter table public.tasks enable row level security;
alter table public.email_accounts enable row level security;
alter table public.email_tokens enable row level security;
alter table public.email_messages enable row level security;
alter table public.card_views enable row level security;
alter table public.card_exchanges enable row level security;

create policy "profiles: self or team read" on public.profiles for select
  using (id = auth.uid() or public.is_member());
create policy "profiles: self update" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: admin update" on public.profiles for update
  using (public.is_admin()) with check (public.is_admin());

create policy "invites: admin all" on public.invites for all
  using (public.is_admin()) with check (public.is_admin());

create policy "events: team" on public.events for all using (public.is_member()) with check (public.is_member());
create policy "contacts: team" on public.contacts for all using (public.is_member()) with check (public.is_member());
create policy "interactions: team" on public.interactions for all using (public.is_member()) with check (public.is_member());
create policy "tasks: team" on public.tasks for all using (public.is_member()) with check (public.is_member());

create policy "email_accounts: own read" on public.email_accounts for select using (user_id = auth.uid());
create policy "email_accounts: own delete" on public.email_accounts for delete using (user_id = auth.uid());
create policy "email_messages: own read" on public.email_messages for select using (user_id = auth.uid());

create policy "card_views: own read" on public.card_views for select using (profile_id = auth.uid() or public.is_admin());
create policy "card_exchanges: team read" on public.card_exchanges for select using (public.is_member());

-- ───────────────────────── Storage ─────────────────────────
insert into storage.buckets (id, name, public) values ('cards', 'cards', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) on conflict do nothing;

create policy "cards: team read" on storage.objects for select
  using (bucket_id = 'cards' and public.is_member());
create policy "cards: team write" on storage.objects for insert
  with check (bucket_id = 'cards' and public.is_member());
create policy "cards: team delete" on storage.objects for delete
  using (bucket_id = 'cards' and public.is_member());

create policy "avatars: public read" on storage.objects for select using (bucket_id = 'avatars');
create policy "avatars: own write" on storage.objects for insert
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: own update" on storage.objects for update
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: own delete" on storage.objects for delete
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
