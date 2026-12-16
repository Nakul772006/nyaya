import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../lib/supabase";
import type {
  CaseDocument,
  CaseStatus,
  CaseTask,
  DocumentAnalysis,
  LegalCase,
  Profile,
} from "../lib/types";
import { LiveDocumentsPanel } from "./LiveDocumentsPanel";
import {
  ArchArt,
  Badge,
  DemoBadge,
  Dialog,
  Empty,
  Icon,
  Label,
  PanelHeading,
  Switch,
  eyebrow,
  field,
  formatDate,
  panel,
  primary,
  secondary,
} from "./ui";

interface BookedAdvocateOption {
  advocateId: string;
  fullName: string;
  status: "pending" | "accepted";
}

type CaseModalState = { kind: "new" } | { kind: "edit"; item: LegalCase } | null;

const shortRef = (id: string) => `CASE-${id.slice(0, 6).toUpperCase()}`;

export function LiveClientWorkspace({
  userId,
  onNotice,
  onNavigateToDirectory,
}: {
  userId: string;
  onNotice: (message: string) => void;
  onNavigateToDirectory?: () => void;
}) {
  const [cases, setCases] = useState<LegalCase[]>([]);
  const [tasks, setTasks] = useState<CaseTask[]>([]);
  const [documents, setDocuments] = useState<CaseDocument[]>([]);
  const [analyses, setAnalyses] = useState<DocumentAnalysis[]>([]);
  const [bookedAdvocates, setBookedAdvocates] = useState<BookedAdvocateOption[]>([]);
  const [sharingSaving, setSharingSaving] = useState(false);
  const [sharingError, setSharingError] = useState<string | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [modal, setModal] = useState<CaseModalState>(null);
  const [caseSaving, setCaseSaving] = useState(false);
  const [caseFormError, setCaseFormError] = useState<string | null>(null);

  const [taskSubmitting, setTaskSubmitting] = useState(false);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [taskError, setTaskError] = useState<string | null>(null);

  const fetchCasesAndTasks = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const [casesRes, tasksRes, docsRes, analysesRes, apptsRes] = await Promise.all([
      supabase
        .from("cases")
        .select("*")
        .eq("client_id", userId)
        .order("created_at", { ascending: false }),
      supabase.from("case_tasks").select("*").order("created_at", { ascending: true }),
      supabase.from("documents").select("*").order("created_at", { ascending: false }),
      supabase.from("document_analyses").select("*").order("created_at", { ascending: false }),
      supabase
        .from("appointments")
        .select(
          "advocate_id, status, advocate:profiles!appointments_advocate_id_fkey(id, full_name)",
        )
        .eq("client_id", userId)
        .in("status", ["pending", "accepted"])
        .order("created_at", { ascending: false }),
    ]);

    if (casesRes.error) {
      setLoadError(`Could not load your cases: ${casesRes.error.message}`);
      setLoading(false);
      return;
    }

    const secondaryErrors = [
      tasksRes.error ? `tasks (${tasksRes.error.message})` : null,
      docsRes.error ? `documents (${docsRes.error.message})` : null,
      analysesRes.error ? `analyses (${analysesRes.error.message})` : null,
      apptsRes.error ? `appointments (${apptsRes.error.message})` : null,
    ].filter(Boolean);

    if (secondaryErrors.length > 0) {
      setLoadError(`Partial load warning: ${secondaryErrors.join(", ")}`);
    }

    const advocateMap = new Map<string, BookedAdvocateOption>();
    for (const row of (apptsRes.data ?? []) as unknown as {
      advocate_id: string;
      status: "pending" | "accepted";
      advocate: Pick<Profile, "id" | "full_name"> | null;
    }[]) {
      const existing = advocateMap.get(row.advocate_id);
      if (!existing || (existing.status === "pending" && row.status === "accepted")) {
        advocateMap.set(row.advocate_id, {
          advocateId: row.advocate_id,
          fullName: row.advocate?.full_name?.trim() || "Booked Advocate",
          status: row.status,
        });
      }
    }

    const loadedCases = casesRes.data ?? [];
    setCases(loadedCases);
    setTasks(tasksRes.data ?? []);
    setDocuments(docsRes.data ?? []);
    setAnalyses(analysesRes.data ?? []);
    setBookedAdvocates([...advocateMap.values()]);
    setSelectedCaseId((prev) =>
      prev && loadedCases.some((item) => item.id === prev) ? prev : (loadedCases[0]?.id ?? null),
    );
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void fetchCasesAndTasks();
  }, [fetchCasesAndTasks]);

  const selectedCase = cases.find((item) => item.id === selectedCaseId) ?? cases[0] ?? null;
  const selectedTasks = selectedCase
    ? tasks.filter((task) => task.case_id === selectedCase.id)
    : [];
  const selectedDocuments = selectedCase
    ? documents.filter((doc) => doc.case_id === selectedCase.id)
    : [];
  const selectedAnalyses = selectedCase
    ? analyses.filter((item) => item.case_id === selectedCase.id)
    : [];

  const matchingCases = cases.filter((record) =>
    [
      record.title,
      record.court_or_district,
      record.cnr_number ?? "",
      record.next_hearing_note ?? "",
    ].some((value) => value.toLowerCase().includes(search.trim().toLowerCase())),
  );

  const openNewCaseModal = () => {
    setCaseFormError(null);
    setModal({ kind: "new" });
  };

  const openEditCaseModal = (item: LegalCase) => {
    setCaseFormError(null);
    setModal({ kind: "edit", item });
  };

  const closeCaseModal = () => {
    if (caseSaving) return;
    setCaseFormError(null);
    setModal(null);
  };

  const handleSaveCase = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCaseFormError(null);
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();

    const title = text("title");
    const courtOrDistrict = text("court");
    const cnrNumber = text("cnr") || null;
    const nextHearingNote = text("notes") || null;

    if (!title || !courtOrDistrict) {
      const input = event.currentTarget.elements.namedItem(
        !title ? "title" : "court",
      ) as HTMLInputElement;
      input.setCustomValidity("Enter a value, not just spaces.");
      input.reportValidity();
      return;
    }

    setCaseSaving(true);
    try {
      if (modal?.kind === "edit") {
        const status = (text("status") || modal.item.status) as CaseStatus;
        const { data: updated, error } = await supabase
          .from("cases")
          .update({
            title,
            court_or_district: courtOrDistrict,
            cnr_number: cnrNumber,
            next_hearing_note: nextHearingNote,
            status,
          })
          .eq("id", modal.item.id)
          .select("*")
          .single();

        if (error) {
          setCaseFormError(error.message);
          return;
        }

        setCases((current) => current.map((item) => (item.id === updated.id ? updated : item)));
        setModal(null);
        onNotice("Manual case details updated.");
      } else {
        const { data: created, error } = await supabase
          .from("cases")
          .insert({
            client_id: userId,
            title,
            court_or_district: courtOrDistrict,
            cnr_number: cnrNumber,
            next_hearing_note: nextHearingNote,
            status: "Active",
            is_demo: false,
          })
          .select("*")
          .single();

        if (error) {
          setCaseFormError(error.message);
          return;
        }

        setCases((current) => [created, ...current]);
        setSelectedCaseId(created.id);
        setModal(null);
        onNotice("Manual case added to your workspace.");
      }
    } finally {
      setCaseSaving(false);
    }
  };

  const handleAddTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCase) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get("task") ?? "").trim();
    const dueDate = String(data.get("due") ?? "").trim() || null;

    if (!title) return;

    setTaskError(null);
    setTaskSubmitting(true);
    try {
      const { data: created, error } = await supabase
        .from("case_tasks")
        .insert({
          case_id: selectedCase.id,
          created_by: userId,
          title,
          due_date: dueDate,
          is_completed: false,
        })
        .select("*")
        .single();

      if (error) {
        setTaskError(`Could not add task: ${error.message}`);
        return;
      }

      setTasks((current) => [...current, created]);
      form.reset();
    } finally {
      setTaskSubmitting(false);
    }
  };

  const handleToggleTask = async (task: CaseTask) => {
    setTaskError(null);
    setPendingTaskId(task.id);
    try {
      const { data: updated, error } = await supabase
        .from("case_tasks")
        .update({ is_completed: !task.is_completed })
        .eq("id", task.id)
        .select("*")
        .single();

      if (error) {
        setTaskError(`Could not update task: ${error.message}`);
        return;
      }

      setTasks((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } finally {
      setPendingTaskId(null);
    }
  };

  const handleDeleteTask = async (task: CaseTask) => {
    setTaskError(null);
    setPendingTaskId(task.id);
    try {
      const { error } = await supabase.from("case_tasks").delete().eq("id", task.id);

      if (error) {
        setTaskError(`Could not delete task: ${error.message}`);
        return;
      }

      setTasks((current) => current.filter((item) => item.id !== task.id));
    } finally {
      setPendingTaskId(null);
    }
  };

  const handleUpdateSharing = async (
    targetCase: LegalCase,
    nextShared: boolean,
    nextAdvocateId: string | null,
  ) => {
    setSharingError(null);
    setSharingSaving(true);
    try {
      const { data: updated, error: updateError } = await supabase
        .from("cases")
        .update({
          is_shared: nextShared,
          shared_advocate_id: nextShared ? nextAdvocateId : null,
        })
        .eq("id", targetCase.id)
        .eq("client_id", userId)
        .select("*")
        .single();

      if (updateError || !updated) {
        setSharingError(
          `Could not update case sharing: ${updateError?.message ?? "unknown error"}`,
        );
        return;
      }

      setCases((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      const sharedAdv = bookedAdvocates.find((a) => a.advocateId === updated.shared_advocate_id);
      onNotice(
        updated.is_shared && sharedAdv
          ? `Case shared with Adv. ${sharedAdv.fullName}.`
          : updated.is_shared
            ? "Case sharing enabled."
            : "Case sharing turned off. Access is private to you.",
      );
    } finally {
      setSharingSaving(false);
    }
  };

  const sharedAdvocateOption = selectedCase?.shared_advocate_id
    ? bookedAdvocates.find((item) => item.advocateId === selectedCase.shared_advocate_id)
    : undefined;
  const isActivelyShared = Boolean(selectedCase?.is_shared && selectedCase?.shared_advocate_id);
  const canToggleSharing = bookedAdvocates.length > 0 || isActivelyShared;

  return (
    <section aria-labelledby="client-workspace-title">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            id="client-workspace-title"
            className="font-display text-[clamp(2.4rem,4.2vw,4.45rem)] leading-none font-medium tracking-[-.045em]"
          >
            Client workspace
          </h1>
          <p className="mt-2 text-sm text-muted">
            Organise your manual case entries and preparation checklists in one private workspace.
          </p>
        </div>
        <p className={`${eyebrow} flex items-center gap-2 text-ember`}>
          <span className="size-2 rotate-45 bg-flame" /> Personal case files
        </p>
      </div>

      {loadError && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border-l-4 border-bronze bg-wash p-4 text-sm text-ink"
        >
          <span className="flex items-start gap-2">
            <Icon name="info" size={17} className="mt-0.5 shrink-0 text-ember" />
            <span>{loadError}</span>
          </span>
          <button type="button" onClick={() => void fetchCasesAndTasks()} className={secondary}>
            Retry
          </button>
        </div>
      )}

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)]">
        <aside
          aria-label="Manual case list"
          className="min-w-0 rounded-xl border-[1.5px] border-line bg-sand p-4 sm:p-5"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold">
              My cases{" "}
              <span className="ml-1 inline-flex rounded-md bg-card px-1.5 py-0.5 align-middle font-mono text-xs text-muted">
                {cases.length.toString().padStart(2, "0")}
              </span>
            </h2>
            <button type="button" onClick={openNewCaseModal} className={`${primary} px-2.5`}>
              <Icon name="plus" size={16} />
              New Case
            </button>
          </div>

          <label className="relative mb-4 block">
            <Icon
              name="search"
              size={17}
              className="pointer-events-none absolute top-3.5 left-3 text-muted"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search manual cases"
              placeholder="Search cases…"
              className={`${field} pl-9`}
            />
          </label>

          {loading ? (
            <div role="status" className="grid gap-2.5">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="h-28 animate-pulse rounded-xl border border-line bg-card/80 p-3.5"
                />
              ))}
              <span className="sr-only">Loading your cases…</span>
            </div>
          ) : (
            <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              {matchingCases.map((record) => (
                <li key={record.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCaseId(record.id);
                      setTaskError(null);
                      onNotice("");
                    }}
                    aria-pressed={selectedCase?.id === record.id}
                    className={`grid h-full w-full gap-1.5 rounded-xl border border-l-[3px] p-3.5 text-left shadow-tactile ${
                      selectedCase?.id === record.id
                        ? "border-bronze/65 border-l-bronze bg-card"
                        : "border-line bg-card hover:bg-paper"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2 font-mono text-sm text-muted">
                      <span>{shortRef(record.id)}</span>
                      <Icon name="folder" size={16} className="shrink-0 text-ink" />
                    </span>
                    <span className="font-display text-lg leading-tight font-semibold [overflow-wrap:anywhere]">
                      {record.title}
                    </span>
                    <span className="text-sm text-muted [overflow-wrap:anywhere]">
                      {record.court_or_district}
                    </span>
                    {record.cnr_number && (
                      <span className="font-mono text-sm text-muted [overflow-wrap:anywhere]">
                        CNR: {record.cnr_number}
                      </span>
                    )}
                    {record.next_hearing_note && (
                      <span className="flex items-start gap-1.5 text-sm text-muted">
                        <Icon name="file" size={15} className="mt-0.5 shrink-0" />
                        <span className="line-clamp-2 [overflow-wrap:anywhere]">
                          {record.next_hearing_note}
                        </span>
                      </span>
                    )}
                    <span className="mt-1 flex flex-wrap items-center gap-2">
                      <Badge>Manual Entry</Badge>
                      {record.is_shared && <Badge tone="green">Shared</Badge>}
                      {record.is_demo && <Badge tone="amber">Demo Seed</Badge>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!loading && cases.length > 0 && !matchingCases.length && (
            <div className="rounded-lg bg-paper p-3 text-sm text-muted">
              No matching cases.{" "}
              <button
                type="button"
                onClick={() => setSearch("")}
                className="min-h-11 font-bold text-primary underline"
              >
                Clear search
              </button>
            </div>
          )}

          {!loading && cases.length === 0 && (
            <div className="rounded-lg bg-paper p-3 text-sm text-muted">
              No manual cases yet. Use <strong>New Case</strong> above to start your first file.
            </div>
          )}

          <div className="mt-4 flex gap-2 rounded-xl border border-line bg-paper p-3 text-sm leading-5 text-muted">
            <Icon name="info" size={17} className="mt-0.5 shrink-0 text-primary" />
            <span>
              <strong className="block text-ink">Manual records only</strong>
              Dates and notes are entered by you. NYAYA does not sync with court systems.
            </span>
          </div>
        </aside>

        <div className="min-w-0">
          {loading ? (
            <div className={`${panel} p-6`}>
              <p className="text-sm text-muted">Loading case workspace…</p>
            </div>
          ) : !selectedCase ? (
            <Empty
              icon="folder"
              title="No cases in your workspace yet"
              description="Add a manual case record to track court/district details, hearing notes, and your preparation checklist. NYAYA never syncs with live court systems."
              action={
                <button type="button" onClick={openNewCaseModal} className={primary}>
                  <Icon name="plus" size={16} />
                  Create your first case
                </button>
              }
            />
          ) : (
            <>
              <section
                aria-label="Selected case"
                className="relative isolate mb-4 overflow-hidden rounded-xl border-l-4 border-flame bg-ink p-4 text-card shadow-tactile sm:px-6 sm:py-5"
              >
                <ArchArt className="right-2 -bottom-36 hidden w-80 opacity-65 sm:block" />
                <div className="relative flex flex-wrap items-end justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-gold-light/60 px-2.5 py-1 text-xs font-bold text-gold-light">
                        Manual Entry
                      </span>
                      <span className="font-mono text-sm text-card">
                        {shortRef(selectedCase.id)}
                      </span>
                      {selectedCase.is_demo && <DemoBadge label="Demo Seed Record" />}
                    </div>
                    <h2 className="font-display text-[clamp(1.75rem,3.3vw,3.3rem)] leading-tight font-medium tracking-[-.035em] [overflow-wrap:anywhere]">
                      {selectedCase.title}
                    </h2>
                    <p className="mt-1 flex items-start gap-1.5 text-sm text-on-navy">
                      <Icon name="pin" size={15} className="mt-0.5 shrink-0" />
                      <span className="[overflow-wrap:anywhere]">
                        {selectedCase.court_or_district}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditCaseModal(selectedCase)}
                    className={`${secondary} px-3 focus-visible:outline-gold-light`}
                  >
                    Edit details
                  </button>
                </div>
              </section>

              <section
                aria-label="Case sharing"
                className={`${panel} mb-4 grid gap-2 border-l-4 px-4 py-3 ${
                  isActivelyShared ? "border-l-teal-civic bg-mint" : "border-l-marigold bg-sand"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      name={isActivelyShared ? "people" : "shield"}
                      size={20}
                      className="shrink-0 text-teal-deep"
                    />
                    <div>
                      <p className="text-sm font-bold">Share Case with Booked Advocate</p>
                      <p
                        role="status"
                        className={`text-sm ${isActivelyShared ? "text-teal-deep" : "text-muted"}`}
                      >
                        {isActivelyShared
                          ? `Access: You and ${sharedAdvocateOption ? `Adv. ${sharedAdvocateOption.fullName}` : "your selected booked advocate"}`
                          : "Access: Only you (private)"}
                      </p>
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    {isActivelyShared && bookedAdvocates.length > 1 && (
                      <select
                        aria-label="Booked advocate"
                        disabled={sharingSaving}
                        className={`${field} w-auto max-w-full`}
                        value={selectedCase.shared_advocate_id ?? ""}
                        onChange={(event) => {
                          if (event.target.value) {
                            void handleUpdateSharing(selectedCase, true, event.target.value);
                          }
                        }}
                      >
                        {bookedAdvocates.map((adv) => (
                          <option key={adv.advocateId} value={adv.advocateId}>
                            Adv. {adv.fullName} ({adv.status})
                          </option>
                        ))}
                      </select>
                    )}
                    {canToggleSharing ? (
                      <Switch
                        label="Share Case with Booked Advocate"
                        checked={isActivelyShared}
                        onClick={() => {
                          if (sharingSaving) return;
                          const targetAdvocateId = isActivelyShared
                            ? null
                            : (bookedAdvocates[0]?.advocateId ?? null);
                          if (!isActivelyShared && !targetAdvocateId) return;
                          void handleUpdateSharing(
                            selectedCase,
                            !isActivelyShared,
                            targetAdvocateId,
                          );
                        }}
                      />
                    ) : onNavigateToDirectory ? (
                      <button
                        type="button"
                        onClick={onNavigateToDirectory}
                        className="min-h-11 text-left text-sm font-bold text-primary underline"
                      >
                        Book an advocate to enable sharing
                      </button>
                    ) : (
                      <Badge>Private</Badge>
                    )}
                  </div>
                </div>
                {sharingError && (
                  <p role="alert" className="text-sm font-bold text-ink">
                    {sharingError}
                  </p>
                )}
              </section>

              <div className="grid min-w-0 items-start gap-4 min-[1180px]:grid-cols-[minmax(0,.95fr)_minmax(0,1.05fr)]">
                <div className="grid min-w-0 gap-4">
                  <section className={`${panel} border-t-2 border-t-bronze p-4 sm:p-5`}>
                    <PanelHeading
                      icon="list"
                      title="Preparation checklist"
                      extra={
                        <Badge tone="green">
                          {selectedTasks.filter((task) => task.is_completed).length} /{" "}
                          {selectedTasks.length} done
                        </Badge>
                      }
                    />

                    {taskError && (
                      <p
                        role="alert"
                        className="mt-3 rounded-md border-l-2 border-bronze bg-wash p-2.5 text-sm font-bold text-ink"
                      >
                        {taskError}
                      </p>
                    )}

                    {selectedTasks.length ? (
                      <ul className="mt-3 divide-y divide-line">
                        {selectedTasks.map((task) => {
                          const busy = pendingTaskId === task.id;
                          return (
                            <li key={task.id} className="flex min-w-0 items-center gap-1">
                              <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-1.5 text-sm">
                                <input
                                  type="checkbox"
                                  checked={task.is_completed}
                                  disabled={busy}
                                  onChange={() => void handleToggleTask(task)}
                                  className="peer sr-only"
                                />
                                <span
                                  aria-hidden="true"
                                  className={`grid size-5 shrink-0 place-items-center rounded-md border-[1.5px] border-control peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-bronze-dark ${
                                    task.is_completed ? "border-ink bg-ink text-card" : "bg-card"
                                  }`}
                                >
                                  {task.is_completed && <Icon name="check" size={15} />}
                                </span>
                                <span className="min-w-0 [overflow-wrap:anywhere]">
                                  <span
                                    className={
                                      task.is_completed ? "text-muted line-through" : "font-bold"
                                    }
                                  >
                                    {task.title}
                                  </span>
                                  {task.due_date && (
                                    <span className="mt-1 block w-fit rounded-full bg-gold-wash px-2 py-0.5 font-mono text-xs font-semibold text-bronze-dark">
                                      Due {formatDate(task.due_date)}
                                    </span>
                                  )}
                                </span>
                              </label>
                              <button
                                type="button"
                                disabled={busy}
                                aria-label={`Delete task: ${task.title}`}
                                onClick={() => void handleDeleteTask(task)}
                                className="grid size-11 shrink-0 place-items-center rounded-md text-muted hover:bg-sand hover:text-ink disabled:opacity-50"
                              >
                                <Icon name="trash" size={16} />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="mt-3 text-sm text-muted">
                        No preparation tasks yet. Add your first item below.
                      </p>
                    )}

                    <form
                      key={selectedCase.id}
                      onSubmit={(event) => void handleAddTask(event)}
                      className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-t border-line pt-3"
                    >
                      <label className="col-span-2">
                        <span className="sr-only">New checklist item</span>
                        <input
                          name="task"
                          placeholder="Add a checklist item…"
                          maxLength={180}
                          className={field}
                          required
                        />
                      </label>
                      <Label label="Due date (optional)">
                        <input name="due" type="date" className={field} />
                      </Label>
                      <button
                        className={`${primary} self-end`}
                        type="submit"
                        disabled={taskSubmitting}
                      >
                        <Icon name="plus" size={16} />
                        {taskSubmitting ? "Adding…" : "Add item"}
                      </button>
                    </form>
                  </section>

                  <section className={`${panel} min-w-0 border-t-4 border-t-marigold p-4 sm:p-5`}>
                    <PanelHeading icon="folder" title="Case overview" />
                    <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
                      <div className="min-w-0">
                        <dt className="text-muted">Court / district</dt>
                        <dd className="mt-0.5 font-bold [overflow-wrap:anywhere]">
                          {selectedCase.court_or_district}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-muted">CNR number</dt>
                        <dd className="mt-0.5 font-mono font-semibold [overflow-wrap:anywhere]">
                          {selectedCase.cnr_number || "Not entered"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Created</dt>
                        <dd className="mt-0.5 w-fit rounded-md bg-gold-wash px-1.5 py-0.5 font-mono font-semibold text-bronze-dark">
                          {formatDate(selectedCase.created_at)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Case status</dt>
                        <dd className="mt-0.5 font-bold">{selectedCase.status}</dd>
                      </div>
                      <div className="col-span-2 min-w-0">
                        <dt className="text-muted">Next hearing / preparation note</dt>
                        <dd className="mt-0.5 font-bold whitespace-pre-wrap [overflow-wrap:anywhere]">
                          {selectedCase.next_hearing_note || "No note entered."}
                        </dd>
                      </div>
                    </dl>
                  </section>
                </div>

                <LiveDocumentsPanel
                  userId={userId}
                  selectedCase={selectedCase}
                  documents={selectedDocuments}
                  analyses={selectedAnalyses}
                  caseTasks={selectedTasks}
                  onDocumentAdded={(doc) => setDocuments((current) => [doc, ...current])}
                  onDocumentDeleted={(docId) => {
                    setDocuments((current) => current.filter((doc) => doc.id !== docId));
                    setAnalyses((current) => current.filter((item) => item.document_id !== docId));
                  }}
                  onAnalysisSaved={(saved) =>
                    setAnalyses((current) => [
                      saved,
                      ...current.filter((item) => item.document_id !== saved.document_id),
                    ])
                  }
                  onTaskAdded={(task) => setTasks((current) => [...current, task])}
                  onNotice={onNotice}
                />
              </div>
            </>
          )}
        </div>
      </div>

      {modal && (
        <Dialog
          title={modal.kind === "edit" ? "Edit manual case" : "New Case"}
          close={closeCaseModal}
        >
          <form onSubmit={(event) => void handleSaveCase(event)} className="grid gap-4">
            <p className="text-sm text-muted">
              Manual records are entered and maintained by you and are not linked to live court
              systems.
            </p>
            {caseFormError && (
              <p
                role="alert"
                className="rounded-md border-l-4 border-bronze bg-wash p-2.5 text-sm font-bold text-ink"
              >
                {caseFormError}
              </p>
            )}
            <Label label="Title">
              <input
                name="title"
                className={field}
                defaultValue={modal.kind === "edit" ? modal.item.title : ""}
                maxLength={110}
                required
                onChange={(event) => event.target.setCustomValidity("")}
              />
            </Label>
            <Label label="Court / District">
              <input
                name="court"
                className={field}
                defaultValue={modal.kind === "edit" ? modal.item.court_or_district : ""}
                maxLength={110}
                required
                onChange={(event) => event.target.setCustomValidity("")}
              />
            </Label>
            <Label label="CNR number (optional)">
              <input
                name="cnr"
                className={field}
                maxLength={32}
                defaultValue={modal.kind === "edit" ? (modal.item.cnr_number ?? "") : ""}
              />
            </Label>
            <Label label="Next hearing / preparation note (optional)">
              <textarea
                name="notes"
                className={`${field} py-2`}
                rows={3}
                maxLength={420}
                defaultValue={modal.kind === "edit" ? (modal.item.next_hearing_note ?? "") : ""}
              />
            </Label>
            {modal.kind === "edit" && (
              <Label label="Case status">
                <select name="status" defaultValue={modal.item.status} className={field}>
                  <option value="Active">Active</option>
                  <option value="In review">In review</option>
                  <option value="Closed">Closed</option>
                </select>
              </Label>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={caseSaving}
                className={secondary}
                onClick={closeCaseModal}
              >
                Cancel
              </button>
              <button type="submit" disabled={caseSaving} className={primary}>
                {caseSaving ? "Saving…" : "Save case"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
