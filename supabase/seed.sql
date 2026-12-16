-- =============================================================================
-- NYAYA Phase 2 Demo Seed Script (`is_demo = true`)
-- =============================================================================
-- HOW TO RUN IN THE SUPABASE SQL EDITOR:
--   1. Apply migrations first:
--        - supabase/migrations/20261216000001_nyaya_schema.sql
--        - supabase/migrations/20261216000002_nyaya_rls_and_storage.sql
--   2. Create three demo users in Supabase Dashboard -> Authentication -> Users
--      (the `on_auth_user_created` trigger will automatically create their
--      `public.profiles` rows):
--        - Demo Client:            client.demo@nyaya.local
--        - Approved Demo Advocate: meera.rao@nyaya.local
--        - Pending Demo Applicant: farah.khan@nyaya.local
--      (Optionally create an admin account, e.g. admin.demo@nyaya.local, and
--       promote it in SQL Editor:
--       `update public.profiles set role = 'admin' where id = '<ADMIN_UUID>';`)
--   3. Open Supabase Dashboard -> SQL Editor, paste this script, and run it.
--      It looks up the three demo auth users by email (or you can hardcode the
--      UUID variables below) and inserts idempotent `is_demo = true` records:
--        - Profile updates + 1 approved advocate + 1 pending advocate applicant
--        - 3 manual demo cases (1 shared with the approved advocate)
--        - 2 document metadata rows + grounded `ready` & `needs_ocr` analyses
--        - 4 preparation checklist tasks (`case_tasks`)
--        - 3 consultation `time_slots` (open and booked)
--        - 2 sample `appointments` (1 accepted, 1 pending)
-- =============================================================================

do $$
declare
  v_client_id uuid;
  v_advocate_approved_id uuid;
  v_advocate_pending_id uuid;

  -- Deterministic IDs so re-running seed.sql remains idempotent
  v_case_tenancy_id uuid := '11111111-1111-4111-8111-111111111001';
  v_case_consumer_id uuid := '11111111-1111-4111-8111-111111111002';
  v_case_property_id uuid := '11111111-1111-4111-8111-111111111003';

  v_doc_notice_id uuid := '22222222-2222-4222-8222-222222222001';
  v_doc_warranty_id uuid := '22222222-2222-4222-8222-222222222002';

  v_analysis_notice_id uuid := '33333333-3333-4333-8333-333333333001';
  v_analysis_warranty_id uuid := '33333333-3333-4333-8333-333333333002';

  v_task_1_id uuid := '44444444-4444-4444-8444-444444444001';
  v_task_2_id uuid := '44444444-4444-4444-8444-444444444002';
  v_task_3_id uuid := '44444444-4444-4444-8444-444444444003';
  v_task_4_id uuid := '44444444-4444-4444-8444-444444444004';

  v_slot_booked_id uuid := '55555555-5555-4555-8555-555555555001';
  v_slot_pending_id uuid := '55555555-5555-4555-8555-555555555002';
  v_slot_open_id uuid := '55555555-5555-4555-8555-555555555003';

  v_appt_accepted_id uuid := '66666666-6666-4666-8666-666666666001';
  v_appt_pending_id uuid := '66666666-6666-4666-8666-666666666002';
