import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { AuthMode } from "./AuthCard";
import {
  ArchArt,
  Badge,
  Brand,
  DemoBadge,
  Dialog,
  Empty,
  Icon,
  Label,
  PanelHeading,
  PortalHero,
  Switch,
  avatarText,
  btn,
  eyebrow,
  field,
  formatDate,
  panel,
  primary,
  secondary,
  splitTags,
  tagline,
} from "./ui";
import type { IconName } from "./ui";

export type DemoRole = "Client" | "Advocate" | "Admin";
type DemoView = "cases" | "find" | "slots" | "shared" | "approvals";

interface SourceExcerpt {
  label: string;
  value: string;
  reference: string;
  quote: string;
}
interface GroundedSummary {
  overview: string;
  facts: SourceExcerpt[];
  takeaways: string[];
  suggestions: string[];
  absent: string;
}
interface DemoCaseDocument {
  id: string;
  name: string;
  size: number;
  summary?: GroundedSummary;
  needsOcr?: boolean;
}
interface DemoCaseTask {
  id: string;
  title: string;
  due?: string;
  done: boolean;
  source?: string;
}
interface DemoCaseRecord {
  id: number;
  title: string;
  reference: string;
  court: string;
  type?: string;
  date: string;
  status: "Active" | "In review" | "Closed";
  cnr?: string;
  nextDate?: string;
  notes?: string;
  documents: DemoCaseDocument[];
  tasks: DemoCaseTask[];
  sharedBookingId?: number;
}
interface DemoAdvocate {
  id: number;
  name: string;
  district: string;
  practice: string;
  languages: string;
  enrolment: string;
  availability: string;
  status: "Pending" | "Approved" | "Rejected";
}
interface DemoTimeSlot {
  id: string;
  advocateId: number;
  date: string;
  start: string;
  end: string;
}
interface DemoBooking {
  id: number;
  advocateId: number;
  slotId: string;
  client: string;
  date: string;
  start: string;
  end: string;
  status: "Pending" | "Accepted" | "Declined";
  caseId?: number;
  notes?: string;
}
type ModalState =
  | { kind: "new" }
  | { kind: "edit"; id: number }
  | { kind: "case"; id: number }
  | { kind: "book"; id: number; slotId?: string }
  | { kind: "slot" };

export const demoRoles: DemoRole[] = ["Client", "Advocate", "Admin"];
const nav: Record<DemoRole, { id: DemoView; label: string; icon: IconName }[]> = {
  Client: [
    { id: "cases", label: "My Cases & PDFs", icon: "folder" },
    { id: "find", label: "Find Advocates & Book", icon: "people" },
  ],
  Advocate: [
    { id: "slots", label: "Slots & Bookings", icon: "calendar" },
    { id: "shared", label: "Shared Cases", icon: "folder" },
  ],
  Admin: [{ id: "approvals", label: "Advocate Approvals", icon: "shield" }],
};

const relativeDate = (days = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return [
    date.getFullYear(),
    `${date.getMonth() + 1}`.padStart(2, "0"),
    `${date.getDate()}`.padStart(2, "0"),
  ].join("-");
};

const noticeSummary: GroundedSummary = {
  overview:
    "Aditi Sharma asks her former landlord, Ramesh Iyer, to return a ₹45,000 security deposit. The notice requests payment within 15 days of receipt.",
  facts: [
    {
      label: "Sender",
      value: "Aditi Sharma (tenant)",
      reference: "p. 1 · Header",
      quote: "From: Aditi Sharma, former tenant.",
    },
    {
      label: "Recipient",
      value: "Ramesh Iyer (landlord)",
      reference: "p. 1 · Header",
      quote: "To: Ramesh Iyer, landlord.",
    },
    {
      label: "Notice date",
      value: formatDate(relativeDate(-12)),
      reference: "p. 1 · Header",
      quote: `Date: ${formatDate(relativeDate(-12))}.`,
    },
    {
      label: "Deposit & response window",
      value: "₹45,000 · 15 days from receipt",
      reference: "p. 2 · § 4",
      quote:
        "Please return the security deposit of ₹45,000 within 15 days of receipt of this notice.",
    },
  ],
  takeaways: ["The 15-day period is a request in the notice, not a court deadline (p. 2 · § 4)."],
  suggestions: [
    "Locate proof of delivery for the legal notice.",
    "Gather proof of the ₹45,000 deposit payment.",
  ],
  absent:
    "The notice does not provide a CNR number, a court hearing date, or a confirmed date of delivery.",
};

const initialCases: DemoCaseRecord[] = [
  {
    id: 1,
    title: "Tenancy Deposit Dispute",
    reference: "NYA-001",
    court: "City Civil Court, Bengaluru",
    type: "Civil · Tenancy",
    date: relativeDate(-6),
    nextDate: relativeDate(9),
    notes: "Bring the rental agreement and deposit receipt for the next listing.",
    status: "Active",
    sharedBookingId: 1,
    documents: [
      { id: "notice", name: "tenancy-legal-notice.pdf", size: 246784, summary: noticeSummary },
    ],
    tasks: [
      { id: "rent", title: "Collect rental agreement", done: true },
      {
        id: "deposit",
        title: "Find the deposit payment receipt",
        due: relativeDate(3),
        done: false,
      },
      {
        id: "timeline",
        title: "Write a short move-out timeline",
        due: relativeDate(6),
        done: false,
      },
    ],
  },
  {
    id: 2,
    title: "Consumer Warranty Claim",
    reference: "NYA-002",
    court: "District Consumer Commission, Pune",
    type: "Consumer · Warranty",
    status: "In review",
    cnr: "MHPU000012342026",
    date: relativeDate(-10),
    nextDate: relativeDate(14),
    notes: "Keep the repair ticket and purchase invoice together.",
    documents: [{ id: "warranty", name: "warranty-card-scan.pdf", size: 512420, needsOcr: true }],
    tasks: [{ id: "invoice", title: "Locate the original purchase invoice", done: false }],
  },
  {
    id: 3,
    title: "Mysuru Boundary Notice",
    reference: "NYA-003",
    court: "Mysuru District",
    type: "Civil · Property",
    date: relativeDate(-17),
    notes: "No hearing scheduled. Keep a copy of the boundary notice.",
    status: "Active",
    documents: [],
    tasks: [],
  },
];

const initialAdvocates: DemoAdvocate[] = [
  {
    id: 1,
    name: "Meera Rao",
    district: "Bengaluru Urban",
    practice: "Civil, Tenancy & Property",
    languages: "Kannada, English, Hindi",
    enrolment: "KAR/1184/2015 (demo)",
    availability: "Weekday consultations",
    status: "Approved",
  },
  {
    id: 2,
    name: "Arjun Deshmukh",
    district: "Pune",
    practice: "Consumer & Civil",
    languages: "Marathi, Hindi, English",
    enrolment: "MAH/2047/2017 (demo)",
    availability: "Weekday consultations",
    status: "Approved",
  },
  {
    id: 3,
    name: "Farah Khan",
    district: "Hyderabad",
    practice: "Family & Civil",
    languages: "Telugu, Urdu, English",
    enrolment: "TS/0912/2019 (demo)",
    availability: "Weekday afternoons",
    status: "Pending",
  },
  {
    id: 4,
    name: "Nandini Menon",
    district: "Ernakulam",
    practice: "Family, Property & Mediation",
    languages: "Malayalam, English",
    enrolment: "KER/0835/2016 (demo)",
    availability: "Morning consultations",
    status: "Approved",
  },
  {
    id: 5,
    name: "Vikram Singh",
    district: "Jaipur",
    practice: "Consumer & Employment",
    languages: "Hindi, English",
    enrolment: "RAJ/0714/2021 (demo)",
    availability: "Weekday evenings",
    status: "Pending",
  },
  {
    id: 6,
    name: "Ritika Sen",
    district: "Kolkata",
    practice: "Civil & Consumer",
    languages: "Bengali, English",
    enrolment: "WB/0362/2022 (demo)",
    availability: "By appointment",
    status: "Rejected",
  },
];

