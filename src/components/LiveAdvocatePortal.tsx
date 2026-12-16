import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../lib/supabase";
import type {
  Appointment,
  CaseDocument,
  CaseTask,
  DocumentAnalysis,
  LegalCase,
  Profile,
  TimeSlot,
} from "../lib/types";
import {
  Badge,
  Dialog,
  Empty,
  Icon,
  Label,
  PanelHeading,
  PortalHero,
  field,
  formatDate,
  formatShortDateIST,
  formatSlotRangeIST,
  formatTimeIST,
  istDateTimeToIso,
  nowInIndiaIST,
  panel,
  primary,
  secondary,
} from "./ui";

type ClientProfileSnippet = Pick<Profile, "id" | "full_name" | "district" | "preferred_language">;

interface AdvocateAppointmentRow extends Appointment {
  client: ClientProfileSnippet | null;
  slot: Pick<TimeSlot, "id" | "starts_at" | "ends_at" | "is_booked"> | null;
  linked_case: Pick<LegalCase, "id" | "title" | "is_shared" | "shared_advocate_id"> | null;
}

function appointmentTone(status: Appointment["status"]): "amber" | "green" | "red" {
  if (status === "pending") return "amber";
  if (status === "accepted") return "green";
  return "red";
}

function analysisStatusTone(status: DocumentAnalysis["status"]): "green" | "amber" | "red" {
  if (status === "ready") return "green";
  if (status === "needs_ocr") return "amber";
  return "red";
}

