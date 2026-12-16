import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

const icons = {
  scale: 'M12 3v17M6 21h12M4 7h16M6 7l-4 7h8L6 7Zm12 0-4 7h8l-4-7ZM2 14a4 4 0 0 0 8 0m4 0a4 4 0 0 0 8 0',
  folder: 'M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
  people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 13h8m-8 4h6',
  calendar: 'M8 3v4m8-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
  shield: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Zm-3-10 2 2 4-4',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10 4v-4m0-4h.01',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  chevron: 'm6 9 6 6 6-6',
  right: 'm9 18 6-6-6-6',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  pin: 'M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  search: 'M15.5 15.5 21 21m-4-11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
  close: 'm6 6 12 12M18 6 6 18',
  check: 'm5 12 5 5L20 7',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10-6v6l4 2',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  list: 'M9 5h11M9 12h11M9 19h11M3 5l1 1 2-2m-3 8 1 1 2-2m-3 8 1 1 2-2',
  trash: 'M4 7h16m-13 0 1 14h8l1-14M9 7V4h6v3m-4 4v6m2-6v6',
  spark: 'M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Zm7 1v4m-2-2h4',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5Zm7 4v3',
}
type IconName = keyof typeof icons
function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]} /></svg>
}

type Role = 'Client' | 'Advocate' | 'Admin'
type View = 'cases' | 'find' | 'slots' | 'shared' | 'approvals'
interface SourceExcerpt { label: string; value: string; reference: string; quote: string }
interface GroundedSummary { overview: string; facts: SourceExcerpt[]; takeaways: string[]; suggestions: string[]; absent: string }
interface CaseDocument { id: string; name: string; size: number; summary?: GroundedSummary; needsOcr?: boolean }
interface CaseTask { id: string; title: string; due?: string; done: boolean; source?: string }
interface CaseRecord { id: number; title: string; reference: string; court: string; type?: string; date: string; status: 'Active' | 'In review' | 'Closed'; cnr?: string; nextDate?: string; notes?: string; documents: CaseDocument[]; tasks: CaseTask[]; sharedBookingId?: number }
interface Advocate { id: number; name: string; district: string; practice: string; languages: string; enrolment: string; availability: string; status: 'Pending' | 'Approved' | 'Rejected' }
interface TimeSlot { id: string; advocateId: number; date: string; start: string; end: string }
interface Booking { id: number; advocateId: number; slotId: string; client: string; date: string; start: string; end: string; status: 'Pending' | 'Accepted' | 'Declined'; caseId?: number; notes?: string }
interface Profile { name: string; email: string; phone: string; district: string; language: string }
type AuthMode = 'Sign In' | 'Create Client Account' | 'Advocate Registration'
type ModalState = { kind: 'new' } | { kind: 'edit'; id: number } | { kind: 'case'; id: number } | { kind: 'book'; id: number; slotId?: string } | { kind: 'slot' }

const tagline = 'Understand Your Case. Know Your Rights. Take Your Next Step.'
const disclaimer = 'NYAYA is informational and organisational only. Case records are user-entered (not live court data), AI outputs summarise uploaded text only, and nothing on this platform constitutes formal legal advice.'
const roles: Role[] = ['Client', 'Advocate', 'Admin']
const nav: Record<Role, { id: View; label: string; icon: IconName }[]> = {
  Client: [{ id: 'cases', label: 'My Cases & PDFs', icon: 'folder' }, { id: 'find', label: 'Find Advocates & Book', icon: 'people' }],
  Advocate: [{ id: 'slots', label: 'Slots & Bookings', icon: 'calendar' }, { id: 'shared', label: 'Shared Cases', icon: 'folder' }],
  Admin: [{ id: 'approvals', label: 'Advocate Approvals', icon: 'shield' }],
}
const relativeDate = (days = 0) => {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return [date.getFullYear(), `${date.getMonth() + 1}`.padStart(2, '0'), `${date.getDate()}`.padStart(2, '0')].join('-')
}
const formatDate = (date: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${date}T12:00:00`))
const noticeSummary: GroundedSummary = {
  overview: 'Aditi Sharma asks her former landlord, Ramesh Iyer, to return a ₹45,000 security deposit. The notice requests payment within 15 days of receipt.',
  facts: [
    { label: 'Sender', value: 'Aditi Sharma (tenant)', reference: 'p. 1 · Header', quote: 'From: Aditi Sharma, former tenant.' },
    { label: 'Recipient', value: 'Ramesh Iyer (landlord)', reference: 'p. 1 · Header', quote: 'To: Ramesh Iyer, landlord.' },
    { label: 'Notice date', value: formatDate(relativeDate(-12)), reference: 'p. 1 · Header', quote: `Date: ${formatDate(relativeDate(-12))}.` },
    { label: 'Deposit & response window', value: '₹45,000 · 15 days from receipt', reference: 'p. 2 · § 4', quote: 'Please return the security deposit of ₹45,000 within 15 days of receipt of this notice.' },
  ],
  takeaways: ['The 15-day period is a request in the notice, not a court deadline (p. 2 · § 4).'],
  suggestions: ['Locate proof of delivery for the legal notice.', 'Gather proof of the ₹45,000 deposit payment.'],
  absent: 'The notice does not provide a CNR number, a court hearing date, or a confirmed date of delivery.',
}
const initialCases: CaseRecord[] = [
  { id: 1, title: 'Tenancy Deposit Dispute', reference: 'NYA-001', court: 'City Civil Court, Bengaluru', type: 'Civil · Tenancy', date: relativeDate(-6), nextDate: relativeDate(9), notes: 'Bring the rental agreement and deposit receipt for the next listing.', status: 'Active', sharedBookingId: 1,
    documents: [{ id: 'notice', name: 'tenancy-legal-notice.pdf', size: 246784, summary: noticeSummary }],
    tasks: [{ id: 'rent', title: 'Collect rental agreement', done: true }, { id: 'deposit', title: 'Find the deposit payment receipt', due: relativeDate(3), done: false }, { id: 'timeline', title: 'Write a short move-out timeline', due: relativeDate(6), done: false }] },
  { id: 2, title: 'Consumer Warranty Claim', reference: 'NYA-002', court: 'District Consumer Commission, Pune', type: 'Consumer · Warranty', status: 'In review', cnr: 'MHPU000012342026', date: relativeDate(-10), nextDate: relativeDate(14), notes: 'Keep the repair ticket and purchase invoice together.',
    documents: [{ id: 'warranty', name: 'warranty-card-scan.pdf', size: 512420, needsOcr: true }], tasks: [{ id: 'invoice', title: 'Locate the original purchase invoice', done: false }] },
  { id: 3, title: 'Mysuru Boundary Notice', reference: 'NYA-003', court: 'Mysuru District', type: 'Civil · Property', date: relativeDate(-17), notes: 'No hearing scheduled. Keep a copy of the boundary notice.', status: 'Active', documents: [], tasks: [] },
]
const initialAdvocates: Advocate[] = [
  { id: 1, name: 'Meera Rao', district: 'Bengaluru Urban', practice: 'Civil, Tenancy & Property', languages: 'Kannada, English, Hindi', enrolment: 'KAR/1184/2015 (demo)', availability: 'Weekday consultations', status: 'Approved' },
  { id: 2, name: 'Arjun Deshmukh', district: 'Pune', practice: 'Consumer & Civil', languages: 'Marathi, Hindi, English', enrolment: 'MAH/2047/2017 (demo)', availability: 'Weekday consultations', status: 'Approved' },
  { id: 3, name: 'Farah Khan', district: 'Hyderabad', practice: 'Family & Civil', languages: 'Telugu, Urdu, English', enrolment: 'TS/0912/2019 (demo)', availability: 'Weekday afternoons', status: 'Pending' },
  { id: 4, name: 'Nandini Menon', district: 'Ernakulam', practice: 'Family, Property & Mediation', languages: 'Malayalam, English', enrolment: 'KER/0835/2016 (demo)', availability: 'Morning consultations', status: 'Approved' },
  { id: 5, name: 'Vikram Singh', district: 'Jaipur', practice: 'Consumer & Employment', languages: 'Hindi, English', enrolment: 'RAJ/0714/2021 (demo)', availability: 'Weekday evenings', status: 'Pending' },
  { id: 6, name: 'Ritika Sen', district: 'Kolkata', practice: 'Civil & Consumer', languages: 'Bengali, English', enrolment: 'WB/0362/2022 (demo)', availability: 'By appointment', status: 'Rejected' },
]
const initialSlots: TimeSlot[] = [
  { id: 'm1', advocateId: 1, date: relativeDate(3), start: '10:00', end: '10:30' },
  { id: 'm2', advocateId: 1, date: relativeDate(3), start: '11:30', end: '12:00' },
  { id: 'm3', advocateId: 1, date: relativeDate(5), start: '15:00', end: '15:30' },
  { id: 'm4', advocateId: 1, date: relativeDate(6), start: '16:00', end: '16:30' },
  { id: 'a1', advocateId: 2, date: relativeDate(2), start: '14:00', end: '14:30' },
  { id: 'a2', advocateId: 2, date: relativeDate(5), start: '10:00', end: '10:30' },
  { id: 'a3', advocateId: 2, date: relativeDate(7), start: '11:30', end: '12:00' },
  { id: 'n1', advocateId: 4, date: relativeDate(2), start: '09:30', end: '10:00' },
  { id: 'n2', advocateId: 4, date: relativeDate(4), start: '11:00', end: '11:30' },
]
const initialBookings: Booking[] = [
  { id: 1, advocateId: 1, slotId: 'm1', client: 'Aditi Sharma', date: relativeDate(3), start: '10:00', end: '10:30', caseId: 1, notes: 'I’d like to discuss the deposit notice and what to bring.', status: 'Accepted' },
  { id: 2, advocateId: 1, slotId: 'm2', client: 'Aditi Sharma', date: relativeDate(3), start: '11:30', end: '12:00', notes: 'General consultation about organising tenancy documents.', status: 'Pending' },
  { id: 3, advocateId: 2, slotId: 'a1', client: 'Aditi Sharma', date: relativeDate(2), start: '14:00', end: '14:30', caseId: 2, status: 'Declined' },
]
const slotLabel = (slot: Pick<TimeSlot, 'date' | 'start' | 'end'>) => `${formatDate(slot.date)} · ${slot.start}–${slot.end} IST`
const shortDate = (date: string) => new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00:00`))
const splitTags = (value: string) => value.split(/\s*(?:[,;&]|\band\b)\s*/i).filter(Boolean)
const avatarText = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join('')
const btn = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors motion-reduce:transition-none'
const primary = `${btn} border-[1.5px] border-transparent bg-ink text-card hover:bg-navy-hover`
const secondary = `${btn} border-[1.5px] border-line bg-card text-ink hover:bg-sand`
const field = 'min-h-11 w-full min-w-0 rounded-lg border border-control bg-card px-3 text-sm font-normal text-ink placeholder:text-muted'
const panel = 'rounded-xl border-[1.5px] border-line bg-card shadow-tactile'
const eyebrow = 'font-mono text-sm font-semibold tracking-[.12em] uppercase'