const initialSlots: DemoTimeSlot[] = [
  { id: "m1", advocateId: 1, date: relativeDate(3), start: "10:00", end: "10:30" },
  { id: "m2", advocateId: 1, date: relativeDate(3), start: "11:30", end: "12:00" },
  { id: "m3", advocateId: 1, date: relativeDate(5), start: "15:00", end: "15:30" },
  { id: "m4", advocateId: 1, date: relativeDate(6), start: "16:00", end: "16:30" },
  { id: "a1", advocateId: 2, date: relativeDate(2), start: "14:00", end: "14:30" },
  { id: "a2", advocateId: 2, date: relativeDate(5), start: "10:00", end: "10:30" },
  { id: "a3", advocateId: 2, date: relativeDate(7), start: "11:30", end: "12:00" },
  { id: "n1", advocateId: 4, date: relativeDate(2), start: "09:30", end: "10:00" },
  { id: "n2", advocateId: 4, date: relativeDate(4), start: "11:00", end: "11:30" },
];

const initialBookings: DemoBooking[] = [
  {
    id: 1,
    advocateId: 1,
    slotId: "m1",
    client: "Aditi Sharma",
    date: relativeDate(3),
    start: "10:00",
    end: "10:30",
    caseId: 1,
    notes: "I’d like to discuss the deposit notice and what to bring.",
    status: "Accepted",
  },
  {
    id: 2,
    advocateId: 1,
    slotId: "m2",
    client: "Aditi Sharma",
    date: relativeDate(3),
    start: "11:30",
    end: "12:00",
    notes: "General consultation about organising tenancy documents.",
    status: "Pending",
  },
  {
    id: 3,
    advocateId: 2,
    slotId: "a1",
    client: "Aditi Sharma",
    date: relativeDate(2),
    start: "14:00",
    end: "14:30",
    caseId: 2,
    status: "Declined",
  },
];

const slotLabel = (slot: Pick<DemoTimeSlot, "date" | "start" | "end">) =>
  `${formatDate(slot.date)} · ${slot.start}–${slot.end} IST`;
const shortDate = (date: string) =>
  new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(
    new Date(`${date}T12:00:00`),
  );
const nowInIndia = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
const isUpcoming = (slot: Pick<DemoTimeSlot, "date" | "start">) =>
  `${slot.date} ${slot.start}` > nowInIndia();
const statusTone = (status: DemoBooking["status"] | DemoAdvocate["status"]) =>
  status === "Pending" ? "amber" : status === "Accepted" || status === "Approved" ? "green" : "red";

