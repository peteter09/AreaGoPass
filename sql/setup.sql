create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  username text unique,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists email text,
  add column if not exists username text,
  add column if not exists role text not null default 'user',
  add column if not exists created_at timestamptz not null default now();

update public.profiles
set role = 'user'
where role is null;

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check check (role in ('user', 'admin'));

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'general',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text,
  venue text,
  event_date timestamptz,
  price numeric,
  image_url text,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.ticket_orders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete set null,
  full_name text not null,
  email text not null,
  quantity integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references auth.users(id) on delete set null,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  url text not null,
  type text not null default 'image' check (type in ('image', 'video')),
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  company text,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.ticket_orders
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists status text not null default 'Pending',
  add column if not exists rejection_reason text,
  add column if not exists rejected_at timestamptz,
  add column if not exists rejected_by uuid references auth.users(id) on delete set null;

alter table public.posts
  add column if not exists updated_at timestamptz;

alter table public.comments
  add column if not exists updated_at timestamptz;

alter table public.events
  add column if not exists updated_at timestamptz;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, email, username, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'role', 'user')
  )
  on conflict (id) do update
  set email = excluded.email,
      username = coalesce(public.profiles.username, excluded.username);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.notifications enable row level security;
alter table public.contact_messages enable row level security;
alter table public.ticket_orders enable row level security;
alter table public.events enable row level security;
alter table public.posts enable row level security;
alter table public.post_media enable row level security;
alter table public.comments enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles
for select using (auth.uid() = id or exists (
  select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
));

drop policy if exists "profiles insert self" on public.profiles;
create policy "profiles insert self" on public.profiles
for insert with check (auth.uid() = id);

drop policy if exists "profiles update self or admin" on public.profiles;
create policy "profiles update self or admin" on public.profiles
for update using (
  auth.uid() = id or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "notifications own" on public.notifications;
create policy "notifications own" on public.notifications
for select using (auth.uid() = user_id);

drop policy if exists "notifications admin insert" on public.notifications;
create policy "notifications admin insert" on public.notifications
for insert with check (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);

drop policy if exists "notifications own update" on public.notifications;
create policy "notifications own update" on public.notifications
for update using (auth.uid() = user_id);

drop policy if exists "contact own insert" on public.contact_messages;
create policy "contact own insert" on public.contact_messages
for insert with check (auth.uid() = user_id);

drop policy if exists "contact own read or admin" on public.contact_messages;
create policy "contact own read or admin" on public.contact_messages
for select using (
  auth.uid() = user_id or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "ticket own read" on public.ticket_orders;
create policy "ticket own read" on public.ticket_orders
for select using (
  auth.uid() = user_id or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "ticket own insert" on public.ticket_orders;
create policy "ticket own insert" on public.ticket_orders
for insert with check (auth.uid() = user_id);

drop policy if exists "ticket admin update" on public.ticket_orders;
create policy "ticket admin update" on public.ticket_orders
for update using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);

drop policy if exists "events public read" on public.events;
create policy "events public read" on public.events
for select using (true);

drop policy if exists "events admin write" on public.events;
create policy "events admin write" on public.events
for all using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
)
with check (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);

drop policy if exists "posts public read" on public.posts;
create policy "posts public read" on public.posts
for select using (true);

drop policy if exists "posts admin write" on public.posts;
create policy "posts admin write" on public.posts
for all using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
)
with check (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);

drop policy if exists "post media public read" on public.post_media;
create policy "post media public read" on public.post_media
for select using (true);

drop policy if exists "post media admin write" on public.post_media;
create policy "post media admin write" on public.post_media
for all using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
)
with check (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);

drop policy if exists "comments public read" on public.comments;
create policy "comments public read" on public.comments
for select using (true);

drop policy if exists "comments auth insert" on public.comments;
create policy "comments auth insert" on public.comments
for insert with check (auth.uid() = author_id);

drop policy if exists "comments own or admin update" on public.comments;
create policy "comments own or admin update" on public.comments
for update using (
  auth.uid() = author_id or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "comments own or admin delete" on public.comments;
create policy "comments own or admin delete" on public.comments
for delete using (
  auth.uid() = author_id or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  )
);