export function LiveAdvocatePortal({
  userId,
  advocateName,
  view,
  onNavigate,
  onNotice,
}: {
  userId: string;
  advocateName: string;
  view: "slots" | "shared";
  onNavigate: (next: "slots" | "shared") => void;
  onNotice: (message: string) => void;
}) {
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [appointments, setAppointments] = useState<AdvocateAppointmentRow[]>([]);
  const [sharedCases, setSharedCases] = useState<LegalCase[]>([]);
  const [sharedTasks, setSharedTasks] = useState<CaseTask[]>([]);
  const [sharedDocs, setSharedDocs] = useState<CaseDocument[]>([]);
  const [sharedAnalyses, setSharedAnalyses] = useState<DocumentAnalysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [slotSaving, setSlotSaving] = useState(false);
  const [slotFormError, setSlotFormError] = useState<string | null>(null);
  const [busySlotId, setBusySlotId] = useState<string | null>(null);
  const [busyApptId, setBusyApptId] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [activeCase, setActiveCase] = useState<LegalCase | null>(null);
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [signingDocId, setSigningDocId] = useState<string | null>(null);
  const [signedLink, setSignedLink] = useState<{ docId: string; url: string } | null>(null);
  const [sharedDocError, setSharedDocError] = useState<string | null>(null);

  const fetchPortalData = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [slotsRes, apptsRes, casesRes, tasksRes, docsRes, analysesRes] = await Promise.all([
      supabase
        .from("time_slots")
        .select("*")
        .eq("advocate_id", userId)
        .order("starts_at", { ascending: true }),
      supabase
        .from("appointments")
        .select(
          "*, client:profiles!appointments_client_id_fkey(id, full_name, district, preferred_language), slot:time_slots!appointments_slot_id_fkey(id, starts_at, ends_at, is_booked), linked_case:cases!appointments_case_id_fkey(id, title, is_shared, shared_advocate_id)",
        )
        .eq("advocate_id", userId)
        .order("created_at", { ascending: false }),
      supabase
        .from("cases")
        .select("*")
        .eq("is_shared", true)
        .eq("shared_advocate_id", userId)
        .order("created_at", { ascending: false }),
      supabase.from("case_tasks").select("*").order("created_at", { ascending: true }),
      supabase.from("documents").select("*").order("created_at", { ascending: false }),
      supabase.from("document_analyses").select("*").order("created_at", { ascending: false }),
    ]);

    const firstErr =
      slotsRes.error ||
      apptsRes.error ||
      casesRes.error ||
      tasksRes.error ||
      docsRes.error ||
      analysesRes.error;
    if (firstErr) {
      setError(`Could not load advocate portal data: ${firstErr.message}`);
    }

    const loadedCases = casesRes.data ?? [];
    const sharedIds = new Set(loadedCases.map((item) => item.id));

    setSlots(slotsRes.data ?? []);
    setAppointments((apptsRes.data ?? []) as unknown as AdvocateAppointmentRow[]);
    setSharedCases(loadedCases);
    setSharedTasks((tasksRes.data ?? []).filter((task) => sharedIds.has(task.case_id)));
    setSharedDocs((docsRes.data ?? []).filter((doc) => sharedIds.has(doc.case_id)));
    setSharedAnalyses(
      (analysesRes.data ?? []).filter((analysis) => sharedIds.has(analysis.case_id)),
    );
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void fetchPortalData();
  }, [fetchPortalData]);

  const nowMs = Date.now();
  const upcomingSlots = slots.filter((slot) => new Date(slot.ends_at).getTime() > nowMs);
  const openUpcomingSlots = upcomingSlots.filter((slot) => !slot.is_booked);
  const pendingCount = appointments.filter((item) => item.status === "pending").length;

  const slotActiveBooking = (slotId: string) =>
    appointments.find((item) => item.slot_id === slotId && item.status !== "declined");

  const handlePublishSlot = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSlotFormError(null);

    const data = new FormData(event.currentTarget);
    const date = String(data.get("date") ?? "").trim();
    const start = String(data.get("start") ?? "").trim();
    const end = String(data.get("end") ?? "").trim();

    if (!date || !start || !end) {
      setSlotFormError("Provide date, start time, and end time in IST.");
      return;
    }

    if (end <= start) {
      setSlotFormError("End time must be after start time.");
      return;
    }

    if (`${date} ${start}` <= nowInIndiaIST()) {
      setSlotFormError("Choose a future start time in IST.");
      return;
    }

    const startsAtIso = istDateTimeToIso(date, start);
    const endsAtIso = istDateTimeToIso(date, end);
    const startMs = new Date(startsAtIso).getTime();
    const endMs = new Date(endsAtIso).getTime();

    const overlaps = slots.some((existing) => {
      const existingStart = new Date(existing.starts_at).getTime();
      const existingEnd = new Date(existing.ends_at).getTime();
      return startMs < existingEnd && endMs > existingStart;
    });

    if (overlaps) {
      setSlotFormError("This window overlaps one of your existing time slots.");
      return;
    }

    setSlotSaving(true);
    try {
      const { data: created, error: insertError } = await supabase
        .from("time_slots")
        .insert({
          advocate_id: userId,
          starts_at: startsAtIso,
          ends_at: endsAtIso,
          is_booked: false,
        })
        .select("*")
        .single();

      if (insertError || !created) {
        setSlotFormError(insertError?.message ?? "Could not add time slot.");
        return;
      }

      setSlots((current) =>
        [...current, created].sort(
          (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
        ),
      );
      setSlotModalOpen(false);
      onNotice("Open consultation slot added to the directory.");
    } finally {
      setSlotSaving(false);
    }
  };

  const handleDeleteSlot = async (slot: TimeSlot) => {
    if (slot.is_booked) return;
    setError(null);
    setBusySlotId(slot.id);
    try {
      const { error: delError } = await supabase
        .from("time_slots")
        .delete()
        .eq("id", slot.id)
        .eq("advocate_id", userId)
        .eq("is_booked", false);

      if (delError) {
        setError(`Could not remove slot: ${delError.message}`);
        return;
      }

      setSlots((current) => current.filter((item) => item.id !== slot.id));
      onNotice("Open consultation slot removed.");
    } finally {
      setBusySlotId(null);
    }
  };

  const handleAppointmentDecision = async (
    appt: AdvocateAppointmentRow,
    decision: "accepted" | "declined",
  ) => {
    setError(null);
    setBusyApptId(appt.id);
    try {
      const { error: updateError } = await supabase
        .from("appointments")
        .update({ status: decision })
        .eq("id", appt.id)
        .eq("advocate_id", userId)
        .eq("status", "pending");

      if (updateError) {
        setError(`Could not update appointment: ${updateError.message}`);
        return;
      }

      if (decision === "declined") {
        await supabase
          .from("time_slots")
          .update({ is_booked: false })
          .eq("id", appt.slot_id)
          .eq("advocate_id", userId);
      }

      await fetchPortalData();
      onNotice(
        decision === "accepted"
          ? "Appointment accepted."
          : "Appointment declined. The slot is open again.",
      );
    } finally {
      setBusyApptId(null);
    }
  };

  const handleOpenSharedPdf = async (doc: CaseDocument) => {
    setSharedDocError(null);
    setSigningDocId(doc.id);
    try {
      const { data, error: signError } = await supabase.storage
        .from("case-documents")
        .createSignedUrl(doc.storage_path, 300);

      if (signError || !data?.signedUrl) {
        setSharedDocError(`Could not generate signed link: ${signError?.message ?? "unavailable"}`);
        return;
      }

      setSignedLink({ docId: doc.id, url: data.signedUrl });
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } finally {
      setSigningDocId(null);
    }
  };

  const sortedAppointments = [...appointments].sort(
    (a, b) => Number(b.status === "pending") - Number(a.status === "pending"),
  );

  const visibleSharedCases = sharedCases.filter((item) =>
    [item.title, item.court_or_district, item.cnr_number ?? ""].some((value) =>
      value.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );

  const activeCaseTasks = activeCase
    ? sharedTasks.filter((task) => task.case_id === activeCase.id)
    : [];
  const activeCaseDocs = activeCase
    ? sharedDocs.filter((doc) => doc.case_id === activeCase.id)
    : [];

  return (
    <div className="grid gap-5">
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-l-4 border-bronze bg-wash p-4 text-sm text-ink"
        >
          <span className="flex items-start gap-2">
            <Icon name="info" size={17} className="mt-0.5 shrink-0 text-ember" />
            <span>{error}</span>
          </span>
          <button type="button" onClick={() => void fetchPortalData()} className={secondary}>
            Retry
          </button>
        </div>
      )}

      {view === "slots" ? (
        <>
          <PortalHero
            eyebrow="Advocate portal"
            title="Slots & bookings"
            description={`Manage your IST consultation slots and respond to client requests for Adv. ${advocateName}.`}
            action={
              <button
                type="button"
                className={`${secondary} focus-visible:outline-gold-light`}
                onClick={() => {
                  setSlotFormError(null);
                  setSlotModalOpen(true);
                }}
              >
                <Icon name="plus" size={17} />
                Add time slot
              </button>
            }
          />

          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                {
                  icon: "calendar",
                  title: "Open upcoming slots",
                  value: openUpcomingSlots.length,
                  theme: "border-l-teal-civic bg-mint",
                },
                {
                  icon: "clock",
                  title: "Pending requests",
                  value: pendingCount,
                  theme: "border-l-marigold bg-sand",
                },
                {
                  icon: "folder",
                  title: "Shared cases",
                  value: sharedCases.length,
                  theme: "border-l-ink bg-wash",
                },
              ] as const
            ).map((stat) => (
              <div
                key={stat.title}
                className={`${panel} flex items-center gap-3 border-l-4 p-3.5 ${stat.theme}`}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-card text-primary">
                  <Icon name={stat.icon} size={19} />
                </span>
                <div>
                  <p className="font-display text-2xl font-semibold">{stat.value}</p>
                  <p className="text-sm text-muted">{stat.title}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]">
            <section className={`${panel} overflow-hidden border-t-4 border-t-teal-civic`}>
              <div className="border-b border-line bg-mint p-4">
                <PanelHeading icon="calendar" title="Slot publisher" extra={<Badge>IST</Badge>} />
              </div>

              {loading ? (
                <p className="p-4 text-sm text-muted">Loading consultation slots…</p>
              ) : upcomingSlots.length ? (
                <ul className="divide-y divide-line">
                  {upcomingSlots.map((slot) => {
                    const booking = slotActiveBooking(slot.id);
                    const statusLabel =
                      booking?.status === "accepted"
                        ? "Booked"
                        : booking?.status === "pending" || slot.is_booked
                          ? "Reserved · Pending"
                          : "Open";
                    const tone =
                      booking?.status === "accepted"
                        ? "slate"
                        : booking?.status === "pending" || slot.is_booked
                          ? "amber"
                          : "green";

                    return (
                      <li
                        key={slot.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                      >
                        <div>
                          <p className="font-mono text-sm font-semibold">
                            {formatShortDateIST(slot.starts_at)}
                          </p>
                          <p className="mt-0.5 font-mono text-sm text-muted">
                            {formatTimeIST(slot.starts_at)}–{formatTimeIST(slot.ends_at)} IST
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={tone}>{statusLabel}</Badge>
                          {!slot.is_booked && (
                            <button
                              type="button"
                              disabled={busySlotId === slot.id}
                              className="grid size-11 place-items-center rounded-md text-muted hover:bg-sand hover:text-ink disabled:opacity-50"
                              aria-label={`Remove slot on ${formatSlotRangeIST(slot.starts_at, slot.ends_at)}`}
                              onClick={() => void handleDeleteSlot(slot)}
                            >
                              <Icon name="trash" size={17} />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="p-4 text-sm text-muted">
                  No upcoming time slots. Click <strong>Add time slot</strong> to publish IST
                  availability to the directory.
                </p>
              )}
            </section>

            <section className={`${panel} overflow-hidden border-t-4 border-t-marigold`}>
              <div className="border-b border-line bg-sand p-4">
                <PanelHeading
                  icon="people"
                  title="Incoming booking requests"
                  extra={<Badge>{appointments.length} total</Badge>}
                />
              </div>

              {loading ? (
                <p className="p-4 text-sm text-muted">Loading appointment requests…</p>
              ) : sortedAppointments.length ? (
                <ul className="divide-y divide-line">
                  {sortedAppointments.map((item) => {
                    const clientName = item.client?.full_name?.trim() || "NYAYA Client";
                    const busy = busyApptId === item.id;
                    return (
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
                              <h3 className="font-display text-lg font-semibold">{clientName}</h3>
                              <Badge tone={appointmentTone(item.status)}>{item.status}</Badge>
                            </div>
                            {item.slot && (
                              <p className="mt-1 font-mono text-muted">
                                {formatSlotRangeIST(item.slot.starts_at, item.slot.ends_at)}
                              </p>
                            )}
                            {(item.client?.district || item.client?.preferred_language) && (
                              <p className="mt-1 text-muted">
                                {[item.client?.district, item.client?.preferred_language]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            )}
                            <p className="mt-1 text-muted">
                              <strong className="text-ink">Case:</strong>{" "}
                              {item.linked_case?.title ??
                                (item.case_id ? "Linked · private (not shared)" : "No case linked")}
                            </p>
                            {item.notes && (
                              <p className="mt-1 max-w-2xl whitespace-pre-wrap text-muted">
                                {item.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        {item.status === "pending" && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              className={`${secondary} px-3`}
                              onClick={() => void handleAppointmentDecision(item, "declined")}
                            >
                              Decline
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              className={`${primary} px-3`}
                              onClick={() => void handleAppointmentDecision(item, "accepted")}
                            >
                              {busy ? "Saving…" : "Accept"}
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="p-4 text-sm text-muted">
                  No consultation requests yet. Client requests will appear here.
                </p>
              )}
            </section>

            <section className={`${panel} border-t-4 border-t-ink bg-wash p-4 lg:col-span-2`}>
              <PanelHeading
                icon="folder"
                title="Shared client cases"
                extra={
                  <button type="button" className={secondary} onClick={() => onNavigate("shared")}>
                    Open shared cases
                    <Icon name="arrow" size={16} />
                  </button>
                }
              />
              {sharedCases.length ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {sharedCases.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg border border-line bg-card px-3 py-2 text-sm"
                    >
                      <strong>{item.title}</strong>{" "}
                      <span className="font-mono text-muted">· {item.court_or_district}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted">
                  Clients haven’t shared any cases with you yet.
                </p>
              )}
            </section>
          </div>
        </>
      ) : (
        <>
          <PortalHero
            eyebrow="Advocate portal"
            title="Shared cases & documents"
            description={`Review manual case records, preparation checklists, grounded AI summaries, and private PDFs explicitly shared with Adv. ${advocateName}.`}
          />

          <section aria-labelledby="shared-cases-title">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 id="shared-cases-title" className="font-display text-xl font-extrabold">
                Shared case records
              </h2>
              <label className="relative block w-full sm:w-56">
                <Icon
                  name="search"
                  size={17}
                  className="pointer-events-none absolute top-3.5 left-3 text-muted"
                />
                <input
                  aria-label="Search shared cases"
                  placeholder="Search shared cases…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className={`${field} pl-9`}
                />
              </label>
            </div>

            {loading ? (
              <div className={`${panel} p-6`}>
                <p className="text-sm text-muted">Loading shared cases…</p>
              </div>
            ) : visibleSharedCases.length ? (
              <div className="grid gap-3">
                {visibleSharedCases.map((item) => {
                  const caseTasks = sharedTasks.filter((task) => task.case_id === item.id);
                  const caseDocs = sharedDocs.filter((doc) => doc.case_id === item.id);
                  const caseAnalyses = sharedAnalyses.filter((a) => a.case_id === item.id);
                  const doneCount = caseTasks.filter((t) => t.is_completed).length;
                  const readyOverview = caseAnalyses.find(
                    (a) => a.status === "ready" && a.plain_overview,
                  )?.plain_overview;

                  return (
                    <article
                      key={item.id}
                      className={`${panel} flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5`}
                    >
                      <div className="min-w-0 flex-1 basis-60">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="grid size-9 place-items-center rounded-lg bg-wash text-ink">
                            <Icon name="folder" size={18} />
                          </span>
                          <h3 className="font-display text-base font-extrabold [overflow-wrap:anywhere]">
                            {item.title}
                          </h3>
                          <Badge>Manual Entry</Badge>
                          <Badge tone="green">Shared</Badge>
                        </div>
                        <p className="text-sm text-muted">
                          {item.court_or_district} · {item.status}
                          {item.cnr_number ? ` · CNR: ${item.cnr_number}` : ""}
                        </p>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted [overflow-wrap:anywhere]">
                          {readyOverview ||
                            item.next_hearing_note ||
                            "No case summary or notes added yet."}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-bold">
                          <span>
                            {doneCount} of {caseTasks.length} checklist items complete
                          </span>
                          <span className="font-mono text-xs text-muted">
                            {caseDocs.length} {caseDocs.length === 1 ? "PDF" : "PDFs"}
                          </span>
                          {caseTasks.length > 0 && (
                            <progress
                              aria-label={`Checklist progress for ${item.title}`}
                              value={doneCount}
                              max={caseTasks.length}
                              className="h-2 w-24 accent-ink"
                            />
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={secondary}
                        onClick={() => {
                          setActiveCase(item);
                          setExpandedDocId(caseDocs[0]?.id ?? null);
                          setSignedLink(null);
                          setSharedDocError(null);
                        }}
                      >
                        <Icon name="file" size={17} />
                        Inspect Shared Case
                      </button>
                    </article>
                  );
                })}
              </div>
            ) : (
              <Empty
                icon="folder"
                title="No shared cases to show"
                description={
                  query
                    ? "Try a different search."
                    : "Only cases explicitly shared with you by a client appear here."
                }
                action={
                  <button
                    type="button"
                    className={primary}
                    onClick={() => (query ? setQuery("") : onNavigate("slots"))}
                  >
                    {query ? "Clear search" : "Go to slots & bookings"}
                  </button>
                }
              />
            )}
          </section>
        </>
      )}

      {slotModalOpen && (
        <Dialog
          title="Add a consultation slot"
          close={() => {
            if (!slotSaving) setSlotModalOpen(false);
          }}
        >
          <form className="grid gap-4" onSubmit={(event) => void handlePublishSlot(event)}>
            <p className="text-sm text-muted">
              Set a future date, start time, and end time in India Standard Time (IST). Once saved,
              the open slot appears in the client advocate directory.
            </p>
            {slotFormError && (
              <p
                role="alert"
                className="rounded-md border-l-4 border-bronze bg-wash p-2.5 text-sm font-bold text-ink"
              >
                {slotFormError}
              </p>
            )}
            <Label label="Date">
              <input
                name="date"
                type="date"
                min={nowInIndiaIST().slice(0, 10)}
                required
                className={field}
              />
            </Label>
            <div className="grid gap-3 sm:grid-cols-2">
              <Label label="Start time (IST)">
                <input name="start" type="time" required className={field} />
              </Label>
              <Label label="End time (IST)">
                <input name="end" type="time" required className={field} />
              </Label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={slotSaving}
                className={secondary}
                onClick={() => setSlotModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" disabled={slotSaving} className={primary}>
                {slotSaving ? "Saving…" : "Save slot"}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {activeCase && (
        <Dialog
          title={activeCase.title}
          close={() => {
            setActiveCase(null);
            setSignedLink(null);
            setSharedDocError(null);
          }}
        >
          <div className="grid gap-4">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <Badge>Manual Entry</Badge>
              <span>{activeCase.court_or_district}</span>
              <span>· {activeCase.status}</span>
              {activeCase.cnr_number && (
                <span className="font-mono">· CNR: {activeCase.cnr_number}</span>
              )}
            </div>

            {activeCase.next_hearing_note && (
              <div className="rounded-lg border border-line bg-wash p-3 text-sm">
                <strong className="block text-ink">Client note</strong>
                <p className="mt-1 whitespace-pre-wrap text-muted">
                  {activeCase.next_hearing_note}
                </p>
              </div>
            )}

            <div>
              <h3 className="font-display text-lg font-semibold">
                Preparation checklist ({activeCaseTasks.filter((t) => t.is_completed).length}/
                {activeCaseTasks.length})
              </h3>
              {activeCaseTasks.length ? (
                <ul className="mt-2 divide-y divide-line rounded-lg border border-line bg-card px-3">
                  {activeCaseTasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-2 py-2 text-sm"
                    >
                      <span
                        className={task.is_completed ? "text-muted line-through" : "font-medium"}
                      >
                        {task.title}
                      </span>
                      <span className="shrink-0 font-mono text-xs text-muted">
                        {task.is_completed
                          ? "Done"
                          : task.due_date
                            ? `Due ${formatDate(task.due_date)}`
                            : "Open"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-muted">No checklist items added by the client.</p>
              )}
            </div>

            <div>
              <h3 className="font-display text-lg font-semibold">Shared PDFs &amp; Analyses</h3>
              {sharedDocError && (
                <p
                  role="alert"
                  className="mt-2 rounded-md border-l-2 border-bronze bg-wash p-2.5 text-sm font-bold text-ink"
                >
                  {sharedDocError}
                </p>
              )}
              {!activeCaseDocs.length ? (
                <p className="mt-2 rounded-lg bg-paper p-3 text-sm text-muted">
                  No PDFs uploaded for this shared case yet.
                </p>
              ) : (
                <div className="mt-2 grid gap-2">
                  {activeCaseDocs.map((doc) => {
                    const analysis = sharedAnalyses.find((a) => a.document_id === doc.id);
                    const expanded = expandedDocId === doc.id;
                    return (
                      <div key={doc.id} className="rounded-lg border border-line bg-card">
                        <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                          <button
                            type="button"
                            onClick={() => setExpandedDocId(expanded ? null : doc.id)}
                            aria-expanded={expanded}
                            className="flex min-h-10 min-w-0 flex-1 items-center gap-2 text-left text-sm font-bold break-all"
                          >
                            <Icon name="file" size={17} className="shrink-0 text-primary" />
                            <span className="min-w-0 flex-1">{doc.file_name}</span>
                            {analysis && (
                              <Badge tone={analysisStatusTone(analysis.status)}>
                                {analysis.status}
                              </Badge>
                            )}
                            <Icon name="chevron" size={16} className="shrink-0" />
                          </button>
                          <button
                            type="button"
                            disabled={signingDocId === doc.id}
                            onClick={() => void handleOpenSharedPdf(doc)}
                            className={`${secondary} px-3`}
                          >
                            <Icon name="eye" size={15} />
                            {signingDocId === doc.id ? "Opening…" : "View PDF"}
                          </button>
                        </div>

                        {signedLink && signedLink.docId === doc.id && (
                          <p className="border-t border-line bg-paper px-3 py-2 text-xs text-muted">
                            Signed link (expires in 5 min):{" "}
                            <a
                              href={signedLink.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-bold text-primary underline"
                            >
                              Open shared PDF
                            </a>
                          </p>
                        )}

                        {expanded && (
                          <div className="border-t border-line p-3 text-sm leading-6 text-muted">
                            {!analysis ? (
                              "No AI analysis generated for this document yet."
                            ) : analysis.status === "needs_ocr" ? (
                              <div className="rounded-md border border-marigold bg-honey p-2.5 text-ink">
                                <Badge tone="amber">needs_ocr</Badge>
                                <p className="mt-1">
                                  {analysis.plain_overview ||
                                    "Scanned or image-only PDF detected (needs_ocr)."}
                                </p>
                              </div>
                            ) : analysis.status === "failed" ? (
                              <p>
                                {analysis.plain_overview || "Analysis failed for this document."}
                              </p>
                            ) : (
                              <div className="grid gap-3">
                                <div>
                                  <strong className="block text-ink">
                                    Plain-Language Overview
                                  </strong>
                                  <p>{analysis.plain_overview}</p>
                                </div>
                                {analysis.parties_and_dates.length > 0 && (
                                  <ul className="grid gap-1.5">
                                    {analysis.parties_and_dates.map((fact, idx) => (
                                      <li
                                        key={`${fact.label}-${idx}`}
                                        className="border-l-2 border-line pl-2"
                                      >
                                        <strong className="text-ink">{fact.label}:</strong>{" "}
                                        {fact.value}{" "}
                                        <span className="font-mono text-xs">
                                          ({fact.source_reference})
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                {analysis.not_found_items.length > 0 && (
                                  <div className="rounded-md border border-dashed border-marigold bg-honey p-2.5 text-ink">
                                    <strong>Not Found:</strong>{" "}
                                    {analysis.not_found_items.join(", ")}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
