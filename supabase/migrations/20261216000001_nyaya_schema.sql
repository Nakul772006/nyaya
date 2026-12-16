-- Phase 2: NYAYA Core PostgreSQL Schema
-- Defines the 8 core tables, constraints, indexes, auth onboarding trigger,
-- and anti-escalation / anti-self-approval triggers.

create extension if not exists pgcrypto;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  district text,
  preferred_language text,
  role text not null default 'client' check (role in ('client', 'advocate', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. advocate_profiles
create table if not exists public.advocate_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  bar_enrolment_no text not null,
  district text not null,
  practice_areas text[] not null default '{}',
  languages text[] not null default '{}',
  availability_note text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 3. cases
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  court_or_district text not null,
  cnr_number text,
  next_hearing_note text,
  status text not null default 'Active' check (status in ('Active', 'In review', 'Closed')),
  is_shared boolean not null default false,
  shared_advocate_id uuid references public.profiles(id) on delete set null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. documents
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  file_name text not null,
  storage_path text not null unique,
  mime_type text not null default 'application/pdf',
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  created_at timestamptz not null default now()
);

-- 5. document_analyses
create table if not exists public.document_analyses (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  case_id uuid not null references public.cases(id) on delete cascade,
  status text not null default 'ready' check (status in ('ready', 'needs_ocr', 'failed')),
  plain_overview text,
  parties_and_dates jsonb not null default '[]'::jsonb,
  key_takeaways jsonb not null default '[]'::jsonb,
  not_found_items jsonb not null default '[]'::jsonb,
  suggested_tasks jsonb not null default '[]'::jsonb,
  model_disclaimer text not null default 'Informational summary generated from uploaded text only; not legal advice.',
  created_at timestamptz not null default now()
);

-- 6. case_tasks
create table if not exists public.case_tasks (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  due_date date,
  is_completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- 7. time_slots
create table if not exists public.time_slots (
  id uuid primary key default gen_random_uuid(),
  advocate_id uuid not null references public.profiles(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_booked boolean not null default false,
  created_at timestamptz not null default now(),
  constraint time_slots_valid_range check (ends_at > starts_at)
);

-- 8. appointments
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  advocate_id uuid not null references public.profiles(id) on delete cascade,
  slot_id uuid not null references public.time_slots(id) on delete cascade,
  case_id uuid references public.cases(id) on delete set null,
  notes text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_advocate_profiles_status_district on public.advocate_profiles (status, district);
create index if not exists idx_cases_client_created on public.cases (client_id, created_at desc);
create index if not exists idx_cases_shared_advocate on public.cases (shared_advocate_id) where is_shared = true;
create index if not exists idx_documents_case_created on public.documents (case_id, created_at desc);
create index if not exists idx_documents_uploaded_by on public.documents (uploaded_by);
create index if not exists idx_document_analyses_document on public.document_analyses (document_id);
create index if not exists idx_document_analyses_case on public.document_analyses (case_id);
create index if not exists idx_case_tasks_case_created on public.case_tasks (case_id, created_at);
create index if not exists idx_time_slots_advocate_starts on public.time_slots (advocate_id, starts_at);
create index if not exists idx_time_slots_open_starts on public.time_slots (starts_at) where is_booked = false;
create index if not exists idx_appointments_client_created on public.appointments (client_id, created_at desc);
create index if not exists idx_appointments_advocate_status on public.appointments (advocate_id, status, created_at desc);
create index if not exists idx_appointments_slot on public.appointments (slot_id);
create unique index if not exists idx_appointments_active_slot on public.appointments (slot_id) where status in ('pending', 'accepted');

-- Helpers for triggers and RLS
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.is_privileged_db_role()
returns boolean
language sql
stable
as $$
  select current_user in ('postgres', 'supabase_admin', 'service_role')
    or coalesce(auth.role(), '') = 'service_role';
$$;

-- Keep profiles.updated_at current
create or replace function public.set_profiles_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row
execute function public.set_profiles_updated_at();

-- Guard against non-admin self-escalation of profiles.role
create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
as $$
begin
  if public.is_privileged_db_role() or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.role is distinct from 'client' then
      raise exception 'Only admins can assign non-client roles'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' and new.role is distinct from old.role then
    raise exception 'Only admins can change profile roles'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role_change on public.profiles;
create trigger trg_guard_profile_role_change
before insert or update on public.profiles
for each row
execute function public.guard_profile_role_change();

-- Guard against non-admin self-approval of advocate_profiles.status
create or replace function public.guard_advocate_profile_status()
returns trigger
language plpgsql
as $$
begin
  if public.is_privileged_db_role() or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status is distinct from 'pending'
      or new.reviewed_by is not null
      or new.reviewed_at is not null then
      raise exception 'Advocate applications must start in pending status without review metadata'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.status is distinct from old.status
      or new.reviewed_by is distinct from old.reviewed_by
      or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'Only admins can review or update advocate verification status'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_advocate_profile_status on public.advocate_profiles;
create trigger trg_guard_advocate_profile_status
before insert or update on public.advocate_profiles
for each row
execute function public.guard_advocate_profile_status();

-- Parse jsonb text array or comma-separated metadata text into text[]
create or replace function public.parse_metadata_text_array(meta jsonb, key_name text)
returns text[]
language plpgsql
immutable
as $$
declare
  val jsonb;
  raw_text text;
begin
  if meta is null or not (meta ? key_name) then
    return '{}'::text[];
  end if;

  val := meta -> key_name;
  if jsonb_typeof(val) = 'array' then
    return coalesce(
      array(
        select nullif(trim(elem), '')
        from jsonb_array_elements_text(val) as elem
        where nullif(trim(elem), '') is not null
      ),
      '{}'::text[]
    );
  end if;

  raw_text := nullif(trim(meta ->> key_name), '');
  if raw_text is null then
    return '{}'::text[];
  end if;

  return coalesce(
    array(
      select nullif(trim(part), '')
      from unnest(string_to_array(raw_text, ',')) as part
      where nullif(trim(part), '') is not null
    ),
    '{}'::text[]
  );
end;
$$;

-- Automatically create public.profiles (and pending advocate_profiles when applicable) on auth.users insert
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_full_name text;
  v_phone text;
  v_district text;
  v_language text;
  v_bar_enrolment text;
begin
  v_full_name := nullif(trim(coalesce(v_meta ->> 'full_name', v_meta ->> 'name', '')), '');
  v_phone := nullif(trim(coalesce(v_meta ->> 'phone', '')), '');
  v_district := nullif(trim(coalesce(v_meta ->> 'district', '')), '');
  v_language := nullif(trim(coalesce(v_meta ->> 'preferred_language', v_meta ->> 'language', '')), '');
  v_bar_enrolment := nullif(trim(coalesce(v_meta ->> 'bar_enrolment_no', '')), '');

  insert into public.profiles (
    id,
    full_name,
    phone,
    district,
    preferred_language,
    role
  )
  values (
    new.id,
    v_full_name,
    v_phone,
    v_district,
    v_language,
    'client'
  )
  on conflict (id) do nothing;

  if v_bar_enrolment is not null then
    insert into public.advocate_profiles (
      id,
      bar_enrolment_no,
      district,
      practice_areas,
      languages,
      availability_note,
      status
    )
    values (
      new.id,
      v_bar_enrolment,
      coalesce(v_district, 'Unspecified'),
      public.parse_metadata_text_array(v_meta, 'practice_areas'),
      public.parse_metadata_text_array(v_meta, 'languages'),
      nullif(trim(coalesce(v_meta ->> 'availability_note', '')), ''),
      'pending'
    )
    on conflict (id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();