function ArchArt({ className }: { className: string }) {
  return <svg aria-hidden="true" viewBox="0 0 550 600" fill="none" className={`pointer-events-none absolute ${className}`}>
    <g stroke="var(--color-gold-light)" strokeWidth="1" opacity=".36">
      {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <path key={i} d={`M${42 + i * 17} 600V290a${230 - i * 17} ${230 - i * 17} 0 0 1 ${460 - i * 34} 0v310`} />)}
      <path d="M272 24v576M20 290h510M42 405h460M42 492h460M42 548h460" strokeDasharray="3 8" />
      <circle cx="272" cy="290" r="65" /><circle cx="272" cy="290" r="52" />
      <path d="M272 212v156m-78-78h156M260 290l12-21 12 21-12 21-12-21Z" />
      <path d="M18 405h35m-17-17v34m465 70h35m-17-17v34M272 43l7 12-7 12-7-12 7-12Z" />
    </g>
    <path d="M272 284v12m-6-6h12M510 103v22m-11-11h22M48 172v14m-7-7h14" stroke="var(--color-gold-light)" strokeWidth="1.4" />
    <circle cx="436" cy="166" r="4" fill="var(--color-bronze)" />
  </svg>
}

function Brand({ light = false }: { light?: boolean }) {
  return <div className={`flex min-w-0 items-center gap-3 ${light ? 'text-card' : 'text-ink'}`}><span className={`grid size-11 shrink-0 place-items-center rounded-full border ${light ? 'border-flame-light/60 text-flame-light' : 'border-ink bg-ink text-flame-light'}`}><svg aria-hidden="true" viewBox="0 0 32 32" width="27" height="27" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round"><path d="M7 25V15a9 9 0 0 1 18 0v10M4 25h24M12 22V12l8 10V12m-4-8v3" /><path d="M9 28h14" /></svg></span><span className="font-display text-[26px] leading-none font-semibold tracking-[.08em]">NYAYA</span></div>
}

function DemoBadge() {
  return <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-bronze/65 bg-gold-wash px-3 text-xs font-bold whitespace-nowrap text-bronze-dark"><span className="size-2 rotate-45 rounded-[1px] bg-bronze" />Sample / Demo Data</span>
}

function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'green' | 'amber' | 'red' }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${tone === 'green' ? 'border-bronze/55 bg-gold-wash text-ink' : tone === 'amber' ? 'border-bronze/55 bg-wash text-bronze-dark' : tone === 'red' ? 'border-control/65 bg-card text-ink' : 'border-line bg-sand text-ink'}`}><span className={`size-1.5 rounded-full ${tone === 'green' || tone === 'amber' ? 'bg-bronze' : 'bg-current'}`} />{children}</span>
}
function Label({ children, label }: { children: ReactNode; label: string }) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-bold">{label}{children}</label>
}
function Empty({ icon, title, description, action }: { icon: IconName; title: string; description: string; action: ReactNode }) {
  return <div className={`${panel} grid justify-items-start gap-3 border-l-4 border-l-marigold px-5 py-8`}><span className="rounded-xl bg-wash p-3 text-primary"><Icon name={icon} /></span><h3 className="font-display text-xl font-semibold">{title}</h3><p className="max-w-md text-sm text-muted">{description}</p>{action}</div>
}
function PanelHeading({ icon, title, extra }: { icon: IconName; title: string; extra?: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2.5"><span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-wash text-primary"><Icon name={icon} size={18} /></span><h2 className="min-w-0 flex-1 font-display text-xl leading-tight font-semibold">{title}</h2>{extra}</div>
}

function Switch({ checked, onClick, label }: { checked: boolean; onClick: () => void; label: string }) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={onClick} className="grid size-11 shrink-0 place-items-center rounded-md"><span className={`relative h-[24px] w-10 rounded-full border ${checked ? 'border-ink bg-ink' : 'border-control bg-sand'}`}><span className={`absolute top-[2px] size-[18px] rounded-full shadow-sm ${checked ? 'right-[2px] bg-gold-light' : 'left-[2px] border border-control bg-card'}`} /></span></button>
}

function CaseSidebar({ records, selected, select, add, sharedBy }: { records: CaseRecord[]; selected: number; select: (id: number) => void; add: () => void; sharedBy: (record: CaseRecord) => Advocate | undefined }) {
  const [search, setSearch] = useState('')
  const matching = records.filter(record => [record.title, record.court, record.cnr ?? '', record.notes ?? ''].some(value => value.toLowerCase().includes(search.trim().toLowerCase())))
  return <aside aria-label="Manual case list" className="min-w-0 rounded-xl border-[1.5px] border-line bg-sand p-4 sm:p-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-2xl font-semibold">My cases <span className="ml-1 inline-flex rounded-md bg-card px-1.5 py-0.5 align-middle font-mono text-xs text-muted">{records.length.toString().padStart(2, '0')}</span></h2><button onClick={add} className={`${primary} px-2.5`}><Icon name="plus" size={16} />New Case</button></div>
    <label className="relative mb-4 block"><Icon name="search" size={17} className="pointer-events-none absolute top-3.5 left-3 text-muted" /><input value={search} onChange={event => setSearch(event.target.value)} aria-label="Search manual cases" placeholder="Search cases…" className={`${field} pl-9`} /></label>
    <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
      {matching.map(record => { const shared = sharedBy(record); return <li key={record.id} className="min-w-0"><button onClick={() => select(record.id)} aria-pressed={selected === record.id} className={`grid h-full w-full gap-1.5 rounded-xl border border-l-[3px] p-3.5 text-left shadow-tactile ${selected === record.id ? 'border-bronze/65 border-l-bronze bg-card' : 'border-line bg-card hover:bg-paper'}`}>
        <span className="flex items-center justify-between gap-2 font-mono text-sm text-muted"><span>{record.reference}</span><Icon name="folder" size={16} className="shrink-0 text-ink" /></span>
        <span className="font-display text-lg leading-tight font-semibold [overflow-wrap:anywhere]">{record.title}</span>
        <span className="text-sm text-muted [overflow-wrap:anywhere]">{record.court}</span>
        {record.cnr && <span className="font-mono text-sm text-muted [overflow-wrap:anywhere]">CNR: {record.cnr}</span>}
        {(record.nextDate || record.notes) && <span className="flex items-start gap-1.5 text-sm text-muted"><Icon name={record.nextDate ? 'calendar' : 'file'} size={15} className="mt-0.5 shrink-0" /><span className={record.nextDate ? 'font-mono' : '[overflow-wrap:anywhere]'}>{record.nextDate ? `Next: ${formatDate(record.nextDate)}` : record.notes}</span></span>}
        <span className="mt-1 flex flex-wrap items-center gap-2"><Badge>Manual Entry</Badge>{shared && <Badge tone="green">Shared</Badge>}</span>
      </button></li> })}
    </ul>
    {!matching.length && <div className="rounded-lg bg-paper p-3 text-sm text-muted">No matching cases. <button onClick={() => setSearch('')} className="min-h-11 font-bold text-primary underline">Clear search</button></div>}
    <div className="mt-4 flex gap-2 rounded-xl border border-line bg-paper p-3 text-sm leading-5 text-muted"><Icon name="info" size={17} className="mt-0.5 shrink-0 text-primary" /><span><strong className="block text-ink">Manual records only</strong>Dates and notes are entered by you. NYAYA does not sync with court systems.</span></div>
  </aside>
}

function Checklist({ record, update }: { record: CaseRecord; update: (fn: (record: CaseRecord) => CaseRecord) => void }) {
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const title = String(data.get('task') ?? '').trim()
    if (!title) return
    const item = { id: crypto.randomUUID(), title, due: String(data.get('due') ?? '') || undefined, done: false }
    update(current => ({ ...current, tasks: [...current.tasks, item] }))
    form.reset()
  }
  return <section className={`${panel} border-t-2 border-t-bronze p-4 sm:p-5`}><PanelHeading icon="list" title="Preparation checklist" extra={<Badge tone="green">{record.tasks.filter(task => task.done).length} / {record.tasks.length} done</Badge>} />
    {record.tasks.length ? <ul className="mt-3 divide-y divide-line">{record.tasks.map(task => <li key={task.id} className="flex min-w-0 items-center gap-1"><label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-1.5 text-sm"><input type="checkbox" checked={task.done} onChange={() => update(current => ({ ...current, tasks: current.tasks.map(item => item.id === task.id ? { ...item, done: !item.done } : item) }))} className="peer sr-only" /><span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-md border-[1.5px] border-control peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-bronze-dark ${task.done ? 'border-ink bg-ink text-card' : 'bg-card'}`}>{task.done && <Icon name="check" size={15} />}</span><span className="min-w-0 [overflow-wrap:anywhere]"><span className={task.done ? 'text-muted line-through' : 'font-bold'}>{task.title}</span>{task.due && <span className="mt-1 block w-fit rounded-full bg-gold-wash px-2 py-0.5 font-mono text-xs font-semibold text-bronze-dark">Due {formatDate(task.due)}</span>}</span></label><button type="button" aria-label={`Delete task: ${task.title}`} onClick={() => update(current => ({ ...current, tasks: current.tasks.filter(item => item.id !== task.id) }))} className="grid size-11 shrink-0 place-items-center rounded-md text-muted hover:bg-sand hover:text-ink"><Icon name="trash" size={16} /></button></li>)}</ul> : <p className="mt-3 text-sm text-muted">No preparation tasks yet. Add your first item below.</p>}
    <form onSubmit={add} className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-t border-line pt-3"><label className="col-span-2"><span className="sr-only">New checklist item</span><input name="task" placeholder="Add a checklist item…" maxLength={180} className={field} required /></label><Label label="Due date (optional)"><input name="due" type="date" className={field} /></Label><button className={`${primary} self-end`} type="submit"><Icon name="plus" size={16} />Add item</button></form>
  </section>
}