function CaseSidebar({
  records,
  selected,
  select,
  add,
  sharedBy,
}: {
  records: DemoCaseRecord[];
  selected: number;
  select: (id: number) => void;
  add: () => void;
  sharedBy: (record: DemoCaseRecord) => DemoAdvocate | undefined;
}) {
  const [search, setSearch] = useState("");
  const matching = records.filter((record) =>
    [record.title, record.court, record.cnr ?? "", record.notes ?? ""].some((value) =>
      value.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );
  return (
    <aside
      aria-label="Manual case list"
      className="min-w-0 rounded-xl border-[1.5px] border-line bg-sand p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold">
          My cases{" "}
          <span className="ml-1 inline-flex rounded-md bg-card px-1.5 py-0.5 align-middle font-mono text-xs text-muted">
            {records.length.toString().padStart(2, "0")}
          </span>
        </h2>
        <button onClick={add} className={`${primary} px-2.5`}>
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
      <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
        {matching.map((record) => {
          const shared = sharedBy(record);
          return (
            <li key={record.id} className="min-w-0">
              <button
                onClick={() => select(record.id)}
                aria-pressed={selected === record.id}
                className={`grid h-full w-full gap-1.5 rounded-xl border border-l-[3px] p-3.5 text-left shadow-tactile ${selected === record.id ? "border-bronze/65 border-l-bronze bg-card" : "border-line bg-card hover:bg-paper"}`}
              >
                <span className="flex items-center justify-between gap-2 font-mono text-sm text-muted">
                  <span>{record.reference}</span>
                  <Icon name="folder" size={16} className="shrink-0 text-ink" />
                </span>
                <span className="font-display text-lg leading-tight font-semibold [overflow-wrap:anywhere]">
                  {record.title}
                </span>
                <span className="text-sm text-muted [overflow-wrap:anywhere]">{record.court}</span>
                {record.cnr && (
                  <span className="font-mono text-sm text-muted [overflow-wrap:anywhere]">
                    CNR: {record.cnr}
                  </span>
                )}
                {(record.nextDate || record.notes) && (
                  <span className="flex items-start gap-1.5 text-sm text-muted">
                    <Icon
                      name={record.nextDate ? "calendar" : "file"}
                      size={15}
                      className="mt-0.5 shrink-0"
                    />
                    <span className={record.nextDate ? "font-mono" : "[overflow-wrap:anywhere]"}>
                      {record.nextDate ? `Next: ${formatDate(record.nextDate)}` : record.notes}
                    </span>
                  </span>
                )}
                <span className="mt-1 flex flex-wrap items-center gap-2">
                  <Badge>Manual Entry</Badge>
                  {shared && <Badge tone="green">Shared</Badge>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {!matching.length && (
        <div className="rounded-lg bg-paper p-3 text-sm text-muted">
          No matching cases.{" "}
          <button
            onClick={() => setSearch("")}
            className="min-h-11 font-bold text-primary underline"
          >
            Clear search
          </button>
        </div>
      )}
      <div className="mt-4 flex gap-2 rounded-xl border border-line bg-paper p-3 text-sm leading-5 text-muted">
        <Icon name="info" size={17} className="mt-0.5 shrink-0 text-primary" />
        <span>
          <strong className="block text-ink">Manual records only</strong>Dates and notes are entered
          by you. NYAYA does not sync with court systems.
        </span>
      </div>
    </aside>
  );
}

function Checklist({
  record,
  update,
}: {
  record: DemoCaseRecord;
  update: (fn: (record: DemoCaseRecord) => DemoCaseRecord) => void;
}) {
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const title = String(data.get("task") ?? "").trim();
    if (!title) return;
    const item = {
      id: crypto.randomUUID(),
      title,
      due: String(data.get("due") ?? "") || undefined,
      done: false,
    };
    update((current) => ({ ...current, tasks: [...current.tasks, item] }));
    form.reset();
  };
  return (
    <section className={`${panel} border-t-2 border-t-bronze p-4 sm:p-5`}>
      <PanelHeading
        icon="list"
        title="Preparation checklist"
        extra={
          <Badge tone="green">
            {record.tasks.filter((task) => task.done).length} / {record.tasks.length} done
          </Badge>
        }
      />
      {record.tasks.length ? (
        <ul className="mt-3 divide-y divide-line">
          {record.tasks.map((task) => (
            <li key={task.id} className="flex min-w-0 items-center gap-1">
              <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() =>
                    update((current) => ({
                      ...current,
                      tasks: current.tasks.map((item) =>
                        item.id === task.id ? { ...item, done: !item.done } : item,
                      ),
                    }))
                  }
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`grid size-5 shrink-0 place-items-center rounded-md border-[1.5px] border-control peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-bronze-dark ${task.done ? "border-ink bg-ink text-card" : "bg-card"}`}
                >
                  {task.done && <Icon name="check" size={15} />}
                </span>
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className={task.done ? "text-muted line-through" : "font-bold"}>
                    {task.title}
                  </span>
                  {task.due && (
                    <span className="mt-1 block w-fit rounded-full bg-gold-wash px-2 py-0.5 font-mono text-xs font-semibold text-bronze-dark">
                      Due {formatDate(task.due)}
                    </span>
                  )}
                </span>
              </label>
              <button
                type="button"
                aria-label={`Delete task: ${task.title}`}
                onClick={() =>
                  update((current) => ({
                    ...current,
                    tasks: current.tasks.filter((item) => item.id !== task.id),
                  }))
                }
                className="grid size-11 shrink-0 place-items-center rounded-md text-muted hover:bg-sand hover:text-ink"
              >
                <Icon name="trash" size={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted">
          No preparation tasks yet. Add your first item below.
        </p>
      )}
      <form
        onSubmit={add}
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
        <button className={`${primary} self-end`} type="submit">
          <Icon name="plus" size={16} />
          Add item
        </button>
      </form>
    </section>
  );
}

function Documents({
  record,
  update,
}: {
  record: DemoCaseRecord;
  update: (fn: (record: DemoCaseRecord) => DemoCaseRecord) => void;
}) {
  const [selection, setSelection] = useState(record.documents[0]?.id ?? "");
  const [previewOcr, setPreviewOcr] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const selected = record.documents.find((item) => item.id === selection);
  const preview = selected
    ? `private/cases/${record.reference.toLowerCase()}/${selected.id.slice(0, 8)}-${encodeURIComponent(selected.name)}`
    : "";
  const addFile = (file?: File) => {
    if (!file) return;
    if (
      !/\.pdf$/i.test(file.name) ||
      (file.type && file.type !== "application/pdf") ||
      !file.size
    ) {
      setError("Choose a non-empty PDF file.");
      return;
    }
    const doc = { id: crypto.randomUUID(), name: file.name, size: file.size };
    update((current) => ({ ...current, documents: [...current.documents, doc] }));
    setSelection(doc.id);
    setError("");
    setPreviewOcr(false);
  };
  const scanned = Boolean(selected?.needsOcr || previewOcr);
  return (
    <section className={`${panel} min-w-0 border-t-4 border-t-ink p-4 sm:p-5`}>
      <PanelHeading
        icon="file"
        title="Grounded PDF intelligence"
        extra={
          <Badge>
            {record.documents.length} {record.documents.length === 1 ? "PDF" : "PDFs"}
          </Badge>
        }
      />
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          addFile(event.dataTransfer.files[0]);
        }}
        className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl border-[1.5px] border-dashed p-3.5 ${dragging ? "border-bronze-dark bg-gold-wash" : "border-control bg-wash"}`}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-card text-primary">
          <Icon name="upload" size={19} />
        </span>
        <div className="min-w-[115px] flex-1">
          <p className="text-sm font-bold">Drop a PDF here</p>
          <p className="text-sm text-muted">File preview only · no upload</p>
        </div>
        <label className={`${secondary} cursor-pointer px-3`}>
          Choose PDF
          <input
            type="file"
            accept=".pdf,application/pdf"
            hidden
            onChange={(event) => {
              addFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
      </div>
      {error && (
        <p
          role="alert"
          className="mt-2 rounded-md border-l-2 border-bronze bg-wash p-2 text-sm font-bold text-ink"
        >
          {error}
        </p>
      )}
      {record.documents.length > 1 && (
        <div className="mt-3">
          <Label label="Selected PDF">
            <select
              value={selection}
              onChange={(event) => {
                setSelection(event.target.value);
                setPreviewOcr(false);
              }}
              className={field}
            >
              {record.documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.name}
                </option>
              ))}
            </select>
          </Label>
        </div>
      )}
      {selected && (
        <div className="mt-3 rounded-lg border border-line p-3 text-sm">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Icon name="file" size={16} className="shrink-0 text-primary" />
            <strong className="[overflow-wrap:anywhere]">{selected.name}</strong>
            <span className="text-muted">
              {selected.size >= 1048576
                ? `${(selected.size / 1048576).toFixed(1)} MB`
                : `${Math.max(0.1, selected.size / 1024).toFixed(1)} KB`}
            </span>
          </p>
          <p className="mt-1 text-muted">
            Private path preview:{" "}
            <code className="text-sm [overflow-wrap:anywhere]">{preview}</code>
          </p>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 border-t border-line pt-2">
        <h3 className="flex items-center gap-2 font-display text-xl font-semibold">
          <Icon name="spark" size={17} className="text-ember" />
          Grounded AI summary
        </h3>
        {selected && !selected.needsOcr && (
          <div className="flex items-center gap-1 text-sm text-muted">
            <span>Preview OCR fallback</span>
            <Switch
              checked={previewOcr}
              label="Preview OCR fallback"
              onClick={() => setPreviewOcr((value) => !value)}
            />
          </div>
        )}
      </div>
      {scanned ? (
        <div
          role="status"
          className="mt-2 flex gap-2 rounded-lg border border-marigold bg-honey p-3 text-sm leading-5 text-ink"
        >
          <Icon name="info" size={17} className="mt-0.5 shrink-0 text-ember" />
          <div>
            <Badge tone="amber">needs_ocr{previewOcr ? " · Demo preview" : ""}</Badge>
            <p className="mt-1">
              Scanned or image-only PDF detected (needs_ocr). No text could be extracted
              automatically—please upload a text-based PDF or enter key dates/notes manually.
            </p>
          </div>
        </div>
      ) : selected?.summary ? (
        <div className="mt-2 grid gap-4">
          <p className="text-sm text-muted">
            Sample summary · based only on the fictional notice excerpts below.
          </p>
          <div className="rounded-lg border border-line bg-wash p-3">
            <h4 className="font-display text-lg font-semibold">Plain-Language Overview</h4>
            <p className="mt-1 text-sm leading-6 text-muted">{selected.summary.overview}</p>
          </div>
          <div>
            <h4 className="mb-1 font-display text-lg font-semibold">
              Parties &amp; Dates Mentioned
            </h4>
            <div className="divide-y divide-line">
              {selected.summary.facts.map((fact) => (
                <details key={fact.label} className="text-sm">
                  <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-sm py-1.5">
                    <span>
                      <span className="font-bold">{fact.label}:</span>{" "}
                      <span className="text-muted">{fact.value}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-sand px-1.5 py-0.5 font-mono text-xs font-semibold text-ink">
                      {fact.reference}
                      <Icon name="chevron" size={14} />
                    </span>
                  </summary>
                  <blockquote className="mb-2 border-l-2 border-teal-civic pl-2 text-muted">
                    {fact.quote}
                  </blockquote>
                </details>
              ))}
            </div>
          </div>
          <div>
            <h4 className="text-sm font-bold">Key Takeaways &amp; Suggested Checklist Items</h4>
            <ul className="mt-1 list-disc pl-5 text-sm leading-6 text-muted">
              {selected.summary.takeaways.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <ul className="mt-2 grid gap-1.5">
              {selected.summary.suggestions.map((item, index) => {
                const source = `${selected.id}-${index}`;
                const added = record.tasks.some((task) => task.source === source);
                return (
                  <li
                    key={item}
                    className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg bg-paper px-2.5 py-1 text-sm"
                  >
                    <span className="min-w-0 flex-1 basis-40">{item}</span>
                    <button
                      disabled={added}
                      onClick={() =>
                        update((current) =>
                          current.tasks.some((task) => task.source === source)
                            ? current
                            : {
                                ...current,
                                tasks: [
                                  ...current.tasks,
                                  { id: crypto.randomUUID(), title: item, source, done: false },
                                ],
                              },
                        )
                      }
                      className={`${secondary} px-2.5 disabled:bg-paper disabled:text-muted`}
                    >
                      <Icon name={added ? "check" : "plus"} size={15} />
                      {added ? "Added" : "Add to Checklist"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="flex gap-2 rounded-lg border-[1.5px] border-dashed border-marigold bg-honey p-3 text-sm leading-5 text-ink">
            <Icon name="info" size={17} className="mt-0.5 shrink-0 text-ember" />
            <div>
              <h4 className="font-display text-lg font-semibold">Not Found in Document</h4>
              <p className="mt-1">{selected.summary.absent}</p>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-3 rounded-lg bg-paper p-3 text-sm leading-6 text-muted">
          {selected
            ? "This demo only records file metadata. No text was extracted and no summary was generated for this PDF."
            : "No PDF selected. Choose a PDF to preview its file details."}
        </p>
      )}
    </section>
  );
}

function AppointmentRows({
  items,
  label,
  caseLabel,
  actions,
}: {
  items: DemoBooking[];
  label: (item: DemoBooking) => string;
  caseLabel: (item: DemoBooking) => string;
  actions?: (item: DemoBooking) => ReactNode;
}) {
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => (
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
                <h3 className="font-display text-lg font-semibold">{label(item)}</h3>
                <Badge tone={statusTone(item.status)}>{item.status}</Badge>
              </div>
              <p className="mt-1 font-mono text-muted">{slotLabel(item)}</p>
              <p className="mt-1 text-muted">
                <strong className="text-ink">Case:</strong> {caseLabel(item)}
              </p>
              {item.notes && (
                <p className="mt-1 max-w-2xl whitespace-pre-wrap text-muted">{item.notes}</p>
              )}
            </div>
          </div>
          {actions?.(item)}
        </li>
      ))}
    </ul>
  );
}

function Directory({
  advocates,
  openSlots,
  bookings,
  cases,
  book,
  cancel,
}: {
  advocates: DemoAdvocate[];
  openSlots: (id: number) => DemoTimeSlot[];
  bookings: DemoBooking[];
  cases: DemoCaseRecord[];
  book: (id: number, slotId?: string) => void;
  cancel: (id: number) => void;
}) {
  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState("");
  const [practice, setPractice] = useState("");
  const [language, setLanguage] = useState("");
  const approved = advocates.filter((item) => item.status === "Approved");
  const filters = [
    {
      label: "District",
      value: district,
      set: setDistrict,
      all: "All districts",
      options: approved.map((item) => item.district),
    },
    {
      label: "Practice area",
      value: practice,
      set: setPractice,
      all: "All practice areas",
      options: approved.flatMap((item) => splitTags(item.practice)),
    },
    {
      label: "Language",
      value: language,
      set: setLanguage,
      all: "All languages",
      options: approved.flatMap((item) => splitTags(item.languages)),
    },
  ];
  const results = approved.filter(
    (item) =>
      (!district || item.district === district) &&
      (!practice || splitTags(item.practice).includes(practice)) &&
      (!language || splitTags(item.languages).includes(language)) &&
      `${item.name} ${item.enrolment} ${item.district} ${item.practice} ${item.languages}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const reset = () => {
    setSearch("");
    setDistrict("");
    setPractice("");
    setLanguage("");
  };
  return (
    <div className="grid gap-5">
      <PortalHero
        eyebrow="Client workspace"
        title="Find an advocate"
        description="Browse verified demo profiles and request a consultation in a time slot that works for you."
        action={
          <a href="#my-appointments" className={secondary}>
            <Icon name="calendar" size={17} />
            My appointments
            <Icon name="arrow" size={16} />
          </a>
        }
      />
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
        {filters.map((filter) => (
          <Label key={filter.label} label={filter.label}>
            <select
              value={filter.value}
              onChange={(event) => filter.set(event.target.value)}
              className={field}
            >
              <option value="">{filter.all}</option>
              {[...new Set(filter.options)].sort().map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </Label>
        ))}
        <button className={secondary} onClick={reset}>
          Clear filters
        </button>
      </div>
      <section aria-labelledby="directory-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="directory-title" className="font-display text-2xl font-semibold">
            Advocate directory
          </h2>
          <p role="status" className="font-mono text-sm text-muted">
            {results.length} {results.length === 1 ? "advocate" : "advocates"} found
          </p>
        </div>
        {results.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {results.map((item) => {
              const open = openSlots(item.id);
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
                        {avatarText(item.name)}
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display text-xl font-semibold [overflow-wrap:anywhere]">
                          Adv. {item.name}
                        </h3>
                        <p className="font-mono text-sm text-muted [overflow-wrap:anywhere]">
                          {item.enrolment}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <dl className="mb-4 grid gap-2 text-sm">
                      <div className="flex items-start gap-2 text-ink">
                        <Icon name="scale" size={16} className="mt-0.5 shrink-0" />
                        <dt className="sr-only">Practice areas</dt>
                        <dd className="font-bold [overflow-wrap:anywhere]">{item.practice}</dd>
                      </div>
                      <div>
                        <dt className="sr-only">District and languages</dt>
                        <dd className="flex flex-wrap gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-1 text-sm text-ink">
                            <Icon name="pin" size={14} />
                            {item.district}
                          </span>
                          {splitTags(item.languages).map((languageItem) => (
                            <span
                              key={languageItem}
                              className="rounded-full bg-wash px-2 py-1 text-sm text-ink"
                            >
                              {languageItem}
                            </span>
                          ))}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-auto border-t border-dashed border-ink/25 pt-3">
                      <p className="flex items-center gap-2 text-sm font-bold">
                        <Icon name="clock" size={16} className="text-primary" />
                        Available slots <span className="font-normal text-muted">· IST</span>
                      </p>
                      {open.length ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {open.slice(0, 2).map((slot) => (
                            <button
                              key={slot.id}
                              aria-label={`Book Adv. ${item.name}: ${slotLabel(slot)}`}
                              onClick={() => book(item.id, slot.id)}
                              className={`${btn} rounded-full border border-teal-civic/40 bg-mint px-2.5 font-mono text-teal-deep hover:bg-sand`}
                            >
                              {shortDate(slot.date)} · {slot.start}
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
                      disabled={!open.length}
                      onClick={() => book(item.id)}
                      className={`${primary} mt-4 justify-between disabled:border-line disabled:bg-paper disabled:text-muted disabled:shadow-none`}
                    >
                      {open.length ? "Book appointment" : "No slots available"}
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
            description="Try a different search or reset the filters."
            action={
              <button className={primary} onClick={reset}>
                Clear filters
              </button>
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
            extra={<Badge>{bookings.length} total</Badge>}
          />
        </div>
        {bookings.length ? (
          <AppointmentRows
            items={bookings}
            label={(item) =>
              `Adv. ${advocates.find((person) => person.id === item.advocateId)?.name ?? "Demo Advocate"}`
            }
            caseLabel={(item) =>
              cases.find((record) => record.id === item.caseId)?.title ?? "No case linked"
            }
            actions={(item) =>
              item.status !== "Declined" && (
                <button
                  onClick={() => cancel(item.id)}
                  className={secondary}
                  aria-label={`Cancel appointment on ${slotLabel(item)}`}
                >
                  Cancel
                </button>
              )
            }
          />
        ) : (
          <p className="p-5 text-sm text-muted">
            No appointments yet. Choose an available slot to request one.
          </p>
        )}
      </section>
    </div>
  );
}

function BookingForm({
  choices,
  initialSlot,
  cases,
  submit,
  close,
}: {
  choices: DemoTimeSlot[];
  initialSlot?: string;
  cases: DemoCaseRecord[];
  submit: (slotId: string, caseId: number | undefined, share: boolean, notes: string) => void;
  close: () => void;
}) {
  const [caseId, setCaseId] = useState("");
  const [share, setShare] = useState(false);
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    submit(
      String(data.get("slot") ?? ""),
      caseId ? Number(caseId) : undefined,
      share,
      String(data.get("notes") ?? "").trim(),
    );
  };
  return (
    <form className="grid gap-4" onSubmit={send}>
      <p className="text-sm text-muted">
        Your appointment stays pending until the advocate responds. All times are in India Standard
        Time.
      </p>
      <Label label="Available time slot">
        <select name="slot" required defaultValue={initialSlot ?? ""} className={field}>
          <option value="" disabled>
            Choose a slot
          </option>
          {choices.map((slot) => (
            <option key={slot.id} value={slot.id}>
              {slotLabel(slot)}
            </option>
          ))}
        </select>
      </Label>
      <Label label="Link a case (optional)">
        <select
          className={field}
          value={caseId}
          onChange={(event) => {
            setCaseId(event.target.value);
            setShare(false);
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
      {caseId && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-paper px-3 py-1.5">
          <div>
            <p className="text-sm font-bold">Share this case and its documents</p>
            <p className="text-sm text-muted">
              {cases.find((item) => item.id === Number(caseId))?.sharedBookingId
                ? "Turning this on replaces the current demo share."
                : "Leave off to keep the case private."}
            </p>
          </div>
          <Switch
            label="Share linked case with this advocate"
            checked={share}
            onClick={() => setShare((value) => !value)}
          />
        </div>
      )}
      <Label label="Booking notes (optional)">
        <textarea
          name="notes"
          rows={3}
          maxLength={500}
          placeholder="What would you like to discuss? Use demo information only."
          className={`${field} py-2`}
        />
      </Label>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" className={secondary} onClick={close}>
          Cancel
        </button>
        <button className={primary} type="submit">
          Request appointment
          <Icon name="arrow" size={16} />
        </button>
      </div>
    </form>
  );
}

function VerificationQueue({
  advocates,
  decide,
  apply,
}: {
  advocates: DemoAdvocate[];
  decide: (id: number, status: "Approved" | "Rejected") => void;
  apply: () => void;
}) {
  const [filter, setFilter] = useState<DemoAdvocate["status"]>("Pending");
  const statuses = ["Pending", "Approved", "Rejected"] as const;
  const items = advocates.filter((item) => item.status === filter);
  return (
    <div className="grid gap-5">
      <PortalHero
        eyebrow="Admin portal"
        title="Advocate verification"
        description="Review demo enrolment details and decide which applicants appear in the client directory."
      />
      <div
        role="group"
        aria-label="Filter verification queue"
        className="grid gap-3 sm:grid-cols-3"
      >
        {statuses.map((status) => (
          <button
            key={status}
            aria-pressed={filter === status}
            onClick={() => setFilter(status)}
            className={`${panel} flex min-h-16 items-center justify-between gap-3 border-l-4 px-4 py-2 text-left text-sm font-bold ${status === "Pending" ? "border-l-marigold" : status === "Approved" ? "border-l-teal-civic" : "border-l-flame"} ${filter === status ? "bg-wash ring-1 ring-ink/30" : "hover:bg-sand"}`}
          >
            <span className="flex items-center gap-2">
              <Icon
                name={status === "Pending" ? "clock" : status === "Approved" ? "shield" : "close"}
                size={18}
              />
              {status}
            </span>
            <span className="font-display text-3xl font-medium">
              {advocates.filter((item) => item.status === status).length}
            </span>
          </button>
        ))}
      </div>
      <section aria-labelledby="verification-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="verification-title" className="font-display text-xl font-extrabold">
            Advocate verification queue
          </h2>
          <Badge tone={statusTone(filter)}>
            {items.length} {filter.toLowerCase()}
          </Badge>
        </div>
        {items.length ? (
          <div className="grid gap-3">
            {items.map((item) => (
              <article
                key={item.id}
                className={`${panel} flex flex-wrap items-center justify-between gap-4 border-l-4 p-4 sm:p-5 ${item.status === "Pending" ? "border-l-marigold" : item.status === "Approved" ? "border-l-teal-civic" : "border-l-flame"}`}
              >
                <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-sand font-display text-lg font-semibold text-primary">
                    {avatarText(item.name)}
                  </span>
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-semibold">Adv. {item.name}</h3>
                      <Badge tone={statusTone(item.status)}>{item.status}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      <strong className="text-ink">Enrolment:</strong>{" "}
                      <span className="font-mono">{item.enrolment}</span> · {item.district}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      <strong className="text-ink">Practice:</strong> {item.practice}{" "}
                      <span aria-hidden="true">·</span>{" "}
                      <strong className="text-ink">Languages:</strong> {item.languages}
                    </p>
                    <p className="mt-1 text-sm text-muted">{item.availability}</p>
                  </div>
                </div>
                {item.status === "Pending" && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      className={`${secondary} border-bronze/65`}
                      aria-label={`Reject ${item.name}`}
                      onClick={() => decide(item.id, "Rejected")}
                    >
                      Reject
                    </button>
                    <button
                      className={primary}
                      aria-label={`Approve ${item.name}`}
                      onClick={() => decide(item.id, "Approved")}
                    >
                      <Icon name="check" size={16} />
                      Approve
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <Empty
            icon="shield"
            title={`No ${filter.toLowerCase()} applications`}
            description="Applications appear here when they match this status."
            action={
              <button
                className={secondary}
                onClick={filter === "Pending" ? apply : () => setFilter("Pending")}
              >
                {filter === "Pending" ? "Open application form" : "Show pending applications"}
              </button>
            }
          />
        )}
      </section>
    </div>
  );
}

export function DemoWorkspace({
  initialRole,
  onExitDemo,
}: {
  initialRole: DemoRole;
  onExitDemo: (mode?: AuthMode) => void;
}) {
  const [role, setRole] = useState<DemoRole>(initialRole);
  const [portalAdvocateId, setPortalAdvocateId] = useState(1);
  const [view, setView] = useState<DemoView>(nav[initialRole][0].id);
  const [cases, setCases] = useState(initialCases);
  const [advocates, setAdvocates] = useState(initialAdvocates);
  const [bookings, setBookings] = useState(initialBookings);
  const [slots, setSlots] = useState(initialSlots);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [query, setQuery] = useState("");
  const [selectedCaseId, setSelectedCaseId] = useState(initialCases[0].id);
  const [notice, setNotice] = useState("");
  const [selectedDoc, setSelectedDoc] = useState<number | null>(null);

  const switchRole = (next: DemoRole) => {
    setRole(next);
    setView(nav[next][0].id);
    setQuery("");
    setNotice("");
    window.scrollTo(0, 0);
  };
  const changeView = (next: DemoView) => {
    setView(next);
    setQuery("");
    setNotice("");
  };

  const portalAdvocate = advocates.find((item) => item.id === portalAdvocateId)!;
  const clientName = "Aditi Sharma";
  const name =
    role === "Client" ? clientName : role === "Advocate" ? portalAdvocate.name : "Demo Admin";
  const initials = avatarText(name);
  const clientAppointments = bookings.filter((booking) => booking.client === clientName);
  const clientBookings = clientAppointments.filter(
    (booking) => booking.status !== "Declined" && isUpcoming({ ...booking, start: booking.end }),
  );
  const advocateBookings = bookings.filter((booking) => booking.advocateId === portalAdvocateId);
  const slotBooking = (id: string) =>
    bookings.find((item) => item.slotId === id && item.status !== "Declined");
  const sortedSlots = (id: number) =>
    slots
      .filter((slot) => slot.advocateId === id && isUpcoming(slot))
      .sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`));
  const openSlots = (id: number) => sortedSlots(id).filter((slot) => !slotBooking(slot.id));
  const portalSlots = sortedSlots(portalAdvocateId);
  const sharedBy = (record: DemoCaseRecord) => {
    const booking = bookings.find(
      (item) =>
        item.id === record.sharedBookingId &&
        item.status !== "Declined" &&
        isUpcoming({ ...item, start: item.end }),
    );
    return booking && advocates.find((item) => item.id === booking.advocateId);
  };
  const sharedCases = cases.filter((item) => sharedBy(item)?.id === portalAdvocateId);
  const visibleCases = sharedCases.filter((item) =>
    [item.title, item.reference, item.court].some((value) =>
      value.toLowerCase().includes(query.toLowerCase().trim()),
    ),
  );
  const selectedCase = cases.find((item) => item.id === selectedCaseId) ?? cases[0];
  const updateCase = (fn: (record: DemoCaseRecord) => DemoCaseRecord) =>
    setCases((current) => current.map((item) => (item.id === selectedCase.id ? fn(item) : item)));
  const sharedAdvocate = sharedBy(selectedCase);
  const activeCase =
    modal?.kind === "case" ? sharedCases.find((item) => item.id === modal.id) : undefined;
  const editingCase =
    modal?.kind === "edit" ? cases.find((item) => item.id === modal.id) : undefined;
  const activeAdvocate =
    modal?.kind === "book" ? advocates.find((item) => item.id === modal.id) : undefined;
  const bookingOptions = activeAdvocate ? openSlots(activeAdvocate.id) : [];

  const close = () => setModal(null);
  const save = (message: string) => {
    setNotice(message);
    close();
  };

  const sendBooking = (
    slotId: string,
    caseId: number | undefined,
    share: boolean,
    notes: string,
  ) => {
    const slot = bookingOptions.find((item) => item.id === slotId);
    if (!slot) return;
    const id = Date.now();
    setBookings((current) => [
      {
        id,
        slotId,
        advocateId: slot.advocateId,
        client: clientName,
        date: slot.date,
        start: slot.start,
        end: slot.end,
        status: "Pending",
        caseId,
        notes,
      },
      ...current,
    ]);
    if (share && caseId)
      setCases((current) =>
        current.map((item) => (item.id === caseId ? { ...item, sharedBookingId: id } : item)),
      );
    save("Appointment requested. It will remain pending until the advocate responds.");
  };

  const decideBooking = (id: number, status: "Accepted" | "Declined") => {
    setBookings((current) =>
      current.map((item) =>
        item.id === id && item.status === "Pending" ? { ...item, status } : item,
      ),
    );
    if (status === "Declined")
      setCases((current) =>
        current.map((item) =>
          item.sharedBookingId === id ? { ...item, sharedBookingId: undefined } : item,
        ),
      );
    setNotice(
      status === "Accepted"
        ? "Appointment accepted."
        : "Appointment declined. The slot is open again.",
    );
  };

  const cancelBooking = (id: number) => {
    setBookings((current) => current.filter((item) => item.id !== id));
    setCases((current) =>
      current.map((item) =>
        item.sharedBookingId === id ? { ...item, sharedBookingId: undefined } : item,
      ),
    );
    setNotice("Appointment cancelled.");
  };

  const saveSlot = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const slot = {
      id: crypto.randomUUID(),
      advocateId: portalAdvocateId,
      date: String(data.get("date")),
      start: String(data.get("start")),
      end: String(data.get("end")),
    };
    const message = !isUpcoming(slot)
      ? "Choose a future start time in IST."
      : slot.end <= slot.start
        ? "End time must be after start time."
        : slots.some(
              (item) =>
                item.advocateId === slot.advocateId &&
                item.date === slot.date &&
                slot.start < item.end &&
                slot.end > item.start,
            )
          ? "This window overlaps an existing slot."
          : "";
    if (message) {
      const input = event.currentTarget.elements.namedItem("end") as HTMLInputElement;
      input.setCustomValidity(message);
      input.reportValidity();
      return;
    }
    setSlots((current) => [...current, slot]);
    save("Open consultation slot added to the directory.");
  };

  const search = (placeholder: string) => (
    <label className="relative block w-full sm:w-56">
      <Icon
        name="search"
        size={17}
        className="pointer-events-none absolute top-3.5 left-3 text-muted"
      />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className={`${field} pl-9`}
      />
    </label>
  );

  const saveCase = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    const details = {
      title: text("title"),
      court: text("court"),
      cnr: text("cnr"),
      nextDate: text("nextDate"),
      notes: text("notes"),
    };
    if (!details.title || !details.court) {
      const input = event.currentTarget.elements.namedItem(
        !details.title ? "title" : "court",
      ) as HTMLInputElement;
      input.setCustomValidity("Enter a value, not just spaces.");
      input.reportValidity();
      return;
    }
    if (editingCase) {
      const status = text("status") as DemoCaseRecord["status"];
      setCases((current) =>
        current.map((item) =>
          item.id === editingCase.id ? { ...item, ...details, status } : item,
        ),
      );
      save("Manual case details updated.");
    } else {
      const id = Date.now();
      setCases((current) => [
        {
          ...details,
          id,
          reference: `NYA-${String(current.length + 1).padStart(3, "0")}`,
          date: relativeDate(),
          status: "Active",
          documents: [],
          tasks: [],
        },
        ...current,
      ]);
      setSelectedCaseId(id);
      save("Case added to your demo workspace.");
    }
  };

  return (
    <>
      <header className="mx-auto w-full max-w-[1570px] px-4 pt-4 sm:px-7 lg:px-9">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border-[1.5px] border-line bg-card p-2.5 shadow-tactile sm:rounded-[2rem] sm:px-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <Brand />
            <p className="hidden max-w-[16rem] border-l border-line pl-3 text-sm leading-tight text-muted 2xl:block">
              {tagline}
            </p>
          </div>
          <div
            role="group"
            aria-label="Preview role"
            className="order-last flex max-w-full flex-wrap items-center gap-1 rounded-full border border-line bg-sand p-1 sm:order-none"
          >
            {demoRoles.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={role === item}
                onClick={() => {
                  if (item !== role) switchRole(item);
                }}
                className={`${btn} rounded-full px-3.5 ${role === item ? "bg-ink text-card" : "text-muted hover:bg-card"}`}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <DemoBadge />
            <button type="button" onClick={() => onExitDemo("Sign In")} className={secondary}>
              Sign In
            </button>
            <button
              type="button"
              aria-label="Open sign in and account options"
              title="Sign in / Create account"
              onClick={() => onExitDemo("Sign In")}
              className="grid size-11 place-items-center rounded-full border-[1.5px] border-line bg-wash font-mono text-sm font-semibold text-ink hover:bg-sand"
            >
              {initials}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1570px] flex-1 flex-col px-4 sm:px-7 lg:px-9">
        <div className="mt-4 flex flex-wrap items-end justify-between gap-2 border-b-[1.5px] border-line pb-2">
          <nav aria-label={`${role} demo workspace`} className="flex flex-wrap gap-1.5">
            {nav[role].map((item) => (
              <button
                key={item.id}
                onClick={() => changeView(item.id)}
                aria-current={view === item.id ? "page" : undefined}
                className={`flex min-h-11 items-center gap-2 rounded-lg border border-b-2 px-3 text-left text-sm font-bold ${view === item.id ? "border-line border-b-bronze bg-card text-ink" : "border-transparent text-muted hover:bg-sand"}`}
              >
                <Icon name={item.icon} size={18} className="shrink-0" />
                {item.label}
              </button>
            ))}
          </nav>
          {role === "Advocate" && (
            <label className="flex max-w-full flex-wrap items-center gap-2 text-sm font-bold">
              <span>Preview advocate</span>
              <select
                value={portalAdvocateId}
                onChange={(event) => {
                  setPortalAdvocateId(Number(event.target.value));
                  setQuery("");
                  setNotice("");
                }}
                className={`${field} w-auto max-w-full`}
              >
                {advocates
                  .filter((item) => item.status === "Approved")
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>

        <main id="workspace" className="min-w-0 flex-1 py-5 lg:py-6">
          <div className="mb-4 flex flex-wrap items-center gap-2 font-mono text-sm text-muted">
            <span>{role} demo workspace</span>
            <Icon name="right" size={13} />
            <span className="font-semibold text-ink">
              {nav[role].find((item) => item.id === view)?.label}
            </span>
          </div>

          {notice && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-lg border border-teal-civic/35 bg-mint px-4 py-3 text-sm font-bold text-teal-deep"
            >
              <Icon name="check" size={17} />
              {notice}
            </div>
          )}

          {view === "cases" && (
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
                    Organise your cases, prepare for what’s next, and review your documents.
                  </p>
                </div>
                <p className={`${eyebrow} flex items-center gap-2 text-ember`}>
                  <span className="size-2 rotate-45 bg-flame" /> Personal case files
                </p>
              </div>
              <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)]">
                <CaseSidebar
                  key={cases.length}
                  records={cases}
                  selected={selectedCase.id}
                  select={(id) => {
                    setSelectedCaseId(id);
                    setNotice("");
                  }}
                  add={() => setModal({ kind: "new" })}
                  sharedBy={sharedBy}
                />
                <div className="min-w-0">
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
                            {selectedCase.reference}
                          </span>
                        </div>
                        <h2 className="font-display text-[clamp(1.75rem,3.3vw,3.3rem)] leading-tight font-medium tracking-[-.035em] [overflow-wrap:anywhere]">
                          {selectedCase.title}
                        </h2>
                        <p className="mt-1 flex items-start gap-1.5 text-sm text-on-navy">
                          <Icon name="pin" size={15} className="mt-0.5 shrink-0" />
                          <span className="[overflow-wrap:anywhere]">{selectedCase.court}</span>
                        </p>
                      </div>
                      <button
                        onClick={() => setModal({ kind: "edit", id: selectedCase.id })}
                        className={`${secondary} px-3 focus-visible:outline-gold-light`}
                      >
                        Edit details
                      </button>
                    </div>
                  </section>

                  <section
                    aria-label="Case sharing"
                    className={`${panel} mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-l-4 px-4 py-2 ${sharedAdvocate ? "border-l-teal-civic bg-mint" : "border-l-marigold bg-sand"}`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Icon
                        name={sharedAdvocate ? "people" : "shield"}
                        size={20}
                        className="shrink-0 text-teal-deep"
                      />
                      <div>
                        <p className="text-sm font-bold">Share Case with Booked Advocate</p>
                        <p
                          role="status"
                          className={`text-sm ${sharedAdvocate ? "text-teal-deep" : "text-muted"}`}
                        >
                          {sharedAdvocate
                            ? `Access: You and Adv. ${sharedAdvocate.name}`
                            : "Access: Only you"}
                        </p>
                      </div>
                    </div>
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      {sharedAdvocate && clientBookings.length > 1 && (
                        <select
                          aria-label="Booked advocate"
                          className={`${field} w-auto max-w-full`}
                          value={selectedCase.sharedBookingId}
                          onChange={(event) => {
                            const id = Number(event.target.value);
                            updateCase((current) => ({ ...current, sharedBookingId: id }));
                          }}
                        >
                          {clientBookings.map((booking) => (
                            <option key={booking.id} value={booking.id}>
                              Adv. {advocates.find((item) => item.id === booking.advocateId)?.name}{" "}
                              · {formatDate(booking.date)}
                            </option>
                          ))}
                        </select>
                      )}
                      {clientBookings.length > 0 || sharedAdvocate ? (
                        <Switch
                          label="Share Case with Booked Advocate"
                          checked={Boolean(sharedAdvocate)}
                          onClick={() =>
                            updateCase((current) => ({
                              ...current,
                              sharedBookingId: sharedAdvocate ? undefined : clientBookings[0]?.id,
                            }))
                          }
                        />
                      ) : (
                        <button
                          onClick={() => changeView("find")}
                          className="min-h-11 text-left text-sm font-bold text-primary underline"
                        >
                          Book an advocate to enable sharing
                        </button>
                      )}
                    </div>
                  </section>

                  <div className="grid min-w-0 items-start gap-4 min-[1180px]:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]">
                    <div className="grid min-w-0 gap-4">
                      <Checklist key={selectedCase.id} record={selectedCase} update={updateCase} />
                      <section
                        className={`${panel} min-w-0 border-t-4 border-t-marigold p-4 sm:p-5`}
                      >
                        <PanelHeading icon="folder" title="Case overview" />
                        <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
                          <div className="min-w-0">
                            <dt className="text-muted">Court / district</dt>
                            <dd className="mt-0.5 font-bold [overflow-wrap:anywhere]">
                              {selectedCase.court}
                            </dd>
                          </div>
                          <div className="min-w-0">
                            <dt className="text-muted">CNR number</dt>
                            <dd className="mt-0.5 font-mono font-semibold [overflow-wrap:anywhere]">
                              {selectedCase.cnr || "Not entered"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted">Next date</dt>
                            <dd className="mt-0.5 w-fit rounded-md bg-gold-wash px-1.5 py-0.5 font-mono font-semibold text-bronze-dark">
                              {selectedCase.nextDate
                                ? formatDate(selectedCase.nextDate)
                                : "Not entered"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted">Case status</dt>
                            <dd className="mt-0.5 font-bold">{selectedCase.status}</dd>
                          </div>
                          <div className="col-span-2 min-w-0">
                            <dt className="text-muted">Hearing note</dt>
                            <dd className="mt-0.5 font-bold whitespace-pre-wrap [overflow-wrap:anywhere]">
                              {selectedCase.notes || "No note entered."}
                            </dd>
                          </div>
                        </dl>
                      </section>
                    </div>
                    <Documents key={selectedCase.id} record={selectedCase} update={updateCase} />
                  </div>
                </div>
              </div>
            </section>
          )}

          {view === "shared" && (
            <div className="grid gap-5">
              <PortalHero
                eyebrow="Advocate portal"
                title="Shared cases & documents"
                description={`Review case records and sample document summaries explicitly shared with Adv. ${portalAdvocate.name}.`}
              />
              <section aria-labelledby="cases-title">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h2 id="cases-title" className="font-display text-xl font-extrabold">
                    Shared case records
                  </h2>
                  {search("Search shared cases…")}
                </div>
                {visibleCases.length ? (
                  <div className="grid gap-3">
                    {visibleCases.map((item) => {
                      const done = item.tasks.filter((task) => task.done).length;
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
                            </div>
                            <p className="text-sm text-muted">
                              {item.reference} · {item.court}
                            </p>
                            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted [overflow-wrap:anywhere]">
                              {item.documents.find((doc) => doc.summary)?.summary?.overview ||
                                item.notes ||
                                "No case summary or notes have been added."}
                            </p>
                            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold">
                              <span>
                                {done} of {item.tasks.length} checklist items complete
                              </span>
                              {item.tasks.length > 0 && (
                                <progress
                                  aria-label={`Checklist progress for ${item.title}`}
                                  value={done}
                                  max={item.tasks.length}
                                  className="h-2 w-24 accent-ink"
                                />
                              )}
                            </div>
                          </div>
                          <button
                            disabled={!item.documents.length}
                            className={`${secondary} disabled:bg-paper disabled:text-muted`}
                            onClick={() => {
                              setSelectedDoc(0);
                              setModal({ kind: "case", id: item.id });
                            }}
                          >
                            <Icon name="file" size={17} />
                            {item.documents.length ? "View Shared PDF" : "No shared PDF"}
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
                        : "Only cases explicitly shared with this advocate appear here."
                    }
                    action={
                      <button
                        className={primary}
                        onClick={() => (query ? setQuery("") : changeView("slots"))}
                      >
                        {query ? "Clear search" : "Go to bookings"}
                      </button>
                    }
                  />
                )}
              </section>
            </div>
          )}

          {view === "find" && (
            <Directory
              advocates={advocates}
              openSlots={openSlots}
              bookings={clientAppointments}
              cases={cases}
              book={(id, slotId) => setModal({ kind: "book", id, slotId })}
              cancel={cancelBooking}
            />
          )}

          {view === "slots" && (
            <div className="grid gap-5">
              <PortalHero
                eyebrow="Advocate portal"
                title="Slots & bookings"
                description={`Manage availability and respond to consultation requests for Adv. ${portalAdvocate.name}.`}
                action={
                  <button
                    className={`${secondary} focus-visible:outline-gold-light`}
                    onClick={() => setModal({ kind: "slot" })}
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
                      title: "Open slots",
                      value: openSlots(portalAdvocateId).length,
                      theme: "border-l-teal-civic bg-mint",
                    },
                    {
                      icon: "clock",
                      title: "Pending requests",
                      value: advocateBookings.filter((item) => item.status === "Pending").length,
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
                    <PanelHeading
                      icon="calendar"
                      title="Slot publisher"
                      extra={<Badge>IST</Badge>}
                    />
                  </div>
                  {portalSlots.length ? (
                    <ul className="divide-y divide-line">
                      {portalSlots.map((slot) => {
                        const booking = slotBooking(slot.id);
                        return (
                          <li
                            key={slot.id}
                            className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                          >
                            <div>
                              <p className="font-mono text-sm font-semibold">
                                {shortDate(slot.date)}
                              </p>
                              <p className="mt-0.5 font-mono text-sm text-muted">
                                {slot.start}–{slot.end} IST
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge
                                tone={
                                  booking?.status === "Accepted"
                                    ? "slate"
                                    : booking
                                      ? "amber"
                                      : "green"
                                }
                              >
                                {booking?.status === "Accepted"
                                  ? "Booked"
                                  : booking
                                    ? "Reserved · Pending"
                                    : "Open"}
                              </Badge>
                              {!booking && (
                                <button
                                  className="grid size-11 place-items-center rounded-md text-muted hover:bg-sand hover:text-ink"
                                  aria-label={`Remove slot on ${slotLabel(slot)}`}
                                  onClick={() => {
                                    setSlots((current) =>
                                      current.filter((item) => item.id !== slot.id),
                                    );
                                    setNotice("Open slot removed.");
                                  }}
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
                      No upcoming time slots. Add a slot to make it available in the directory.
                    </p>
                  )}
                </section>
                <section className={`${panel} overflow-hidden border-t-4 border-t-marigold`}>
                  <div className="border-b border-line bg-sand p-4">
                    <PanelHeading
                      icon="people"
                      title="Incoming booking requests"
                      extra={<Badge>{advocateBookings.length} total</Badge>}
                    />
                  </div>
                  {advocateBookings.length ? (
                    <AppointmentRows
                      items={[...advocateBookings].sort(
                        (a, b) => Number(b.status === "Pending") - Number(a.status === "Pending"),
                      )}
                      label={(item) => item.client}
                      caseLabel={(item) =>
                        sharedCases.find((record) => record.id === item.caseId)?.title ??
                        (item.caseId ? "Linked · not shared" : "No case linked")
                      }
                      actions={(item) =>
                        item.status === "Pending" && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              aria-label={`Decline ${item.client}'s request on ${slotLabel(item)}`}
                              className={`${secondary} px-3`}
                              onClick={() => decideBooking(item.id, "Declined")}
                            >
                              Decline
                            </button>
                            <button
                              aria-label={`Accept ${item.client}'s request on ${slotLabel(item)}`}
                              className={`${primary} px-3`}
                              onClick={() => decideBooking(item.id, "Accepted")}
                            >
                              Accept
                            </button>
                          </div>
                        )
                      }
                    />
                  ) : (
                    <p className="p-4 text-sm text-muted">
                      No requests yet. Client requests will appear here.
                    </p>
                  )}
                </section>
                <section className={`${panel} border-t-4 border-t-ink bg-wash p-4 lg:col-span-2`}>
                  <PanelHeading
                    icon="folder"
                    title="Shared client cases"
                    extra={
                      <button className={secondary} onClick={() => changeView("shared")}>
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
                          <span className="font-mono text-muted">· {item.reference}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-muted">
                      Clients haven’t shared any cases with this advocate yet.
                    </p>
                  )}
                </section>
              </div>
            </div>
          )}

          {view === "approvals" && (
            <VerificationQueue
              advocates={advocates}
              decide={(id, status) => {
                setAdvocates((current) =>
                  current.map((item) =>
                    item.id === id && item.status === "Pending" ? { ...item, status } : item,
                  ),
                );
                setNotice(`Application ${status.toLowerCase()}.`);
              }}
              apply={() => onExitDemo("Advocate Registration")}
            />
          )}
        </main>
      </div>

      {(modal?.kind === "new" || editingCase) && (
        <Dialog title={editingCase ? "Edit manual case" : "New Case"} close={close}>
          <form onSubmit={saveCase} className="grid gap-4">
            <p className="text-sm text-muted">
              Use fictional details only. Manual records are not linked to court systems.
            </p>
            <Label label="Title">
              <input
                name="title"
                className={field}
                defaultValue={editingCase?.title}
                maxLength={110}
                required
                onChange={(event) => event.target.setCustomValidity("")}
              />
            </Label>
            <Label label="Court / District">
              <input
                name="court"
                className={field}
                defaultValue={editingCase?.court}
                maxLength={110}
                required
                onChange={(event) => event.target.setCustomValidity("")}
              />
            </Label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Label label="CNR (optional)">
                <input
                  name="cnr"
                  className={field}
                  maxLength={32}
                  defaultValue={editingCase?.cnr}
                />
              </Label>
              <Label label="Next date (optional)">
                <input
                  type="date"
                  name="nextDate"
                  className={field}
                  defaultValue={editingCase?.nextDate}
                />
              </Label>
            </div>
            <Label label="Hearing notes (optional)">
              <textarea
                name="notes"
                className={`${field} py-2`}
                rows={3}
                maxLength={420}
                defaultValue={editingCase?.notes}
              />
            </Label>
            {editingCase && (
              <Label label="Case status">
                <select name="status" defaultValue={editingCase.status} className={field}>
                  <option>Active</option>
                  <option>In review</option>
                  <option>Closed</option>
                </select>
              </Label>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" className={secondary} onClick={close}>
                Cancel
              </button>
              <button className={primary}>Save case</button>
            </div>
          </form>
        </Dialog>
      )}

      {activeCase && (
        <Dialog title={activeCase.title} close={close}>
          <div className="grid gap-4">
            <p className="text-sm text-muted">
              {activeCase.reference} · {activeCase.court} · Added {formatDate(activeCase.date)}
            </p>
            <p className="text-sm text-muted">
              <Badge>Manual Entry</Badge>
              {activeCase.nextDate && (
                <span className="ml-2">Next date: {formatDate(activeCase.nextDate)}</span>
              )}
            </p>
            <h3 className="font-display font-extrabold">Supporting PDFs</h3>
            {!activeCase.documents.length && (
              <p className="rounded-lg bg-paper p-3 text-sm text-muted">No PDFs added yet.</p>
            )}
            {activeCase.documents.map((doc, index) => (
              <div key={doc.id} className="rounded-lg border border-line">
                <button
                  onClick={() => setSelectedDoc(selectedDoc === index ? null : index)}
                  aria-expanded={selectedDoc === index}
                  className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm font-bold break-all"
                >
                  <Icon name="file" size={17} className="shrink-0" />
                  {doc.name}
                  <Icon name="chevron" size={16} className="ml-auto shrink-0" />
                </button>
                {selectedDoc === index && (
                  <div className="border-t border-line p-3 text-sm leading-6 text-muted">
                    {doc.summary ? (
                      <>
                        <strong className="block text-ink">Sample summary · no stored PDF</strong>
                        {doc.summary.overview}
                        <ul className="mt-2 grid gap-2">
                          {doc.summary.facts.map((fact) => (
                            <li key={fact.label} className="border-l-2 border-line pl-2">
                              <strong>{fact.reference}:</strong> {fact.quote}
                            </li>
                          ))}
                        </ul>
                      </>
                    ) : doc.needsOcr ? (
                      "Scanned or image-only sample (needs_ocr). No text is available in this preview."
                    ) : (
                      "Only the file metadata was shared. No original PDF is stored in this demo."
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Dialog>
      )}

      {activeAdvocate && modal?.kind === "book" && (
        <Dialog drawer title={`Book with Adv. ${activeAdvocate.name}`} close={close}>
          {bookingOptions.length ? (
            <BookingForm
              choices={bookingOptions}
              initialSlot={modal.slotId}
              cases={cases}
              submit={sendBooking}
              close={close}
            />
          ) : (
            <Empty
              icon="calendar"
              title="No available slots"
              description="This advocate has no open demo consultations."
              action={
                <button className={secondary} onClick={close}>
                  Back to advocates
                </button>
              }
            />
          )}
        </Dialog>
      )}

      {modal?.kind === "slot" && (
        <Dialog title="Add a consultation slot" close={close}>
          <form
            className="grid gap-4"
            onSubmit={saveSlot}
            onChange={(event) =>
              (event.currentTarget.elements.namedItem("end") as HTMLInputElement).setCustomValidity(
                "",
              )
            }
          >
            <p className="text-sm text-muted">
              Set a start and end time in IST. Once saved, the slot appears in the directory.
            </p>
            <Label label="Date">
              <input
                name="date"
                type="date"
                min={nowInIndia().slice(0, 10)}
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
              <button type="button" className={secondary} onClick={close}>
                Cancel
              </button>
              <button className={primary}>Save slot</button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
