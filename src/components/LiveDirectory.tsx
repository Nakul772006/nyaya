import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../lib/supabase";
import type { AdvocateProfile, Appointment, LegalCase, Profile, TimeSlot } from "../lib/types";
import {
  Badge,
  Dialog,
  Empty,
  Icon,
  Label,
  PanelHeading,
  PortalHero,
  Switch,
  avatarText,
  btn,
  field,
  formatShortDateIST,
  formatSlotRangeIST,
  formatTimeIST,
  panel,
  primary,
  secondary,
} from "./ui";

type DirectoryProfileSummary = Pick<
  Profile,
  "id" | "full_name" | "preferred_language" | "district"
>;

interface DirectoryAdvocate extends AdvocateProfile {
  profile: DirectoryProfileSummary | null;
}

interface ClientAppointmentRow extends Appointment {
  advocate: DirectoryProfileSummary | null;
  slot: Pick<TimeSlot, "id" | "starts_at" | "ends_at" | "is_booked"> | null;
  linked_case: Pick<LegalCase, "id" | "title"> | null;
}

function appointmentTone(status: Appointment["status"]): "amber" | "green" | "red" {
  if (status === "pending") return "amber";
  if (status === "accepted") return "green";
  return "red";
}

export function LiveDirectory({
  userId,
  onNotice,
}: {
  userId: string;
  onNotice: (message: string) => void;
}) {
  const [advocates, setAdvocates] = useState<DirectoryAdvocate[]>([]);
  const [openSlots, setOpenSlots] = useState<TimeSlot[]>([]);
  const [appointments, setAppointments] = useState<ClientAppointmentRow[]>([]);
  const [cases, setCases] = useState<LegalCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState("");
  const [practice, setPractice] = useState("");
  const [language, setLanguage] = useState("");

  const [bookingModal, setBookingModal] = useState<{
    advocate: DirectoryAdvocate;
    slotId?: string;
  } | null>(null);
  const [bookingCaseId, setBookingCaseId] = useState("");
  const [shareLinkedCase, setShareLinkedCase] = useState(false);
  const [bookingSaving, setBookingSaving] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const fetchDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);

    const nowIso = new Date().toISOString();

    const [advRes, slotsRes, apptsRes, casesRes] = await Promise.all([
      supabase
        .from("advocate_profiles")
        .select(
          "*, profile:profiles!advocate_profiles_id_fkey(id, full_name, preferred_language, district)",
        )
        .eq("status", "approved")
        .order("created_at", { ascending: false }),
      supabase
        .from("time_slots")
        .select("*")
        .eq("is_booked", false)
        .gt("starts_at", nowIso)
        .order("starts_at", { ascending: true }),
      supabase
        .from("appointments")
        .select(
          "*, advocate:profiles!appointments_advocate_id_fkey(id, full_name, preferred_language, district), slot:time_slots!appointments_slot_id_fkey(id, starts_at, ends_at, is_booked), linked_case:cases!appointments_case_id_fkey(id, title)",
        )
        .eq("client_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("cases")
        .select("*")
        .eq("client_id", userId)
        .order("created_at", { ascending: false }),
    ]);

    if (advRes.error) {
      setError(`Could not load advocate directory: ${advRes.error.message}`);
      setLoading(false);
      return;
    }

    const extraErr = [
      slotsRes.error ? `slots (${slotsRes.error.message})` : null,
      apptsRes.error ? `appointments (${apptsRes.error.message})` : null,
      casesRes.error ? `cases (${casesRes.error.message})` : null,
    ].filter(Boolean);

    if (extraErr.length > 0) {
      setError(`Partial load warning: ${extraErr.join(", ")}`);
    }

    setAdvocates((advRes.data ?? []) as unknown as DirectoryAdvocate[]);
    setOpenSlots(slotsRes.data ?? []);
    setAppointments((apptsRes.data ?? []) as unknown as ClientAppointmentRow[]);
    setCases(casesRes.data ?? []);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void fetchDirectory();
  }, [fetchDirectory]);

  const advocateName = (item: DirectoryAdvocate) =>
    item.profile?.full_name?.trim() || "Verified Advocate";

  const slotsForAdvocate = (advocateId: string) =>
    openSlots.filter((slot) => slot.advocate_id === advocateId && !slot.is_booked);

  const filterConfig = [
    {
      label: "District",
      value: district,
      set: setDistrict,
      all: "All districts",
      options: advocates.map((item) => item.district),
    },
    {
      label: "Practice area",
      value: practice,
      set: setPractice,
      all: "All practice areas",
      options: advocates.flatMap((item) => item.practice_areas),
    },
    {
      label: "Language",
      value: language,
      set: setLanguage,
      all: "All languages",
      options: advocates.flatMap((item) => item.languages),
    },
  ];

  const results = advocates.filter((item) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      `${advocateName(item)} ${item.bar_enrolment_no} ${item.district} ${item.practice_areas.join(" ")} ${item.languages.join(" ")}`
        .toLowerCase()
        .includes(q);
    const matchesDistrict = !district || item.district === district;
    const matchesPractice = !practice || item.practice_areas.includes(practice);
    const matchesLanguage = !language || item.languages.includes(language);
    return matchesSearch && matchesDistrict && matchesPractice && matchesLanguage;
  });

  const resetFilters = () => {
    setSearch("");
    setDistrict("");
    setPractice("");
    setLanguage("");
  };

  const openBookingDrawer = (advocate: DirectoryAdvocate, slotId?: string) => {
    setBookingError(null);
    setBookingCaseId("");
    setShareLinkedCase(false);
    setBookingModal({ advocate, slotId });
  };

  const closeBookingDrawer = () => {
    if (bookingSaving) return;
    setBookingError(null);
    setBookingModal(null);
  };

  const handleBookSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!bookingModal) return;

    const formData = new FormData(event.currentTarget);
    const slotId = String(formData.get("slot") ?? "").trim();
    const notes = String(formData.get("notes") ?? "").trim() || null;

    if (!slotId) {
      setBookingError("Choose an available consultation slot.");
      return;
    }

    setBookingError(null);
    setBookingSaving(true);
    try {
      const { error: insertError } = await supabase.from("appointments").insert({
        client_id: userId,
        advocate_id: bookingModal.advocate.id,
        slot_id: slotId,
        case_id: bookingCaseId || null,
        notes,
        status: "pending",
      });

      if (insertError) {
        setBookingError(insertError.message);
        await fetchDirectory();
        return;
      }

      if (shareLinkedCase && bookingCaseId) {
        const { error: shareError } = await supabase
          .from("cases")
          .update({
            is_shared: true,
            shared_advocate_id: bookingModal.advocate.id,
          })
          .eq("id", bookingCaseId)
          .eq("client_id", userId);

        if (shareError) {
          setBookingError(
            `Appointment requested, but could not share the case: ${shareError.message}`,
          );
          await fetchDirectory();
          return;
        }
      }

      setBookingModal(null);
      await fetchDirectory();
      onNotice(
        shareLinkedCase && bookingCaseId
          ? "Appointment requested and linked case shared with the advocate."
          : "Appointment requested. It will remain pending until the advocate responds.",
      );
    } finally {
      setBookingSaving(false);
    }
  };

  const handleCancelAppointment = async (appt: ClientAppointmentRow) => {
    setError(null);
    setCancellingId(appt.id);
    try {
      const { error: delError } = await supabase
        .from("appointments")
        .delete()
        .eq("id", appt.id)
        .eq("client_id", userId);

      if (delError) {
        setError(`Could not cancel appointment: ${delError.message}`);
        return;
      }

      await fetchDirectory();
      onNotice("Appointment cancelled and slot released.");
    } finally {
      setCancellingId(null);
    }
  };

  const nowMs = Date.now();
  const upcomingAppointments = appointments.filter(
    (item) => !item.slot || new Date(item.slot.ends_at).getTime() >= nowMs,
  );
  const pastAppointments = appointments.filter(
    (item) => item.slot && new Date(item.slot.ends_at).getTime() < nowMs,
  );

  const modalSlots = bookingModal ? slotsForAdvocate(bookingModal.advocate.id) : [];

  return (
    <div className="grid gap-5">
      <PortalHero
        eyebrow="Client workspace"
        title="Find an advocate"
        description="Browse verified advocate profiles and request an informational consultation in an open IST time slot."
        action={
          <a href="#my-appointments" className={secondary}>
            <Icon name="calendar" size={17} />
            My appointments
            <Icon name="arrow" size={16} />
          </a>
        }
      />

      <div
        role="note"
        className="flex items-start gap-2.5 rounded-xl border border-line bg-sand px-4 py-3 text-sm leading-5 text-muted"
      >
        <Icon name="info" size={17} className="mt-0.5 shrink-0 text-ember" />
        <p>
          <strong className="text-ink">Informational directory · Non-endorsement notice:</strong>{" "}
          Advocates shown here have had their submitted Bar enrolment number reviewed for directory
          listing only. NYAYA does not endorse any advocate or guarantee legal outcomes, and all
          consultation times are shown in India Standard Time (<code className="text-ink">IST</code>
          ).
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-l-4 border-bronze bg-wash p-4 text-sm text-ink"
        >
          <span className="flex items-start gap-2">
            <Icon name="info" size={17} className="mt-0.5 shrink-0 text-ember" />
            <span>{error}</span>
          </span>
          <button type="button" onClick={() => void fetchDirectory()} className={secondary}>
            Retry
          </button>
        </div>
      )}

      <div
        className={`${panel} grid items-end gap-3 bg-sand p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))_auto]`}
      >
        <Label label="Search advocates">
          <span className="relative block">
            <Icon
              name="search"
              size={17}
              className="pointer-events-none absolute top-3.5 left-3 text-muted"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, enrolment ID, or keyword…"
              className={`${field} pl-9`}
            />
          </span>
        </Label>
        {filterConfig.map((filter) => (
          <Label key={filter.label} label={filter.label}>
            <select
              value={filter.value}
              onChange={(event) => filter.set(event.target.value)}
              className={field}
            >
              <option value="">{filter.all}</option>
              {[...new Set(filter.options)].sort().map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </Label>
        ))}
        <button type="button" className={secondary} onClick={resetFilters}>
          Clear filters
        </button>
      </div>

      <section aria-labelledby="directory-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="directory-title" className="font-display text-2xl font-semibold">
            Advocate directory
          </h2>
          <p role="status" className="font-mono text-sm text-muted">
            {loading
              ? "Loading advocates…"
              : `${results.length} ${results.length === 1 ? "advocate" : "advocates"} found`}
          </p>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className={`${panel} h-72 animate-pulse bg-card/80 p-5`} />
            ))}
          </div>
        ) : results.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {results.map((item) => {
              const name = advocateName(item);
              const available = slotsForAdvocate(item.id);
              return (
                <article
                  key={item.id}
                  className={`${panel} flex min-w-0 flex-col overflow-hidden border-t-4 border-t-teal-civic`}
                >
                  <div className="border-b border-line bg-mint p-4 sm:px-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-mono text-sm text-teal-deep">
                        <Icon name="shield" size={16} /> Advocate credential
                      </span>
                      <Badge tone="green">Verified Advocate</Badge>
                    </div>
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid size-12 shrink-0 place-items-center rounded-full border border-teal-deep/30 bg-card font-display text-xl font-semibold text-teal-deep">
                        {avatarText(name) || "AD"}
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-xl font-semibold [overflow-wrap:anywhere]">
                          Adv. {name}
                        </h3>
                        <p className="font-mono text-sm text-muted [overflow-wrap:anywhere]">
                          {item.bar_enrolment_no}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <dl className="mb-4 grid gap-2 text-sm">
                      <div className="flex items-start gap-2 text-ink">
                        <Icon name="scale" size={16} className="mt-0.5 shrink-0" />
                        <dt className="sr-only">Practice areas</dt>
                        <dd className="font-bold [overflow-wrap:anywhere]">
                          {item.practice_areas.length
                            ? item.practice_areas.join(", ")
                            : "General practice"}
                        </dd>
                      </div>
                      <div>
                        <dt className="sr-only">District and languages</dt>
                        <dd className="flex flex-wrap gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-1 text-sm text-ink">
                            <Icon name="pin" size={14} />
                            {item.district}
                          </span>
                          {item.languages.map((lang) => (
                            <span
                              key={lang}
                              className="rounded-full bg-wash px-2 py-1 text-sm text-ink"
                            >
                              {lang}
                            </span>
                          ))}
                        </dd>
                      </div>
                      {item.availability_note && (
                        <div className="text-muted [overflow-wrap:anywhere]">
                          <dt className="sr-only">Availability note</dt>
                          <dd>{item.availability_note}</dd>
                        </div>
                      )}
                    </dl>

                    <div className="mt-auto border-t border-dashed border-ink/25 pt-3">
                      <p className="flex items-center gap-2 text-sm font-bold">
                        <Icon name="clock" size={16} className="text-primary" />
                        Available slots <span className="font-normal text-muted">· IST</span>
                      </p>
                      {available.length ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {available.slice(0, 3).map((slot) => (
                            <button
                              key={slot.id}
                              type="button"
                              aria-label={`Book Adv. ${name}: ${formatSlotRangeIST(slot.starts_at, slot.ends_at)}`}
                              onClick={() => openBookingDrawer(item, slot.id)}
                              className={`${btn} rounded-full border border-teal-civic/40 bg-mint px-2.5 font-mono text-teal-deep hover:bg-sand`}
                            >
                              {formatShortDateIST(slot.starts_at)} · {formatTimeIST(slot.starts_at)}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-2 min-h-11 text-sm text-muted">
                          No open consultation slots yet.
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!available.length}
                      onClick={() => openBookingDrawer(item)}
                      className={`${primary} mt-4 justify-between disabled:border-line disabled:bg-paper disabled:text-muted disabled:shadow-none`}
                    >
                      {available.length ? "Book appointment" : "No slots available"}
                      <Icon name="arrow" size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <Empty
            icon="people"
            title="No advocates found"
            description="No verified advocates matched your filters, or no advocates have been approved yet."
            action={
              (search || district || practice || language) && (
                <button type="button" className={primary} onClick={resetFilters}>
                  Clear filters
                </button>
              )
            }
          />
        )}
      </section>

      <section
        id="my-appointments"
        tabIndex={-1}
        className={`${panel} scroll-mt-5 overflow-hidden border-t-4 border-t-ink`}
      >
        <div className="border-b border-line bg-wash p-4 sm:px-5">
          <PanelHeading
            icon="calendar"
            title="My appointments"
            extra={<Badge>{appointments.length} total</Badge>}
          />
        </div>
        {appointments.length === 0 ? (
          <p className="p-5 text-sm text-muted">
            No appointments yet. Choose an available IST slot above to request a consultation.
          </p>
        ) : (
          <div className="divide-y divide-line">
            {upcomingAppointments.length > 0 && (
              <div>
                <p className="bg-paper px-4 py-2 font-mono text-xs font-semibold tracking-wider text-muted uppercase sm:px-5">
                  Upcoming ({upcomingAppointments.length})
                </p>
                <ul className="divide-y divide-line">
                  {upcomingAppointments.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-wash text-primary">
                          <Icon name="calendar" size={18} />
                        </span>
                        <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h3 className="font-display text-lg font-semibold">
                              Adv. {item.advocate?.full_name?.trim() || "Verified Advocate"}
                            </h3>
                            <Badge tone={appointmentTone(item.status)}>{item.status}</Badge>
                          </div>
                          {item.slot && (
                            <p className="mt-1 font-mono text-muted">
                              {formatSlotRangeIST(item.slot.starts_at, item.slot.ends_at)}
                            </p>
                          )}
                          <p className="mt-1 text-muted">
                            <strong className="text-ink">Case:</strong>{" "}
                            {item.linked_case?.title ?? "No case linked"}
                          </p>
                          {item.notes && (
                            <p className="mt-1 max-w-2xl whitespace-pre-wrap text-muted">
                              {item.notes}
                            </p>
                          )}
                        </div>
                      </div>
                      {item.status !== "declined" && (
                        <button
                          type="button"
                          disabled={cancellingId === item.id}
                          onClick={() => void handleCancelAppointment(item)}
                          className={secondary}
                        >
                          {cancellingId === item.id ? "Cancelling…" : "Cancel"}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {pastAppointments.length > 0 && (
              <div>
                <p className="bg-paper px-4 py-2 font-mono text-xs font-semibold tracking-wider text-muted uppercase sm:px-5">
                  Past ({pastAppointments.length})
                </p>
                <ul className="divide-y divide-line">
                  {pastAppointments.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 opacity-85 sm:px-5"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-wash text-muted">
                          <Icon name="clock" size={18} />
                        </span>
                        <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h3 className="font-display text-lg font-semibold">
                              Adv. {item.advocate?.full_name?.trim() || "Verified Advocate"}
                            </h3>
                            <Badge tone={appointmentTone(item.status)}>{item.status}</Badge>
                          </div>
                          {item.slot && (
                            <p className="mt-1 font-mono text-muted">
                              {formatSlotRangeIST(item.slot.starts_at, item.slot.ends_at)}
                            </p>
                          )}
                          <p className="mt-1 text-muted">
                            <strong className="text-ink">Case:</strong>{" "}
                            {item.linked_case?.title ?? "No case linked"}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {bookingModal && (
        <Dialog
          drawer
          title={`Book with Adv. ${advocateName(bookingModal.advocate)}`}
          close={closeBookingDrawer}
        >
          {modalSlots.length ? (
            <form className="grid gap-4" onSubmit={(event) => void handleBookSubmit(event)}>
              <p className="text-sm text-muted">
                Your appointment stays <strong className="text-ink">pending</strong> until the
                advocate accepts or declines. All times are in India Standard Time (IST).
              </p>

              {bookingError && (
                <p
                  role="alert"
                  className="rounded-md border-l-4 border-bronze bg-wash p-2.5 text-sm font-bold text-ink"
                >
                  {bookingError}
                </p>
              )}

              <Label label="Available time slot (IST)">
                <select
                  name="slot"
                  required
                  defaultValue={bookingModal.slotId ?? modalSlots[0]?.id ?? ""}
                  className={field}
                >
                  <option value="" disabled>
                    Choose a slot
                  </option>
                  {modalSlots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {formatSlotRangeIST(slot.starts_at, slot.ends_at)}
                    </option>
                  ))}
                </select>
              </Label>

              <Label label="Link a case (optional)">
                <select
                  className={field}
                  value={bookingCaseId}
                  onChange={(event) => {
                    setBookingCaseId(event.target.value);
                    setShareLinkedCase(false);
                  }}
                >
                  <option value="">No case linked</option>
                  {cases.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </Label>

              {bookingCaseId && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-paper px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold">Share this case and its documents</p>
                    <p className="text-sm text-muted">
                      {cases.find((item) => item.id === bookingCaseId)?.is_shared
                        ? "Turning this on updates shared access to this advocate."
                        : "Leave off to keep the case private to you."}
                    </p>
                  </div>
                  <Switch
                    label="Share linked case with this advocate"
                    checked={shareLinkedCase}
                    onClick={() => setShareLinkedCase((value) => !value)}
                  />
                </div>
              )}

              <Label label="Consultation notes (optional)">
                <textarea
                  name="notes"
                  rows={3}
                  maxLength={500}
                  placeholder="Share context on what you would like to discuss."
                  className={`${field} py-2`}
                />
              </Label>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={bookingSaving}
                  className={secondary}
                  onClick={closeBookingDrawer}
                >
                  Cancel
                </button>
                <button className={primary} disabled={bookingSaving} type="submit">
                  {bookingSaving ? "Requesting…" : "Request appointment"}
                  <Icon name="arrow" size={16} />
                </button>
              </div>
            </form>
          ) : (
            <Empty
              icon="calendar"
              title="No available slots"
              description="This advocate currently has no open upcoming consultation slots."
              action={
                <button type="button" className={secondary} onClick={closeBookingDrawer}>
                  Back to advocates
                </button>
              }
            />
          )}
        </Dialog>
      )}
    </div>
  );
}
