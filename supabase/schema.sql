-- CareConnect Pune - Supabase Backend Schema & Row Level Security
-- Run this SQL once in your Supabase Dashboard -> SQL Editor (Project: xvifwirrodkkenfwwxwp)

create extension if not exists pgcrypto;

-- 1. User Profiles table (one row per signed-up / signed-in user)
create table if not exists public.user_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null,
  phone text,
  area text default 'Kondhwa',
  role text not null default 'patient',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Sign-In & Registration Submissions Log table
create table if not exists public.sign_in_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  email text not null,
  full_name text not null,
  phone text,
  area text,
  role text not null default 'patient',
  auth_action text not null check (auth_action in ('sign_in', 'sign_up')),
  signed_in_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table public.user_profiles enable row level security;
alter table public.sign_in_records enable row level security;

-- Policies for public.user_profiles
drop policy if exists "Users can view own profile" on public.user_profiles;
create policy "Users can view own profile"
  on public.user_profiles
  for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.user_profiles;
create policy "Users can insert own profile"
  on public.user_profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.user_profiles;
create policy "Users can update own profile"
  on public.user_profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Policies for public.sign_in_records
drop policy if exists "Users can view own sign-in records" on public.sign_in_records;
create policy "Users can view own sign-in records"
  on public.sign_in_records
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own sign-in records" on public.sign_in_records;
create policy "Users can insert own sign-in records"
  on public.sign_in_records
  for insert
  to authenticated
  with check (auth.uid() = user_id);

-- Automatic Server-Side Trigger on auth.users signup so profiles & sign_up logs are saved immediately
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
  v_phone text;
  v_area text;
  v_role text;
begin
  v_full_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1));
  v_phone := nullif(trim(new.raw_user_meta_data ->> 'phone'), '');
  v_area := coalesce(nullif(trim(new.raw_user_meta_data ->> 'area'), ''), 'Kondhwa');
  v_role := coalesce(nullif(trim(new.raw_user_meta_data ->> 'role'), ''), 'patient');

  insert into public.user_profiles (id, email, full_name, phone, area, role)
  values (new.id, new.email, v_full_name, v_phone, v_area, v_role)
  on conflict (id) do update
    set email = excluded.email,
        full_name = excluded.full_name,
        phone = coalesce(excluded.phone, public.user_profiles.phone),
        area = coalesce(excluded.area, public.user_profiles.area),
        role = excluded.role,
        updated_at = now();

  insert into public.sign_in_records (user_id, email, full_name, phone, area, role, auth_action)
  values (new.id, new.email, v_full_name, v_phone, v_area, v_role, 'sign_up');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();