begin
  select id into v_client_id
  from auth.users
  where email = 'client.demo@nyaya.local'
  limit 1;

  select id into v_advocate_approved_id
  from auth.users
  where email = 'meera.rao@nyaya.local'
  limit 1;

  select id into v_advocate_pending_id
  from auth.users
  where email = 'farah.khan@nyaya.local'
  limit 1;

  if v_client_id is null or v_advocate_approved_id is null or v_advocate_pending_id is null then
    raise exception
      'Demo auth users missing. Create client.demo@nyaya.local, meera.rao@nyaya.local, and farah.khan@nyaya.local in Authentication -> Users before running seed.sql.';
  end if;

  -- Ensure profile details & roles for the demo accounts
  insert into public.profiles (id, full_name, phone, district, preferred_language, role)
  values
    (v_client_id, 'Aditi Sharma', '+91 98000 00001', 'Bengaluru Urban', 'English', 'client'),
    (v_advocate_approved_id, 'Meera Rao', '+91 98000 00002', 'Bengaluru Urban', 'Kannada', 'advocate'),
    (v_advocate_pending_id, 'Farah Khan', '+91 98000 00003', 'Hyderabad', 'Telugu', 'client')
  on conflict (id) do update
  set full_name = excluded.full_name,
      phone = excluded.phone,
      district = excluded.district,
      preferred_language = excluded.preferred_language,
      role = excluded.role;

  -- 1 approved advocate + 1 pending advocate applicant
  insert into public.advocate_profiles (
    id,
    bar_enrolment_no,
    district,
    practice_areas,
    languages,
    availability_note,
    status,
    reviewed_at
  )
  values (
    v_advocate_approved_id,
    'KAR/1184/2015 (demo)',
    'Bengaluru Urban',
    array['Civil', 'Tenancy', 'Property'],
    array['Kannada', 'English', 'Hindi'],
    'Weekday consultations (IST)',
    'approved',
    now()
  )
  on conflict (id) do update
  set bar_enrolment_no = excluded.bar_enrolment_no,
      district = excluded.district,
      practice_areas = excluded.practice_areas,
      languages = excluded.languages,
      availability_note = excluded.availability_note,
      status = 'approved',
      reviewed_at = now();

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
    v_advocate_pending_id,
    'TS/0912/2019 (demo)',
    'Hyderabad',
    array['Family', 'Civil'],
    array['Telugu', 'Urdu', 'English'],
    'Weekday afternoons (IST)',
    'pending'
  )
  on conflict (id) do update
  set bar_enrolment_no = excluded.bar_enrolment_no,
      district = excluded.district,
      practice_areas = excluded.practice_areas,
      languages = excluded.languages,
      availability_note = excluded.availability_note,
      status = 'pending',
      reviewed_by = null,
      reviewed_at = null;

  -- Sample manual demo cases
  insert into public.cases (
    id,
    client_id,
    title,
    court_or_district,
    cnr_number,
    next_hearing_note,
    status,
    is_shared,
    shared_advocate_id,
    is_demo
  )
  values
    (
      v_case_tenancy_id,
      v_client_id,
      'Tenancy Deposit Dispute',
      'City Civil Court, Bengaluru',
      null,
      'Bring the rental agreement and deposit receipt for the next consultation.',
      'Active',
      true,
      v_advocate_approved_id,
      true
    ),
    (
      v_case_consumer_id,
      v_client_id,
      'Consumer Warranty Claim',
      'District Consumer Commission, Pune',
      'MHPU000012342026',
      'Keep the repair ticket and original purchase invoice together.',
      'In review',
      false,
      null,
      true
    ),
    (
      v_case_property_id,
      v_client_id,
      'Mysuru Boundary Notice',
      'Mysuru District',
      null,
      'No hearing scheduled. Keep a copy of the boundary notice.',
      'Active',
      false,
      null,
      true
    )
  on conflict (id) do nothing;

  -- Sample documents (metadata pointing to private paths under <client_uid>/...)
  insert into public.documents (
    id,
    case_id,
    uploaded_by,
    file_name,
    storage_path,
    mime_type,
    file_size_bytes
  )
  values
    (
      v_doc_notice_id,
      v_case_tenancy_id,
      v_client_id,
      'tenancy-legal-notice.pdf',
      format('%s/%s/demo-tenancy-legal-notice.pdf', v_client_id, v_case_tenancy_id),
      'application/pdf',
      246784
    ),
    (
      v_doc_warranty_id,
      v_case_consumer_id,
      v_client_id,
      'warranty-card-scan.pdf',
      format('%s/%s/demo-warranty-card-scan.pdf', v_client_id, v_case_consumer_id),
      'application/pdf',
      512420
    )
  on conflict (id) do nothing;

  -- Sample grounded document_analyses (1 ready, 1 needs_ocr)
  insert into public.document_analyses (
    id,
    document_id,
    case_id,
    status,
    plain_overview,
    parties_and_dates,
    key_takeaways,
    not_found_items,
    suggested_tasks
  )
  values
    (
      v_analysis_notice_id,
      v_doc_notice_id,
      v_case_tenancy_id,
      'ready',
      'Aditi Sharma asks her former landlord, Ramesh Iyer, to return a ₹45,000 security deposit. The notice requests payment within 15 days of receipt.',
      jsonb_build_array(
        jsonb_build_object(
          'label', 'Sender',
          'value', 'Aditi Sharma (tenant)',
          'source_reference', 'p. 1 · Header',
          'source_quote', 'From: Aditi Sharma, former tenant.'
        ),
        jsonb_build_object(
          'label', 'Recipient',
          'value', 'Ramesh Iyer (landlord)',
          'source_reference', 'p. 1 · Header',
          'source_quote', 'To: Ramesh Iyer, landlord.'
        ),
        jsonb_build_object(
          'label', 'Deposit & response window',
          'value', '₹45,000 · 15 days from receipt',
          'source_reference', 'p. 2 · § 4',
          'source_quote', 'Please return the security deposit of ₹45,000 within 15 days of receipt of this notice.'
        )
      ),
      jsonb_build_array(
        jsonb_build_object(
          'text', 'The 15-day period is a request in the notice, not a court deadline.',
          'source_reference', 'p. 2 · § 4',
          'source_quote', 'Please return the security deposit of ₹45,000 within 15 days of receipt of this notice.'
        )
      ),
      jsonb_build_array(
        'CNR number',
        'Court hearing date',
        'Confirmed date of delivery'
      ),
      jsonb_build_array(
        jsonb_build_object(
          'title', 'Locate proof of delivery for the legal notice',
          'rationale', 'Confirms when the 15-day notice window began.',
          'source_reference', 'p. 2 · § 4'
        ),
        jsonb_build_object(
          'title', 'Gather proof of the ₹45,000 deposit payment',
          'rationale', 'Supports the amount claimed in the notice.',
          'source_reference', 'p. 2 · § 4'
        )
      )
    ),
    (
      v_analysis_warranty_id,
      v_doc_warranty_id,
      v_case_consumer_id,
      'needs_ocr',
      null,
      '[]'::jsonb,
      '[]'::jsonb,
      jsonb_build_array('Extractable text not found; scanned or image-only PDF requires OCR or manual entry.'),
      '[]'::jsonb
    )
  on conflict (id) do nothing;

  -- Sample preparation checklist items
  insert into public.case_tasks (id, case_id, created_by, title, due_date, is_completed)
  values
    (v_task_1_id, v_case_tenancy_id, v_client_id, 'Collect rental agreement', null, true),
    (v_task_2_id, v_case_tenancy_id, v_client_id, 'Find the deposit payment receipt', current_date + 3, false),
    (v_task_3_id, v_case_tenancy_id, v_client_id, 'Write a short move-out timeline', current_date + 6, false),
    (v_task_4_id, v_case_consumer_id, v_client_id, 'Locate the original purchase invoice', null, false)
  on conflict (id) do nothing;

  -- Sample consultation slots for the approved advocate (IST windows stored in timestamptz)
  insert into public.time_slots (id, advocate_id, starts_at, ends_at, is_booked)
  values
    (
      v_slot_booked_id,
      v_advocate_approved_id,
      ((current_date + 3)::text || ' 10:00:00+05:30')::timestamptz,
      ((current_date + 3)::text || ' 10:30:00+05:30')::timestamptz,
      true
    ),
    (
      v_slot_pending_id,
      v_advocate_approved_id,
      ((current_date + 3)::text || ' 11:30:00+05:30')::timestamptz,
      ((current_date + 3)::text || ' 12:00:00+05:30')::timestamptz,
      true
    ),
    (
      v_slot_open_id,
      v_advocate_approved_id,
      ((current_date + 5)::text || ' 15:00:00+05:30')::timestamptz,
      ((current_date + 5)::text || ' 15:30:00+05:30')::timestamptz,
      false
    )
  on conflict (id) do nothing;

  -- Sample appointments
  insert into public.appointments (id, client_id, advocate_id, slot_id, case_id, notes, status)
  values
    (
      v_appt_accepted_id,
      v_client_id,
      v_advocate_approved_id,
      v_slot_booked_id,
      v_case_tenancy_id,
      'I would like to discuss the deposit notice and what documents to bring.',
      'accepted'
    ),
    (
      v_appt_pending_id,
      v_client_id,
      v_advocate_approved_id,
      v_slot_pending_id,
      null,
      'General consultation about organising tenancy documents.',
      'pending'
    )
  on conflict (id) do nothing;
end $$;
