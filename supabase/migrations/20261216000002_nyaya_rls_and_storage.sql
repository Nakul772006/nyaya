-- Phase 2: NYAYA Row Level Security & Private Document Storage
-- Enables RLS on all 8 tables, defines role-scoped policies, and configures
-- the private `case-documents` storage bucket.

grant execute on function public.is_admin() to anon, authenticated;

-- Enable RLS on all 8 tables
alter table public.profiles enable row level security;
alter table public.advocate_profiles enable row level security;
alter table public.cases enable row level security;
alter table public.documents enable row level security;
alter table public.document_analyses enable row level security;
alter table public.case_tasks enable row level security;
alter table public.time_slots enable row level security;
alter table public.appointments enable row level security;

-- ---------------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------------
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles
for select
to authenticated
using (auth.uid() = id);

drop policy if exists "profiles_select_admin" on public.profiles;
create policy "profiles_select_admin"
on public.profiles
for select
to authenticated
using (public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles
for insert
to authenticated
with check (auth.uid() = id and role = 'client');

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id and role <> 'admin');

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
on public.profiles
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- 2. advocate_profiles
-- ---------------------------------------------------------------------------
drop policy if exists "advocate_profiles_select_approved" on public.advocate_profiles;
create policy "advocate_profiles_select_approved"
on public.advocate_profiles
for select
to anon, authenticated
using (status = 'approved');

drop policy if exists "advocate_profiles_select_own" on public.advocate_profiles;
create policy "advocate_profiles_select_own"
on public.advocate_profiles
for select
to authenticated
using (auth.uid() = id);

drop policy if exists "advocate_profiles_select_admin" on public.advocate_profiles;
create policy "advocate_profiles_select_admin"
on public.advocate_profiles
for select
to authenticated
using (public.is_admin());

drop policy if exists "advocate_profiles_insert_own" on public.advocate_profiles;
create policy "advocate_profiles_insert_own"
on public.advocate_profiles
for insert
to authenticated
with check (
  auth.uid() = id
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
);

drop policy if exists "advocate_profiles_update_own_pending" on public.advocate_profiles;
create policy "advocate_profiles_update_own_pending"
on public.advocate_profiles
for update
to authenticated
using (auth.uid() = id and status = 'pending')
with check (
  auth.uid() = id
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
);

drop policy if exists "advocate_profiles_update_admin" on public.advocate_profiles;
create policy "advocate_profiles_update_admin"
on public.advocate_profiles
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- 3. cases
-- ---------------------------------------------------------------------------
drop policy if exists "cases_select_own" on public.cases;
create policy "cases_select_own"
on public.cases
for select
to authenticated
using (client_id = auth.uid());

drop policy if exists "cases_insert_own" on public.cases;
create policy "cases_insert_own"
on public.cases
for insert
to authenticated
with check (client_id = auth.uid());

drop policy if exists "cases_update_own" on public.cases;
create policy "cases_update_own"
on public.cases
for update
to authenticated
using (client_id = auth.uid())
with check (client_id = auth.uid());

drop policy if exists "cases_delete_own" on public.cases;
create policy "cases_delete_own"
on public.cases
for delete
to authenticated
using (client_id = auth.uid());