function Documents({ record, update }: { record: CaseRecord; update: (fn: (record: CaseRecord) => CaseRecord) => void }) {
  const [selection, setSelection] = useState(record.documents[0]?.id ?? '')
  const [previewOcr, setPreviewOcr] = useState(false)
  const [error, setError] = useState('')
  const [dragging, setDragging] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const selected = record.documents.find(item => item.id === selection)
  const preview = selected ? `private/cases/${record.reference.toLowerCase()}/${selected.id.slice(0, 8)}-${encodeURIComponent(selected.name)}` : ''
  const addFile = (file?: File) => {
    if (!file) return
    if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf') || !file.size) { setError('Choose a non-empty PDF file.'); return }
    const doc = { id: crypto.randomUUID(), name: file.name, size: file.size }
    update(current => ({ ...current, documents: [...current.documents, doc] }))
    setSelection(doc.id); setError(''); setPreviewOcr(false)
  }
  const scanned = Boolean(selected?.needsOcr || previewOcr)
  return <section className={`${panel} min-w-0 border-t-4 border-t-ink p-4 sm:p-5`}><PanelHeading icon="file" title="Grounded PDF intelligence" extra={<Badge>{record.documents.length} {record.documents.length === 1 ? 'PDF' : 'PDFs'}</Badge>} />
    <div onDragOver={event => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); addFile(event.dataTransfer.files[0]) }} className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl border-[1.5px] border-dashed p-3.5 ${dragging ? 'border-bronze-dark bg-gold-wash' : 'border-control bg-wash'}`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-card text-primary"><Icon name="upload" size={19} /></span><div className="min-w-[115px] flex-1"><p className="text-sm font-bold">Drop a PDF here</p><p className="text-sm text-muted">File preview only · no upload</p></div><button onClick={() => picker.current?.click()} className={`${secondary} px-3`}>Choose PDF</button>
      <input ref={picker} type="file" accept=".pdf,application/pdf" hidden onChange={event => { addFile(event.target.files?.[0]); event.target.value = '' }} />
    </div>
    {error && <p role="alert" className="mt-2 rounded-md border-l-2 border-bronze bg-wash p-2 text-sm font-bold text-ink">{error}</p>}
    {record.documents.length > 1 && <div className="mt-3"><Label label="Selected PDF"><select value={selection} onChange={event => { setSelection(event.target.value); setPreviewOcr(false) }} className={field}>{record.documents.map(doc => <option key={doc.id} value={doc.id}>{doc.name}</option>)}</select></Label></div>}
    {selected && <div className="mt-3 rounded-lg border border-line p-3 text-sm"><p className="flex flex-wrap items-center gap-x-2 gap-y-1"><Icon name="file" size={16} className="shrink-0 text-primary" /><strong className="[overflow-wrap:anywhere]">{selected.name}</strong><span className="text-muted">{selected.size >= 1048576 ? `${(selected.size / 1048576).toFixed(1)} MB` : `${Math.max(0.1, selected.size / 1024).toFixed(1)} KB`}</span></p><p className="mt-1 text-muted">Private path preview: <code className="text-sm [overflow-wrap:anywhere]">{preview}</code></p></div>}
    <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 border-t border-line pt-2"><h3 className="flex items-center gap-2 font-display text-xl font-semibold"><Icon name="spark" size={17} className="text-ember" />Grounded AI summary</h3>{selected && !selected.needsOcr && <div className="flex items-center gap-1 text-sm text-muted"><span>Preview OCR fallback</span><Switch checked={previewOcr} label="Preview OCR fallback" onClick={() => setPreviewOcr(value => !value)} /></div>}</div>
    {scanned ? <div role="status" className="mt-2 flex gap-2 rounded-lg border border-marigold bg-honey p-3 text-sm leading-5 text-ink"><Icon name="info" size={17} className="mt-0.5 shrink-0 text-ember" /><div><Badge tone="amber">needs_ocr{previewOcr ? ' · Demo preview' : ''}</Badge><p className="mt-1">Scanned or image-only PDF detected (needs_ocr). No text could be extracted automatically—please upload a text-based PDF or enter key dates/notes manually.</p></div></div> :
      selected?.summary ? <div className="mt-2 grid gap-4">
        <p className="text-sm text-muted">Sample summary · based only on the fictional notice excerpts below.</p>
        <div className="rounded-lg border border-line bg-wash p-3"><h4 className="font-display text-lg font-semibold">Plain-Language Overview</h4><p className="mt-1 text-sm leading-6 text-muted">{selected.summary.overview}</p></div>
        <div><h4 className="mb-1 font-display text-lg font-semibold">Parties &amp; Dates Mentioned</h4><div className="divide-y divide-line">{selected.summary.facts.map(fact => <details key={fact.label} className="text-sm"><summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-sm py-1.5"><span><span className="font-bold">{fact.label}:</span> <span className="text-muted">{fact.value}</span></span><span className="inline-flex items-center gap-1 rounded-md bg-sand px-1.5 py-0.5 font-mono text-xs font-semibold text-ink">{fact.reference}<Icon name="chevron" size={14} /></span></summary><blockquote className="mb-2 border-l-2 border-teal-civic pl-2 text-muted">{fact.quote}</blockquote></details>)}</div></div>
        <div><h4 className="text-sm font-bold">Key Takeaways &amp; Suggested Checklist Items</h4><ul className="mt-1 list-disc pl-5 text-sm leading-6 text-muted">{selected.summary.takeaways.map(item => <li key={item}>{item}</li>)}</ul><ul className="mt-2 grid gap-1.5">{selected.summary.suggestions.map((item, index) => { const source = `${selected.id}-${index}`; const added = record.tasks.some(task => task.source === source); return <li key={item} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg bg-paper px-2.5 py-1 text-sm"><span className="min-w-0 flex-1 basis-40">{item}</span><button disabled={added} onClick={() => update(current => current.tasks.some(task => task.source === source) ? current : { ...current, tasks: [...current.tasks, { id: crypto.randomUUID(), title: item, source, done: false }] })} className={`${secondary} px-2.5 disabled:bg-paper disabled:text-muted`}><Icon name={added ? 'check' : 'plus'} size={15} />{added ? 'Added' : 'Add to Checklist'}</button></li> })}</ul></div>
        <div className="flex gap-2 rounded-lg border-[1.5px] border-dashed border-marigold bg-honey p-3 text-sm leading-5 text-ink"><Icon name="info" size={17} className="mt-0.5 shrink-0 text-ember" /><div><h4 className="font-display text-lg font-semibold">Not Found in Document</h4><p className="mt-1">{selected.summary.absent}</p></div></div>
      </div> : <p className="mt-3 rounded-lg bg-paper p-3 text-sm leading-6 text-muted">{selected ? 'This demo only records file metadata. No text was extracted and no summary was generated for this PDF.' : 'No PDF selected. Choose a PDF to preview its file details.'}</p>}
  </section>
}
function Dialog({ title, close, children, drawer = false }: { title: string; close: () => void; children: ReactNode; drawer?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} onCancel={event => { event.preventDefault(); close() }} onClick={event => { if (event.target === event.currentTarget) close() }} aria-labelledby="dialog-title" className={`max-w-xl border-[1.5px] border-line border-t-4 border-t-flame bg-paper p-0 text-ink backdrop:bg-ink/60 ${drawer ? 'inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full sm:w-[32rem]' : 'm-auto max-h-[90dvh] w-[calc(100%-2rem)] rounded-xl'}`}>
    <div className="p-5 sm:p-7"><div className="mb-5 flex items-center justify-between gap-4 border-b border-line pb-4"><h2 id="dialog-title" className="font-display text-2xl font-semibold">{title}</h2><button type="button" onClick={close} aria-label="Close dialog" className={`${secondary} size-11 shrink-0 px-0`}><Icon name="close" /></button></div>{children}</div>
  </dialog>
}

function Auth({ initialMode, onEnter, onApply, onPreview }: { initialMode: AuthMode; onEnter: (profile: Profile) => void; onApply: (advocate: Advocate) => void; onPreview: (role: Role) => void }) {
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [pending, setPending] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const apply = mode === 'Advocate Registration'
  const signIn = mode === 'Sign In'
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const get = (key: string) => String(data.get(key) ?? '').trim()
    if (apply) {
      onApply({ id: Date.now(), name: get('name'), practice: get('practice'), languages: get('languages'), district: get('district'), availability: get('availability'), enrolment: get('enrolment'), status: 'Pending' })
      setPending(true)
    } else {
      const email = get('email')
      onEnter({ name: get('name') || email.split('@')[0].replace(/[._-]+/g, ' '), email, phone: get('phone'), district: get('district'), language: get('language') })
    }
  }
  return <div className="w-full">
    <p className={`${eyebrow} mb-3 text-ember`}><span className="mr-2 inline-block h-px w-6 align-middle bg-ember" /> Your legal workspace</p>
    <h2 className="font-display text-[clamp(2.4rem,4vw,4.15rem)] leading-[1.05] font-medium tracking-[-.045em]">{signIn ? 'Welcome back.' : apply ? 'Join as an advocate.' : 'Start your case file.'}</h2>
    <p className="mt-3 max-w-md text-sm leading-6 text-muted">{signIn ? 'Sign in to pick up where you left off and prepare for your next step.' : apply ? 'Add your enrolment and practice details for a demo verification review.' : 'Create a demo client profile to organise cases, documents, and consultations.'}</p>
    <div role="group" aria-label="Authentication options" className="mt-6 mb-6 grid grid-cols-1 gap-1 rounded-xl border-[1.5px] border-line bg-sand p-1 min-[420px]:grid-cols-[.77fr_1.2fr_1.17fr]">{(['Sign In', 'Create Client Account', 'Advocate Registration'] as const).map(item => <button type="button" key={item} aria-pressed={mode === item} onClick={() => { setMode(item); setPending(false); setShowPassword(false) }} className={`${btn} px-1.5 leading-tight ${mode === item ? 'bg-ink text-card shadow-sm' : 'text-muted hover:bg-card'}`}>{item}</button>)}</div>
    {pending ? <div role="status" className="rounded-xl border-[1.5px] border-marigold bg-honey p-5"><Badge tone="amber">Pending Admin Verification</Badge><p className="mt-3 text-sm text-ink">Your demo application was submitted. You can review it in the Admin workspace during this session.</p><button type="button" onClick={() => onPreview('Admin')} className={`${secondary} mt-4`}>Open Admin workspace <Icon name="arrow" size={16} /></button></div> :
      <form key={mode} onSubmit={submit} className="grid gap-4">
        {!signIn && <Label label="Full name"><input name="name" required className={`${field} min-h-12`} placeholder={apply ? 'e.g. Farah Khan' : 'e.g. Aditi Sharma'} autoComplete="name" /></Label>}
        <Label label="Email address"><input name="email" type="email" required className={`${field} min-h-12`} placeholder="you@example.com" autoComplete="email" /></Label>
        {!apply && <div className="relative"><Label label="Password"><input name="password" type={showPassword ? 'text' : 'password'} minLength={8} required className={`${field} min-h-12 pr-14`} placeholder="At least 8 characters" autoComplete={signIn ? 'current-password' : 'new-password'} /></Label><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)} className="absolute right-0.5 bottom-0.5 grid size-11 place-items-center rounded-lg text-muted hover:bg-sand"><Icon name="eye" size={18} /></button></div>}
        {!signIn && !apply && <div className="grid gap-4 sm:grid-cols-2"><Label label="Phone"><input type="tel" name="phone" required className={field} autoComplete="tel" /></Label><Label label="Preferred language"><select className={field} name="language" required defaultValue=""><option value="" disabled>Select language</option>{['English', 'Hindi', 'Kannada', 'Marathi', 'Tamil', 'Telugu', 'Urdu'].map(language => <option key={language}>{language}</option>)}</select></Label></div>}
        {!signIn && <Label label="District"><input name="district" required className={field} placeholder="e.g. Bengaluru Urban" /></Label>}
        {apply && <><Label label="Bar / enrolment number"><input name="enrolment" required className={`${field} font-mono`} placeholder="e.g. KAR/1184/2015" /></Label><div className="grid gap-4 sm:grid-cols-2"><Label label="Practice areas"><input name="practice" required className={field} placeholder="e.g. Civil, Tenancy" /></Label><Label label="Languages"><input name="languages" required className={field} placeholder="e.g. Kannada, English" /></Label></div><Label label="Availability note"><textarea name="availability" required className={`${field} py-2`} placeholder="e.g. Weekday mornings" /></Label></>}
        <button type="submit" className={`${primary} mt-1 min-h-12 justify-between`}>{apply ? 'Submit for verification' : mode}<Icon name="arrow" size={18} /></button>
        <div className="mt-2 flex items-start gap-2.5 rounded-lg border border-line bg-sand px-3.5 py-3 text-sm leading-5 text-muted"><Icon name="lock" size={17} className="mt-0.5 shrink-0 text-ember" /><p><strong className="text-ink">Demo only.</strong> Use fictional details{apply ? '' : ' and a dummy password'}. Nothing is sent or stored on a server.</p></div>
      </form>}
  </div>
}

const features: { icon: IconName; title: string; copy: string }[] = [
  { icon: 'folder', title: 'Organise cases', copy: 'Dates, documents, and next steps in one place.' },
  { icon: 'file', title: 'Read with clarity', copy: 'Plain-language summaries grounded in the PDF.' },
  { icon: 'people', title: 'Find an advocate', copy: 'Browse profiles and request a consultation.' },
]

function Landing({ initialMode, onEnter, onApply, onPreview }: { initialMode: AuthMode; onEnter: (profile: Profile) => void; onApply: (advocate: Advocate) => void; onPreview: (role: Role) => void }) {
  return <main className="grid min-h-[calc(100dvh-65px)] flex-1 min-[900px]:grid-cols-[55fr_45fr]">
    <section aria-label="About NYAYA" className="relative isolate flex flex-col overflow-hidden bg-ink px-5 py-6 text-card sm:px-9 sm:py-8 lg:px-[clamp(2rem,4.5vw,5.75rem)] lg:py-10">
      <ArchArt className="right-[-12%] bottom-[-12%] w-[min(80%,40rem)] opacity-65 sm:right-[-8%] sm:bottom-[-9%] sm:opacity-80" />
      <div className="relative flex items-center justify-between gap-3"><Brand light /><span className="hidden border-l border-card/30 pl-3 font-mono text-sm tracking-[.08em] text-on-navy sm:block">THE CIVIC WORKSPACE</span></div>
      <div className="relative mt-10 lg:mt-[clamp(3rem,7vh,6.5rem)]">
        <p className={`${eyebrow} mb-5 flex items-center gap-2 text-flame-light`}><span className="size-2 rotate-45 bg-flame-light" /> Legal clarity, by design</p>
        <h1 className="font-display text-[clamp(2.55rem,4.4vw,5.5rem)] leading-[1.02] font-medium tracking-[-.052em]"><span className="block">Organise every paper.</span><span className="block">Understand every clause.</span><em className="block font-medium text-flame-light">Meet the right advocate.</em></h1>
        <p className="mt-5 max-w-md text-sm leading-6 text-on-navy sm:text-base">{tagline}</p>
      </div>
      <div className="relative mt-7 grid gap-4 border-t border-card/25 pt-5 sm:grid-cols-3 lg:mt-9 lg:pt-6">{features.map((feature, index) => <article key={feature.title} className="min-w-0 rounded-lg bg-ink/80"><div className="mb-2 flex items-center gap-2 text-gold-light"><Icon name={feature.icon} size={18} /><span className="font-mono text-sm">0{index + 1}</span></div><h2 className="font-display text-lg font-medium">{feature.title}</h2><p className="mt-1 text-sm leading-5 text-on-navy">{feature.copy}</p></article>)}</div>
      <div className="relative mt-auto pt-7 lg:pt-10"><p className="mb-2.5 text-sm font-bold text-card">Explore Demo Workspace as:</p><div className="flex flex-wrap gap-2" role="group" aria-label="Explore Demo Workspace">{roles.map(role => <button key={role} onClick={() => onPreview(role)} className={`${btn} rounded-full border border-gold-light/55 bg-ink px-3.5 text-card hover:border-gold-light hover:text-gold-light focus-visible:outline-gold-light`}><Icon name={role === 'Client' ? 'user' : role === 'Advocate' ? 'scale' : 'shield'} size={16} />{role}<Icon name="arrow" size={14} /></button>)}</div></div>
    </section>
    <section aria-label="NYAYA account" className="grid min-w-0 grid-rows-[auto_1fr] bg-paper px-5 py-6 sm:px-9 sm:py-8 lg:px-[clamp(2rem,4.9vw,6.5rem)] lg:py-10">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-sm tracking-wide text-muted">ACCOUNT ACCESS</span><DemoBadge /></div>
      <div className="flex items-center justify-center py-8 lg:py-10"><div className="w-full max-w-[32rem]"><Auth initialMode={initialMode} onEnter={onEnter} onApply={onApply} onPreview={onPreview} /></div></div>
    </section>
  </main>
}

const nowInIndia = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date())
const isUpcoming = (slot: Pick<TimeSlot, 'date' | 'start'>) => `${slot.date} ${slot.start}` > nowInIndia()
const statusTone = (status: Booking['status'] | Advocate['status']) => status === 'Pending' ? 'amber' : status === 'Accepted' || status === 'Approved' ? 'green' : 'red'

function PortalHero({ eyebrow: section, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <section className="relative isolate overflow-hidden rounded-xl border-l-[3px] border-bronze bg-ink px-5 py-6 text-card shadow-tactile sm:px-7 sm:py-7">
    <ArchArt className="right-4 -bottom-32 hidden w-72 opacity-65 sm:block" /><div className="relative flex flex-wrap items-end justify-between gap-4"><div className="max-w-xl"><p className={`${eyebrow} mb-2 flex items-center gap-2 text-gold-light`}><Icon name="scale" size={16} />{section}</p><h1 className="font-display text-[clamp(2.25rem,4vw,4.2rem)] leading-tight font-medium tracking-[-.045em]">{title}</h1><p className="mt-2 max-w-lg text-sm leading-6 text-on-navy">{description}</p></div>{action}</div>
  </section>
}

function AppointmentRows({ items, label, caseLabel, actions }: { items: Booking[]; label: (item: Booking) => string; caseLabel: (item: Booking) => string; actions?: (item: Booking) => ReactNode }) {
  return <ul className="divide-y divide-line">{items.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
    <div className="flex min-w-0 flex-1 items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-wash text-primary"><Icon name="calendar" size={18} /></span><div className="min-w-0 text-sm [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><h3 className="font-display text-lg font-semibold">{label(item)}</h3><Badge tone={statusTone(item.status)}>{item.status}</Badge></div>
      <p className="mt-1 font-mono text-muted">{slotLabel(item)}</p><p className="mt-1 text-muted"><strong className="text-ink">Case:</strong> {caseLabel(item)}</p>{item.notes && <p className="mt-1 max-w-2xl whitespace-pre-wrap text-muted">{item.notes}</p>}
    </div></div>
    {actions?.(item)}
  </li>)}</ul>
}

function Directory({ advocates, openSlots, bookings, cases, book, cancel }: { advocates: Advocate[]; openSlots: (id: number) => TimeSlot[]; bookings: Booking[]; cases: CaseRecord[]; book: (id: number, slotId?: string) => void; cancel: (id: number) => void }) {
  const [search, setSearch] = useState('')
  const [district, setDistrict] = useState('')
  const [practice, setPractice] = useState('')
  const [language, setLanguage] = useState('')
  const approved = advocates.filter(item => item.status === 'Approved')
  const filters = [
    { label: 'District', value: district, set: setDistrict, all: 'All districts', options: approved.map(item => item.district) },
    { label: 'Practice area', value: practice, set: setPractice, all: 'All practice areas', options: approved.flatMap(item => splitTags(item.practice)) },
    { label: 'Language', value: language, set: setLanguage, all: 'All languages', options: approved.flatMap(item => splitTags(item.languages)) },
  ]
  const results = approved.filter(item => (!district || item.district === district) && (!practice || splitTags(item.practice).includes(practice)) && (!language || splitTags(item.languages).includes(language)) && `${item.name} ${item.enrolment} ${item.district} ${item.practice} ${item.languages}`.toLowerCase().includes(search.trim().toLowerCase()))
  const reset = () => { setSearch(''); setDistrict(''); setPractice(''); setLanguage('') }
  return <div className="grid gap-5">
    <PortalHero eyebrow="Client workspace" title="Find an advocate" description="Browse verified demo profiles and request a consultation in a time slot that works for you." action={<a href="#my-appointments" className={secondary}><Icon name="calendar" size={17} />My appointments<Icon name="arrow" size={16} /></a>} />
    <div className={`${panel} grid items-end gap-3 bg-sand p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))_auto]`}>
      <Label label="Search advocates"><span className="relative block"><Icon name="search" size={17} className="pointer-events-none absolute top-3.5 left-3 text-muted" /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, enrolment ID, or keyword…" className={`${field} pl-9`} /></span></Label>
      {filters.map(filter => <Label key={filter.label} label={filter.label}><select value={filter.value} onChange={event => filter.set(event.target.value)} className={field}><option value="">{filter.all}</option>{[...new Set(filter.options)].sort().map(option => <option key={option}>{option}</option>)}</select></Label>)}
      <button className={secondary} onClick={reset}>Clear filters</button>
    </div>
    <section aria-labelledby="directory-title"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 id="directory-title" className="font-display text-2xl font-semibold">Advocate directory</h2><p role="status" className="font-mono text-sm text-muted">{results.length} {results.length === 1 ? 'advocate' : 'advocates'} found</p></div>
      {results.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{results.map(item => {
        const open = openSlots(item.id)
        return <article key={item.id} className={`${panel} flex min-w-0 flex-col overflow-hidden border-t-4 border-t-teal-civic`}>
          <div className="border-b border-line bg-mint p-4 sm:px-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><span className="flex items-center gap-1.5 font-mono text-sm text-teal-deep"><Icon name="shield" size={16} /> Advocate credential</span><Badge tone="green">Verified Advocate</Badge></div><div className="flex min-w-0 items-center gap-2.5"><span className="grid size-12 shrink-0 place-items-center rounded-full border border-teal-deep/30 bg-card font-display text-xl font-semibold text-teal-deep">{avatarText(item.name)}</span><div className="min-w-0"><h3 className="font-display text-xl font-semibold [overflow-wrap:anywhere]">Adv. {item.name}</h3><p className="font-mono text-sm text-muted [overflow-wrap:anywhere]">{item.enrolment}</p></div></div></div>
          <div className="flex flex-1 flex-col p-4 sm:p-5"><dl className="mb-4 grid gap-2 text-sm"><div className="flex items-start gap-2 text-ink"><Icon name="scale" size={16} className="mt-0.5 shrink-0" /><dt className="sr-only">Practice areas</dt><dd className="font-bold [overflow-wrap:anywhere]">{item.practice}</dd></div><div><dt className="sr-only">District and languages</dt><dd className="flex flex-wrap gap-1.5"><span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-1 text-sm text-ink"><Icon name="pin" size={14} />{item.district}</span>{splitTags(item.languages).map(language => <span key={language} className="rounded-full bg-wash px-2 py-1 text-sm text-ink">{language}</span>)}</dd></div></dl>
          <div className="mt-auto border-t border-dashed border-ink/25 pt-3"><p className="flex items-center gap-2 text-sm font-bold"><Icon name="clock" size={16} className="text-primary" />Available slots <span className="font-normal text-muted">· IST</span></p>
            {open.length ? <div className="mt-2 flex flex-wrap gap-1.5">{open.slice(0, 2).map(slot => <button key={slot.id} aria-label={`Book Adv. ${item.name}: ${slotLabel(slot)}`} onClick={() => book(item.id, slot.id)} className={`${btn} rounded-full border border-teal-civic/40 bg-mint px-2.5 font-mono text-teal-deep hover:bg-sand`}>{shortDate(slot.date)} · {slot.start}</button>)}</div> : <p className="mt-2 min-h-11 text-sm text-muted">No open consultation slots yet.</p>}
          </div>
          <button type="button" disabled={!open.length} onClick={() => book(item.id)} className={`${primary} mt-4 justify-between disabled:border-line disabled:bg-paper disabled:text-muted disabled:shadow-none`}>{open.length ? 'Book appointment' : 'No slots available'}<Icon name="arrow" size={16} /></button></div>
        </article>
      })}</div> : <Empty icon="people" title="No advocates found" description="Try a different search or reset the filters." action={<button className={primary} onClick={reset}>Clear filters</button>} />}
    </section>
    <section id="my-appointments" tabIndex={-1} className={`${panel} scroll-mt-5 overflow-hidden border-t-4 border-t-ink`}><div className="border-b border-line bg-wash p-4 sm:px-5"><PanelHeading icon="calendar" title="My appointments" extra={<Badge>{bookings.length} total</Badge>} /></div>
      {bookings.length ? <AppointmentRows items={bookings} label={item => `Adv. ${advocates.find(person => person.id === item.advocateId)?.name ?? 'Demo Advocate'}`} caseLabel={item => cases.find(record => record.id === item.caseId)?.title ?? 'No case linked'} actions={item => item.status !== 'Declined' && <button onClick={() => cancel(item.id)} className={secondary} aria-label={`Cancel appointment on ${slotLabel(item)}`}>Cancel</button>} /> : <p className="p-5 text-sm text-muted">No appointments yet. Choose an available slot to request one.</p>}
    </section>
  </div>
}

function BookingForm({ choices, initialSlot, cases, submit, close }: { choices: TimeSlot[]; initialSlot?: string; cases: CaseRecord[]; submit: (slotId: string, caseId: number | undefined, share: boolean, notes: string) => void; close: () => void }) {
  const [caseId, setCaseId] = useState('')
  const [share, setShare] = useState(false)
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    submit(String(data.get('slot') ?? ''), caseId ? Number(caseId) : undefined, share, String(data.get('notes') ?? '').trim())
  }
  return <form className="grid gap-4" onSubmit={send}>
    <p className="text-sm text-muted">Your appointment stays pending until the advocate responds. All times are in India Standard Time.</p>
    <Label label="Available time slot"><select name="slot" required defaultValue={initialSlot ?? ''} className={field}><option value="" disabled>Choose a slot</option>{choices.map(slot => <option key={slot.id} value={slot.id}>{slotLabel(slot)}</option>)}</select></Label>
    <Label label="Link a case (optional)"><select className={field} value={caseId} onChange={event => { setCaseId(event.target.value); setShare(false) }}><option value="">No case linked</option>{cases.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></Label>
    {caseId && <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-paper px-3 py-1.5"><div><p className="text-sm font-bold">Share this case and its documents</p><p className="text-sm text-muted">{cases.find(item => item.id === Number(caseId))?.sharedBookingId ? 'Turning this on replaces the current demo share.' : 'Leave off to keep the case private.'}</p></div><Switch label="Share linked case with this advocate" checked={share} onClick={() => setShare(value => !value)} /></div>}
    <Label label="Booking notes (optional)"><textarea name="notes" rows={3} maxLength={500} placeholder="What would you like to discuss? Use demo information only." className={`${field} py-2`} /></Label>
    <div className="flex flex-wrap justify-end gap-2"><button type="button" className={secondary} onClick={close}>Cancel</button><button className={primary} type="submit">Request appointment<Icon name="arrow" size={16} /></button></div>
  </form>
}

function VerificationQueue({ advocates, decide, apply }: { advocates: Advocate[]; decide: (id: number, status: 'Approved' | 'Rejected') => void; apply: () => void }) {
  const [filter, setFilter] = useState<Advocate['status']>('Pending')
  const statuses = ['Pending', 'Approved', 'Rejected'] as const
  const items = advocates.filter(item => item.status === filter)
  return <div className="grid gap-5">
    <PortalHero eyebrow="Admin portal" title="Advocate verification" description="Review demo enrolment details and decide which applicants appear in the client directory." />
    <div role="group" aria-label="Filter verification queue" className="grid gap-3 sm:grid-cols-3">{statuses.map(status => <button key={status} aria-pressed={filter === status} onClick={() => setFilter(status)} className={`${panel} flex min-h-16 items-center justify-between gap-3 border-l-4 px-4 py-2 text-left text-sm font-bold ${status === 'Pending' ? 'border-l-marigold' : status === 'Approved' ? 'border-l-teal-civic' : 'border-l-flame'} ${filter === status ? 'bg-wash ring-1 ring-ink/30' : 'hover:bg-sand'}`}><span className="flex items-center gap-2"><Icon name={status === 'Pending' ? 'clock' : status === 'Approved' ? 'shield' : 'close'} size={18} />{status}</span><span className="font-display text-3xl font-medium">{advocates.filter(item => item.status === status).length}</span></button>)}</div>
    <section aria-labelledby="verification-title"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 id="verification-title" className="font-display text-xl font-extrabold">Advocate verification queue</h2><Badge tone={statusTone(filter)}>{items.length} {filter.toLowerCase()}</Badge></div>
      {items.length ? <div className="grid gap-3">{items.map(item => <article key={item.id} className={`${panel} flex flex-wrap items-center justify-between gap-4 border-l-4 p-4 sm:p-5 ${item.status === 'Pending' ? 'border-l-marigold' : item.status === 'Approved' ? 'border-l-teal-civic' : 'border-l-flame'}`}>
        <div className="flex min-w-0 flex-1 basis-64 items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-sand font-display text-lg font-semibold text-primary">{avatarText(item.name)}</span><div className="min-w-0 [overflow-wrap:anywhere]"><div className="flex flex-wrap items-center gap-2"><h3 className="font-display text-xl font-semibold">Adv. {item.name}</h3><Badge tone={statusTone(item.status)}>{item.status}</Badge></div><p className="mt-1 text-sm text-muted"><strong className="text-ink">Enrolment:</strong> <span className="font-mono">{item.enrolment}</span> · {item.district}</p><p className="mt-1 text-sm text-muted"><strong className="text-ink">Practice:</strong> {item.practice} <span aria-hidden="true">·</span> <strong className="text-ink">Languages:</strong> {item.languages}</p><p className="mt-1 text-sm text-muted">{item.availability}</p></div></div>
        {item.status === 'Pending' && <div className="flex flex-wrap gap-2"><button className={`${secondary} border-bronze/65`} aria-label={`Reject ${item.name}`} onClick={() => decide(item.id, 'Rejected')}>Reject</button><button className={primary} aria-label={`Approve ${item.name}`} onClick={() => decide(item.id, 'Approved')}><Icon name="check" size={16} />Approve</button></div>}
      </article>)}</div> : <Empty icon="shield" title={`No ${filter.toLowerCase()} applications`} description="Applications appear here when they match this status." action={<button className={secondary} onClick={filter === 'Pending' ? apply : () => setFilter('Pending')}>{filter === 'Pending' ? 'Open application form' : 'Show pending applications'}</button>} />}
    </section>
  </div>
}

export default function App() {
  const [role, setRole] = useState<Role>('Client')
  const [portalAdvocateId, setPortalAdvocateId] = useState(1)
  const [view, setView] = useState<View>('cases')
  const [cases, setCases] = useState(initialCases)
  const [advocates, setAdvocates] = useState(initialAdvocates)
  const [bookings, setBookings] = useState(initialBookings)
  const [slots, setSlots] = useState(initialSlots)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [landing, setLanding] = useState(true)
  const [authMode, setAuthMode] = useState<AuthMode>('Sign In')
  const [modal, setModal] = useState<ModalState | null>(null)
  const [query, setQuery] = useState('')
  const [selectedCaseId, setSelectedCaseId] = useState(initialCases[0].id)
  const [notice, setNotice] = useState('')
  const [selectedDoc, setSelectedDoc] = useState<number | null>(null)
  const switchRole = (next: Role) => {
    setRole(next); setView(nav[next][0].id); setLanding(false); setQuery(''); setNotice('')
    window.scrollTo(0, 0)
  }
  const openAuth = (mode: AuthMode = 'Sign In') => { setAuthMode(mode); setProfile(null); setLanding(true); setNotice(''); window.scrollTo(0, 0) }
  const changeView = (next: View) => { setView(next); setQuery(''); setNotice('') }
  const portalAdvocate = advocates.find(item => item.id === portalAdvocateId)!
  const clientName = profile?.name || 'Aditi Sharma'
  const name = role === 'Client' ? clientName : role === 'Advocate' ? portalAdvocate.name : 'Demo Admin'
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map(word => word[0].toUpperCase()).join('')
  const clientAppointments = bookings.filter(booking => booking.client === clientName)
  const clientBookings = clientAppointments.filter(booking => booking.status !== 'Declined' && isUpcoming({ ...booking, start: booking.end }))
  const advocateBookings = bookings.filter(booking => booking.advocateId === portalAdvocateId)
  const slotBooking = (id: string) => bookings.find(item => item.slotId === id && item.status !== 'Declined')
  const sortedSlots = (id: number) => slots.filter(slot => slot.advocateId === id && isUpcoming(slot)).sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`))
  const openSlots = (id: number) => sortedSlots(id).filter(slot => !slotBooking(slot.id))
  const portalSlots = sortedSlots(portalAdvocateId)
  const sharedBy = (record: CaseRecord) => {
    const booking = bookings.find(item => item.id === record.sharedBookingId && item.status !== 'Declined' && isUpcoming({ ...item, start: item.end }))
    return booking && advocates.find(item => item.id === booking.advocateId)
  }
  const sharedCases = cases.filter(item => sharedBy(item)?.id === portalAdvocateId)
  const visibleCases = sharedCases.filter(item => [item.title, item.reference, item.court].some(value => value.toLowerCase().includes(query.toLowerCase().trim())))
  const selectedCase = cases.find(item => item.id === selectedCaseId) ?? cases[0]
  const updateCase = (fn: (record: CaseRecord) => CaseRecord) => setCases(current => current.map(item => item.id === selectedCase.id ? fn(item) : item))
  const sharedAdvocate = sharedBy(selectedCase)
  const activeCase = modal?.kind === 'case' ? sharedCases.find(item => item.id === modal.id) : undefined
  const editingCase = modal?.kind === 'edit' ? cases.find(item => item.id === modal.id) : undefined
  const activeAdvocate = modal?.kind === 'book' ? advocates.find(item => item.id === modal.id) : undefined
  const bookingOptions = activeAdvocate ? openSlots(activeAdvocate.id) : []
  const close = () => setModal(null)
  const save = (message: string) => { setNotice(message); close() }
  const onEnter = (person: Profile) => { setProfile(person); switchRole('Client'); close(); setNotice('You’re signed in to the demo workspace.') }
  const onApply = (person: Advocate) => setAdvocates(current => [...current, person])
  const sendBooking = (slotId: string, caseId: number | undefined, share: boolean, notes: string) => {
    const slot = bookingOptions.find(item => item.id === slotId)
    if (!slot) return
    const id = Date.now()
    setBookings(current => [{ id, slotId, advocateId: slot.advocateId, client: clientName, date: slot.date, start: slot.start, end: slot.end, status: 'Pending', caseId, notes }, ...current])
    if (share && caseId) setCases(current => current.map(item => item.id === caseId ? { ...item, sharedBookingId: id } : item))
    save('Appointment requested. It will remain pending until the advocate responds.')
  }
  const decideBooking = (id: number, status: 'Accepted' | 'Declined') => {
    setBookings(current => current.map(item => item.id === id && item.status === 'Pending' ? { ...item, status } : item))
    if (status === 'Declined') setCases(current => current.map(item => item.sharedBookingId === id ? { ...item, sharedBookingId: undefined } : item))
    setNotice(status === 'Accepted' ? 'Appointment accepted.' : 'Appointment declined. The slot is open again.')
  }
  const cancelBooking = (id: number) => {
    setBookings(current => current.filter(item => item.id !== id))
    setCases(current => current.map(item => item.sharedBookingId === id ? { ...item, sharedBookingId: undefined } : item))
    setNotice('Appointment cancelled.')
  }
  const saveSlot = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const slot = { id: crypto.randomUUID(), advocateId: portalAdvocateId, date: String(data.get('date')), start: String(data.get('start')), end: String(data.get('end')) }
    const message = !isUpcoming(slot) ? 'Choose a future start time in IST.' : slot.end <= slot.start ? 'End time must be after start time.' : slots.some(item => item.advocateId === slot.advocateId && item.date === slot.date && slot.start < item.end && slot.end > item.start) ? 'This window overlaps an existing slot.' : ''
    if (message) {
      const input = event.currentTarget.elements.namedItem('end') as HTMLInputElement
      input.setCustomValidity(message); input.reportValidity(); return
    }
    setSlots(current => [...current, slot]); save('Open consultation slot added to the directory.')
  }
  const search = (placeholder: string) => <label className="relative block w-full sm:w-56"><Icon name="search" size={17} className="pointer-events-none absolute top-3.5 left-3 text-muted" /><input aria-label={placeholder} placeholder={placeholder} value={query} onChange={event => setQuery(event.target.value)} className={`${field} pl-9`} /></label>
  const saveCase = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const text = (key: string) => String(data.get(key) ?? '').trim()
    const details = { title: text('title'), court: text('court'), cnr: text('cnr'), nextDate: text('nextDate'), notes: text('notes') }
    if (!details.title || !details.court) {
      const input = event.currentTarget.elements.namedItem(!details.title ? 'title' : 'court') as HTMLInputElement
      input.setCustomValidity('Enter a value, not just spaces.'); input.reportValidity(); return
    }
    if (editingCase) {
      const status = text('status') as CaseRecord['status']
      setCases(current => current.map(item => item.id === editingCase.id ? { ...item, ...details, status } : item))
      save('Manual case details updated.')
    } else {
      const id = Date.now()
      setCases(current => [{ ...details, id, reference: `NYA-${String(current.length + 1).padStart(3, '0')}`, date: relativeDate(), status: 'Active', documents: [], tasks: [] }, ...current])
      setSelectedCaseId(id); save('Case added to your demo workspace.')
    }
  }

  return <div className="flex min-h-screen flex-col">
    {!landing && <header className="mx-auto w-full max-w-[1570px] px-4 pt-4 sm:px-7 lg:px-9"><div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border-[1.5px] border-line bg-card p-2.5 shadow-tactile sm:rounded-[2rem] sm:px-3.5">
      <div className="flex min-w-0 items-center gap-3"><Brand /><p className="hidden max-w-[16rem] border-l border-line pl-3 text-sm leading-tight text-muted 2xl:block">{tagline}</p></div>
      <div role="group" aria-label="Preview role" className="order-last flex max-w-full flex-wrap items-center gap-1 rounded-full border border-line bg-sand p-1 sm:order-none">{roles.map(item => <button key={item} type="button" aria-pressed={role === item} onClick={() => { if (item !== role) switchRole(item) }} className={`${btn} rounded-full px-3.5 ${role === item ? 'bg-ink text-card' : 'text-muted hover:bg-card'}`}>{item}</button>)}</div>
      <div className="flex flex-wrap items-center gap-2 sm:gap-3"><DemoBadge /><button aria-label={profile ? 'Sign out' : 'Open sign in and account options'} title={profile ? 'Sign out' : 'Sign in / Create account'} onClick={() => openAuth()} className="grid size-11 place-items-center rounded-full border-[1.5px] border-line bg-wash font-mono text-sm font-semibold text-ink hover:bg-sand">{initials}</button></div>
    </div></header>}

    {landing ? <Landing initialMode={authMode} onEnter={onEnter} onApply={onApply} onPreview={switchRole} /> :
      <div className="mx-auto flex w-full max-w-[1570px] flex-1 flex-col px-4 sm:px-7 lg:px-9">
        <div className="mt-4 flex flex-wrap items-end justify-between gap-2 border-b-[1.5px] border-line pb-2">
          <nav aria-label={`${role} workspace`} className="flex flex-wrap gap-1.5">{nav[role].map(item => <button key={item.id} onClick={() => changeView(item.id)} aria-current={view === item.id ? 'page' : undefined} className={`flex min-h-11 items-center gap-2 rounded-lg border border-b-2 px-3 text-left text-sm font-bold ${view === item.id ? 'border-line border-b-bronze bg-card text-ink' : 'border-transparent text-muted hover:bg-sand'}`}><Icon name={item.icon} size={18} className="shrink-0" />{item.label}</button>)}</nav>
          {role === 'Advocate' && <label className="flex max-w-full flex-wrap items-center gap-2 text-sm font-bold"><span>Preview advocate</span><select value={portalAdvocateId} onChange={event => { setPortalAdvocateId(Number(event.target.value)); setQuery(''); setNotice('') }} className={`${field} w-auto max-w-full`}>{advocates.filter(item => item.status === 'Approved').map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
        </div>

        <main id="workspace" className="min-w-0 flex-1 py-5 lg:py-6">
            <div className="mb-4 flex flex-wrap items-center gap-2 font-mono text-sm text-muted"><span>{role} workspace</span><Icon name="right" size={13} /><span className="font-semibold text-ink">{nav[role].find(item => item.id === view)?.label}</span></div>
            {notice && <div role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-teal-civic/35 bg-mint px-4 py-3 text-sm font-bold text-teal-deep"><Icon name="check" size={17} />{notice}</div>}
            {view === 'cases' && <section aria-labelledby="client-workspace-title">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h1 id="client-workspace-title" className="font-display text-[clamp(2.4rem,4.2vw,4.45rem)] leading-none font-medium tracking-[-.045em]">Client workspace</h1><p className="mt-2 text-sm text-muted">Organise your cases, prepare for what’s next, and review your documents.</p></div><p className={`${eyebrow} flex items-center gap-2 text-ember`}><span className="size-2 rotate-45 bg-flame" /> Personal case files</p></div>
              <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)]">
                <CaseSidebar key={cases.length} records={cases} selected={selectedCase.id} select={id => { setSelectedCaseId(id); setNotice('') }} add={() => setModal({ kind: 'new' })} sharedBy={sharedBy} />
                <div className="min-w-0">
                  <section aria-label="Selected case" className="relative isolate mb-4 overflow-hidden rounded-xl border-l-4 border-flame bg-ink p-4 text-card shadow-tactile sm:px-6 sm:py-5">
                    <ArchArt className="right-2 -bottom-36 hidden w-80 opacity-65 sm:block" /><div className="relative flex flex-wrap items-end justify-between gap-3"><div className="min-w-0"><div className="mb-2 flex flex-wrap items-center gap-2"><span className="rounded-full border border-gold-light/60 px-2.5 py-1 text-xs font-bold text-gold-light">Manual Entry</span><span className="font-mono text-sm text-card">{selectedCase.reference}</span></div><h2 className="font-display text-[clamp(1.75rem,3.3vw,3.3rem)] leading-tight font-medium tracking-[-.035em] [overflow-wrap:anywhere]">{selectedCase.title}</h2><p className="mt-1 flex items-start gap-1.5 text-sm text-on-navy"><Icon name="pin" size={15} className="mt-0.5 shrink-0" /><span className="[overflow-wrap:anywhere]">{selectedCase.court}</span></p></div><button onClick={() => setModal({ kind: 'edit', id: selectedCase.id })} className={`${secondary} px-3 focus-visible:outline-gold-light`}>Edit details</button></div>
                  </section>
                  <section aria-label="Case sharing" className={`${panel} mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-l-4 px-4 py-2 ${sharedAdvocate ? 'border-l-teal-civic bg-mint' : 'border-l-marigold bg-sand'}`}>
                    <div className="flex min-w-0 items-center gap-2"><Icon name={sharedAdvocate ? 'people' : 'shield'} size={20} className="shrink-0 text-teal-deep" /><div><p className="text-sm font-bold">Share Case with Booked Advocate</p><p role="status" className={`text-sm ${sharedAdvocate ? 'text-teal-deep' : 'text-muted'}`}>{sharedAdvocate ? `Access: You and Adv. ${sharedAdvocate.name}` : 'Access: Only you'}</p></div></div>
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">{sharedAdvocate && clientBookings.length > 1 && <select aria-label="Booked advocate" className={`${field} w-auto max-w-full`} value={selectedCase.sharedBookingId} onChange={event => { const id = Number(event.target.value); updateCase(current => ({ ...current, sharedBookingId: id })) }}>{clientBookings.map(booking => <option key={booking.id} value={booking.id}>Adv. {advocates.find(item => item.id === booking.advocateId)?.name} · {formatDate(booking.date)}</option>)}</select>}
                    {(clientBookings.length > 0 || sharedAdvocate) ? <Switch label="Share Case with Booked Advocate" checked={Boolean(sharedAdvocate)} onClick={() => updateCase(current => ({ ...current, sharedBookingId: sharedAdvocate ? undefined : clientBookings[0]?.id }))} /> : <button onClick={() => changeView('find')} className="min-h-11 text-left text-sm font-bold text-primary underline">Book an advocate to enable sharing</button>}</div>
                  </section>
                  <div className="grid min-w-0 items-start gap-4 min-[1180px]:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]">
                    <div className="grid min-w-0 gap-4"><Checklist key={selectedCase.id} record={selectedCase} update={updateCase} /><section className={`${panel} min-w-0 border-t-4 border-t-marigold p-4 sm:p-5`}>
                      <PanelHeading icon="folder" title="Case overview" />
                      <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
                        <div className="min-w-0"><dt className="text-muted">Court / district</dt><dd className="mt-0.5 font-bold [overflow-wrap:anywhere]">{selectedCase.court}</dd></div>
                        <div className="min-w-0"><dt className="text-muted">CNR number</dt><dd className="mt-0.5 font-mono font-semibold [overflow-wrap:anywhere]">{selectedCase.cnr || 'Not entered'}</dd></div>
                        <div><dt className="text-muted">Next date</dt><dd className="mt-0.5 w-fit rounded-md bg-gold-wash px-1.5 py-0.5 font-mono font-semibold text-bronze-dark">{selectedCase.nextDate ? formatDate(selectedCase.nextDate) : 'Not entered'}</dd></div>
                        <div><dt className="text-muted">Case status</dt><dd className="mt-0.5 font-bold">{selectedCase.status}</dd></div>
                        <div className="col-span-2 min-w-0"><dt className="text-muted">Hearing note</dt><dd className="mt-0.5 font-bold whitespace-pre-wrap [overflow-wrap:anywhere]">{selectedCase.notes || 'No note entered.'}</dd></div>
                      </dl>
                    </section></div>
                    <Documents key={selectedCase.id} record={selectedCase} update={updateCase} />
                  </div>
                </div>
              </div>
            </section>}
            {view === 'shared' && <div className="grid gap-5">
              <PortalHero eyebrow="Advocate portal" title="Shared cases & documents" description={`Review case records and sample document summaries explicitly shared with Adv. ${portalAdvocate.name}.`} />
              <section aria-labelledby="cases-title"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 id="cases-title" className="font-display text-xl font-extrabold">Shared case records</h2>{search('Search shared cases…')}</div>
                {visibleCases.length ? <div className="grid gap-3">{visibleCases.map(item => {
                  const done = item.tasks.filter(task => task.done).length
                  return <article key={item.id} className={`${panel} flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5`}><div className="min-w-0 flex-1 basis-60"><div className="mb-2 flex flex-wrap items-center gap-2"><span className="grid size-9 place-items-center rounded-lg bg-wash text-ink"><Icon name="folder" size={18} /></span><h3 className="font-display text-base font-extrabold [overflow-wrap:anywhere]">{item.title}</h3><Badge>Manual Entry</Badge></div><p className="text-sm text-muted">{item.reference} · {item.court}</p><p className="mt-2 max-w-2xl text-sm leading-6 text-muted [overflow-wrap:anywhere]">{item.documents.find(doc => doc.summary)?.summary?.overview || item.notes || 'No case summary or notes have been added.'}</p><div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold"><span>{done} of {item.tasks.length} checklist items complete</span>{item.tasks.length > 0 && <progress aria-label={`Checklist progress for ${item.title}`} value={done} max={item.tasks.length} className="h-2 w-24 accent-ink" />}</div></div><button disabled={!item.documents.length} className={`${secondary} disabled:bg-paper disabled:text-muted`} onClick={() => { setSelectedDoc(0); setModal({ kind: 'case', id: item.id }) }}><Icon name="file" size={17} />{item.documents.length ? 'View Shared PDF' : 'No shared PDF'}</button></article>
                })}</div> : <Empty icon="folder" title="No shared cases to show" description={query ? 'Try a different search.' : 'Only cases explicitly shared with this advocate appear here.'} action={<button className={primary} onClick={() => query ? setQuery('') : changeView('slots')}>{query ? 'Clear search' : 'Go to bookings'}</button>} />}
              </section>
            </div>}
            {view === 'find' && <Directory advocates={advocates} openSlots={openSlots} bookings={clientAppointments} cases={cases} book={(id, slotId) => setModal({ kind: 'book', id, slotId })} cancel={cancelBooking} />}
            {view === 'slots' && <div className="grid gap-5">
              <PortalHero eyebrow="Advocate portal" title="Slots & bookings" description={`Manage availability and respond to consultation requests for Adv. ${portalAdvocate.name}.`} action={<button className={`${secondary} focus-visible:outline-gold-light`} onClick={() => setModal({ kind: 'slot' })}><Icon name="plus" size={17} />Add time slot</button>} />
              <div className="grid gap-3 sm:grid-cols-3">{([{ icon: 'calendar', title: 'Open slots', value: openSlots(portalAdvocateId).length, theme: 'border-l-teal-civic bg-mint' }, { icon: 'clock', title: 'Pending requests', value: advocateBookings.filter(item => item.status === 'Pending').length, theme: 'border-l-marigold bg-sand' }, { icon: 'folder', title: 'Shared cases', value: sharedCases.length, theme: 'border-l-ink bg-wash' }] as const).map(stat => <div key={stat.title} className={`${panel} flex items-center gap-3 border-l-4 p-3.5 ${stat.theme}`}><span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-card text-primary"><Icon name={stat.icon} size={19} /></span><div><p className="font-display text-2xl font-semibold">{stat.value}</p><p className="text-sm text-muted">{stat.title}</p></div></div>)}</div>
              <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,.85fr)_minmax(0,1.15fr)]">
                <section className={`${panel} overflow-hidden border-t-4 border-t-teal-civic`}><div className="border-b border-line bg-mint p-4"><PanelHeading icon="calendar" title="Slot publisher" extra={<Badge>IST</Badge>} /></div>
                  {portalSlots.length ? <ul className="divide-y divide-line">{portalSlots.map(slot => { const booking = slotBooking(slot.id); return <li key={slot.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"><div><p className="font-mono text-sm font-semibold">{shortDate(slot.date)}</p><p className="mt-0.5 font-mono text-sm text-muted">{slot.start}–{slot.end} IST</p></div><div className="flex flex-wrap items-center gap-2"><Badge tone={booking?.status === 'Accepted' ? 'slate' : booking ? 'amber' : 'green'}>{booking?.status === 'Accepted' ? 'Booked' : booking ? 'Reserved · Pending' : 'Open'}</Badge>{!booking && <button className="grid size-11 place-items-center rounded-md text-muted hover:bg-sand hover:text-ink" aria-label={`Remove slot on ${slotLabel(slot)}`} onClick={() => { setSlots(current => current.filter(item => item.id !== slot.id)); setNotice('Open slot removed.') }}><Icon name="trash" size={17} /></button>}</div></li> })}</ul> : <p className="p-4 text-sm text-muted">No upcoming time slots. Add a slot to make it available in the directory.</p>}
                </section>
                <section className={`${panel} overflow-hidden border-t-4 border-t-marigold`}><div className="border-b border-line bg-sand p-4"><PanelHeading icon="people" title="Incoming booking requests" extra={<Badge>{advocateBookings.length} total</Badge>} /></div>
                  {advocateBookings.length ? <AppointmentRows items={[...advocateBookings].sort((a, b) => Number(b.status === 'Pending') - Number(a.status === 'Pending'))} label={item => item.client} caseLabel={item => sharedCases.find(record => record.id === item.caseId)?.title ?? (item.caseId ? 'Linked · not shared' : 'No case linked')} actions={item => item.status === 'Pending' && <div className="flex flex-wrap gap-2"><button aria-label={`Decline ${item.client}'s request on ${slotLabel(item)}`} className={`${secondary} px-3`} onClick={() => decideBooking(item.id, 'Declined')}>Decline</button><button aria-label={`Accept ${item.client}'s request on ${slotLabel(item)}`} className={`${primary} px-3`} onClick={() => decideBooking(item.id, 'Accepted')}>Accept</button></div>} /> : <p className="p-4 text-sm text-muted">No requests yet. Client requests will appear here.</p>}
                </section>
                <section className={`${panel} border-t-4 border-t-ink bg-wash p-4 lg:col-span-2`}><PanelHeading icon="folder" title="Shared client cases" extra={<button className={secondary} onClick={() => changeView('shared')}>Open shared cases<Icon name="arrow" size={16} /></button>} />{sharedCases.length ? <ul className="mt-3 flex flex-wrap gap-2">{sharedCases.map(item => <li key={item.id} className="rounded-lg border border-line bg-card px-3 py-2 text-sm"><strong>{item.title}</strong> <span className="font-mono text-muted">· {item.reference}</span></li>)}</ul> : <p className="mt-2 text-sm text-muted">Clients haven’t shared any cases with this advocate yet.</p>}</section>
              </div>
            </div>}
            {view === 'approvals' && <VerificationQueue advocates={advocates} decide={(id, status) => { setAdvocates(current => current.map(item => item.id === id && item.status === 'Pending' ? { ...item, status } : item)); setNotice(`Application ${status.toLowerCase()}.`) }} apply={() => openAuth('Advocate Registration')} />}
        </main>
      </div>}
    <footer className="border-t-[1.5px] border-line bg-sand"><div className="mx-auto grid max-w-[1570px] items-start gap-x-4 gap-y-1.5 px-5 py-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:px-7 lg:px-9"><span className="inline-flex items-center gap-2 font-mono text-sm font-semibold text-ink"><Icon name="info" size={17} className="shrink-0 text-ember" /> INFORMATIONAL ONLY</span><p className="min-w-0 text-sm leading-5 text-muted">{disclaimer}</p></div></footer>
    {(modal?.kind === 'new' || editingCase) && <Dialog title={editingCase ? 'Edit manual case' : 'New Case'} close={close}>
      <form onSubmit={saveCase} className="grid gap-4">
        <p className="text-sm text-muted">Use fictional details only. Manual records are not linked to court systems.</p>
        <Label label="Title"><input name="title" className={field} defaultValue={editingCase?.title} maxLength={110} required onChange={event => event.target.setCustomValidity('')} /></Label>
        <Label label="Court / District"><input name="court" className={field} defaultValue={editingCase?.court} maxLength={110} required onChange={event => event.target.setCustomValidity('')} /></Label>
        <div className="grid gap-4 sm:grid-cols-2"><Label label="CNR (optional)"><input name="cnr" className={field} maxLength={32} defaultValue={editingCase?.cnr} /></Label><Label label="Next date (optional)"><input type="date" name="nextDate" className={field} defaultValue={editingCase?.nextDate} /></Label></div>
        <Label label="Hearing notes (optional)"><textarea name="notes" className={`${field} py-2`} rows={3} maxLength={420} defaultValue={editingCase?.notes} /></Label>
        {editingCase && <Label label="Case status"><select name="status" defaultValue={editingCase.status} className={field}><option>Active</option><option>In review</option><option>Closed</option></select></Label>}
        <div className="flex justify-end gap-2"><button type="button" className={secondary} onClick={close}>Cancel</button><button className={primary}>Save case</button></div>
      </form>
    </Dialog>}
    {activeCase && <Dialog title={activeCase.title} close={close}><div className="grid gap-4"><p className="text-sm text-muted">{activeCase.reference} · {activeCase.court} · Added {formatDate(activeCase.date)}</p>
      <p className="text-sm text-muted"><Badge>Manual Entry</Badge>{activeCase.nextDate && <span className="ml-2">Next date: {formatDate(activeCase.nextDate)}</span>}</p>
      <h3 className="font-display font-extrabold">Supporting PDFs</h3>
      {!activeCase.documents.length && <p className="rounded-lg bg-paper p-3 text-sm text-muted">No PDFs added yet.</p>}
      {activeCase.documents.map((doc, index) => <div key={doc.id} className="rounded-lg border border-line"><button onClick={() => setSelectedDoc(selectedDoc === index ? null : index)} aria-expanded={selectedDoc === index} className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm font-bold break-all"><Icon name="file" size={17} className="shrink-0" />{doc.name}<Icon name="chevron" size={16} className="ml-auto shrink-0" /></button>{selectedDoc === index && <div className="border-t border-line p-3 text-sm leading-6 text-muted">{doc.summary ? <><strong className="block text-ink">Sample summary · no stored PDF</strong>{doc.summary.overview}<ul className="mt-2 grid gap-2">{doc.summary.facts.map(fact => <li key={fact.label} className="border-l-2 border-line pl-2"><strong>{fact.reference}:</strong> {fact.quote}</li>)}</ul></> : doc.needsOcr ? 'Scanned or image-only sample (needs_ocr). No text is available in this preview.' : 'Only the file metadata was shared. No original PDF is stored in this demo.'}</div>}</div>)}
    </div></Dialog>}
    {activeAdvocate && modal?.kind === 'book' && <Dialog drawer title={`Book with Adv. ${activeAdvocate.name}`} close={close}>{bookingOptions.length ? <BookingForm choices={bookingOptions} initialSlot={modal.slotId} cases={cases} submit={sendBooking} close={close} /> : <Empty icon="calendar" title="No available slots" description="This advocate has no open demo consultations." action={<button className={secondary} onClick={close}>Back to advocates</button>} />}</Dialog>}
    {modal?.kind === 'slot' && <Dialog title="Add a consultation slot" close={close}><form className="grid gap-4" onSubmit={saveSlot} onChange={event => (event.currentTarget.elements.namedItem('end') as HTMLInputElement).setCustomValidity('')}>
      <p className="text-sm text-muted">Set a start and end time in IST. Once saved, the slot appears in the directory.</p><Label label="Date"><input name="date" type="date" min={nowInIndia().slice(0, 10)} required className={field} /></Label>
      <div className="grid gap-3 sm:grid-cols-2"><Label label="Start time (IST)"><input name="start" type="time" required className={field} /></Label><Label label="End time (IST)"><input name="end" type="time" required className={field} /></Label></div>
      <div className="flex justify-end gap-2"><button type="button" className={secondary} onClick={close}>Cancel</button><button className={primary}>Save slot</button></div>
    </form></Dialog>}
  </div>
}
