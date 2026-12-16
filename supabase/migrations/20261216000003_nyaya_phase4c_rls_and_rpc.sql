-- Phase 4C: Directory/Appointment Profile Visibility & Atomic Time-Slot Booking Sync
-- 1. Allow authenticated users to read basic profile rows of approved advocates
--    and of counterparties on their own appointments.
-- 2. Sync time_slots.is_booked atomically when appointments are inserted,
--    declined, or deleted so clients cannot tamper with unbooked slots directly
--    and concurrent bookings cannot double-book the same slot.

-- ---------------------------------------------------------------------------
-- 1. Additional scoped SELECT policies on public.profiles
-- ---------------------------------------------------------------------------
drop policy if exists "profiles_select_approved_advocates" on public.profiles;
create policy "profiles_select_approved_advocates"
on public.profiles
for select
to authenticated
using (
  exists (
    select 1
    from public.advocate_profiles ap
    where ap.id = profiles.id
      and ap.status = 'approved'
  )
);

drop policy if exists "profiles_select_appointment_counterparty" on public.profiles;
create policy "profiles_select_appointment_counterparty"
on public.profiles
for select
to authenticated
using (
  exists (
    select 1
    from public.appointments a
    where (a.client_id = auth.uid() and a.advocate_id = profiles.id)
       or (a.advocate_id = auth.uid() and a.client_id = profiles.id)
  )
);

-- ---------------------------------------------------------------------------
-- 2. Atomic time_slots synchronization triggers on public.appointments
-- ---------------------------------------------------------------------------
create or replace function public.sync_time_slot_on_appointment_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slot public.time_slots%rowtype;
begin
  select *
  into v_slot
  from public.time_slots
  where id = new.slot_id
  for update;

  if not found then
    raise exception 'Selected time slot was not found'
      using errcode = 'P0002';
  end if;

  if v_slot.advocate_id <> new.advocate_id then
    raise exception 'Time slot does not belong to the selected advocate'
      using errcode = '23514';
  end if;

  if v_slot.starts_at <= now() then
    raise exception 'Selected time slot is in the past'
      using errcode = '23514';
  end if;

  if v_slot.is_booked then
    raise exception 'This time slot has already been booked'
      using errcode = '23505';
  end if;

  update public.time_slots
  set is_booked = true
  where id = new.slot_id;

  return new;
end;
$$;

drop trigger if exists trg_appointments_reserve_slot on public.appointments;
create trigger trg_appointments_reserve_slot
before insert on public.appointments
for each row
execute function public.sync_time_slot_on_appointment_insert();

create or replace function public.sync_time_slot_on_appointment_release()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    if new.status = 'declined' and old.status is distinct from 'declined' then
      update public.time_slots
      set is_booked = false
      where id = new.slot_id
        and not exists (
          select 1
          from public.appointments a
          where a.slot_id = new.slot_id
            and a.id <> new.id
            and a.status in ('pending', 'accepted')
        );
    end if;
    return new;
  end if;

  if tg_op = 'DELETE' then
    if old.status in ('pending', 'accepted') then
      update public.time_slots
      set is_booked = false
      where id = old.slot_id
        and not exists (
          select 1
          from public.appointments a
          where a.slot_id = old.slot_id
            and a.id <> old.id
            and a.status in ('pending', 'accepted')
        );
    end if;
    return old;
  end if;

  return null;
end;
$$;

drop trigger if exists trg_appointments_release_slot on public.appointments;
create trigger trg_appointments_release_slot
after update or delete on public.appointments
for each row
execute function public.sync_time_slot_on_appointment_release();