drop policy if exists "cases_select_shared_advocate" on public.cases;
create policy "cases_select_shared_advocate"
on public.cases
for select
to authenticated
using (is_shared = true and shared_advocate_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 4. documents
-- ---------------------------------------------------------------------------
drop policy if exists "documents_select_own_case" on public.documents;
create policy "documents_select_own_case"
on public.documents
for select
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = documents.case_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "documents_insert_own_case" on public.documents;
create policy "documents_insert_own_case"
on public.documents
for insert
to authenticated
with check (
  uploaded_by = auth.uid()
  and exists (
    select 1
    from public.cases c
    where c.id = documents.case_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "documents_update_own_case" on public.documents;
create policy "documents_update_own_case"
on public.documents
for update
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = documents.case_id
      and c.client_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.cases c
    where c.id = documents.case_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "documents_delete_own_case" on public.documents;
create policy "documents_delete_own_case"
on public.documents
for delete
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = documents.case_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "documents_select_shared_advocate" on public.documents;
create policy "documents_select_shared_advocate"
on public.documents
for select
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = documents.case_id
      and c.is_shared = true
      and c.shared_advocate_id = auth.uid()
  )
);

-- ---------------------------------------------------------------------------
-- 5. document_analyses
-- ---------------------------------------------------------------------------
drop policy if exists "document_analyses_select_own_case" on public.document_analyses;
create policy "document_analyses_select_own_case"
on public.document_analyses
for select
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = document_analyses.case_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "document_analyses_insert_own_case" on public.document_analyses;
create policy "document_analyses_insert_own_case"
on public.document_analyses
for insert
to authenticated
with check (
  exists (
    select 1
    from public.cases c
    join public.documents d on d.case_id = c.id
    where c.id = document_analyses.case_id
      and d.id = document_analyses.document_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "document_analyses_update_own_case" on public.document_analyses;
create policy "document_analyses_update_own_case"
on public.document_analyses
for update
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = document_analyses.case_id
      and c.client_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.cases c
    join public.documents d on d.case_id = c.id
    where c.id = document_analyses.case_id
      and d.id = document_analyses.document_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "document_analyses_delete_own_case" on public.document_analyses;
create policy "document_analyses_delete_own_case"
on public.document_analyses
for delete
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = document_analyses.case_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "document_analyses_select_shared_advocate" on public.document_analyses;
create policy "document_analyses_select_shared_advocate"
on public.document_analyses
for select
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = document_analyses.case_id
      and c.is_shared = true
      and c.shared_advocate_id = auth.uid()
  )
);

-- ---------------------------------------------------------------------------
-- 6. case_tasks
-- ---------------------------------------------------------------------------
drop policy if exists "case_tasks_select_own_case" on public.case_tasks;
create policy "case_tasks_select_own_case"
on public.case_tasks
for select
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = case_tasks.case_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "case_tasks_insert_own_case" on public.case_tasks;
create policy "case_tasks_insert_own_case"
on public.case_tasks
for insert
to authenticated
with check (
  created_by = auth.uid()
  and exists (
    select 1
    from public.cases c
    where c.id = case_tasks.case_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "case_tasks_update_own_case" on public.case_tasks;
create policy "case_tasks_update_own_case"
on public.case_tasks
for update
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = case_tasks.case_id
      and c.client_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.cases c
    where c.id = case_tasks.case_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "case_tasks_delete_own_case" on public.case_tasks;
create policy "case_tasks_delete_own_case"
on public.case_tasks
for delete
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = case_tasks.case_id
      and c.client_id = auth.uid()
  )
);

drop policy if exists "case_tasks_select_shared_advocate" on public.case_tasks;
create policy "case_tasks_select_shared_advocate"
on public.case_tasks
for select
to authenticated
using (
  exists (
    select 1
    from public.cases c
    where c.id = case_tasks.case_id
      and c.is_shared = true
      and c.shared_advocate_id = auth.uid()
  )
);

-- ---------------------------------------------------------------------------
-- 7. time_slots
-- ---------------------------------------------------------------------------
drop policy if exists "time_slots_manage_own_advocate" on public.time_slots;
create policy "time_slots_manage_own_advocate"
on public.time_slots
for all
to authenticated
using (advocate_id = auth.uid())
with check (advocate_id = auth.uid());

drop policy if exists "time_slots_select_available_or_booked" on public.time_slots;
create policy "time_slots_select_available_or_booked"
on public.time_slots
for select
to authenticated
using (
  is_booked = false
  or exists (
    select 1
    from public.appointments a
    where a.slot_id = time_slots.id
      and a.client_id = auth.uid()
  )
);

-- ---------------------------------------------------------------------------
-- 8. appointments
-- ---------------------------------------------------------------------------
drop policy if exists "appointments_select_client" on public.appointments;
create policy "appointments_select_client"
on public.appointments
for select
to authenticated
using (client_id = auth.uid());

drop policy if exists "appointments_insert_client" on public.appointments;
create policy "appointments_insert_client"
on public.appointments
for insert
to authenticated
with check (
  client_id = auth.uid()
  and status = 'pending'
  and (
    case_id is null
    or exists (
      select 1
      from public.cases c
      where c.id = appointments.case_id
        and c.client_id = auth.uid()
    )
  )
);

drop policy if exists "appointments_delete_client" on public.appointments;
create policy "appointments_delete_client"
on public.appointments
for delete
to authenticated
using (client_id = auth.uid());

drop policy if exists "appointments_select_advocate" on public.appointments;
create policy "appointments_select_advocate"
on public.appointments
for select
to authenticated
using (advocate_id = auth.uid());

drop policy if exists "appointments_update_advocate" on public.appointments;
create policy "appointments_update_advocate"
on public.appointments
for update
to authenticated
using (advocate_id = auth.uid())
with check (
  advocate_id = auth.uid()
  and status in ('pending', 'accepted', 'declined')
);

-- ---------------------------------------------------------------------------
-- 9. Private Storage Bucket: case-documents
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'case-documents',
  'case-documents',
  false,
  10485760,
  array['application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "case_documents_insert_own_folder" on storage.objects;
create policy "case_documents_insert_own_folder"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'case-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "case_documents_select_own_folder" on storage.objects;
create policy "case_documents_select_own_folder"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'case-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "case_documents_update_own_folder" on storage.objects;
create policy "case_documents_update_own_folder"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'case-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'case-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "case_documents_delete_own_folder" on storage.objects;
create policy "case_documents_delete_own_folder"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'case-documents'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "case_documents_select_shared_advocate" on storage.objects;
create policy "case_documents_select_shared_advocate"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'case-documents'
  and exists (
    select 1
    from public.documents d
    join public.cases c on c.id = d.case_id
    where d.storage_path = storage.objects.name
      and c.is_shared = true
      and c.shared_advocate_id = auth.uid()
  )
);
