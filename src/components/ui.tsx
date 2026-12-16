import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

export const icons = {
  scale:
    "M12 3v17M6 21h12M4 7h16M6 7l-4 7h8L6 7Zm12 0-4 7h8l-4-7ZM2 14a4 4 0 0 0 8 0m4 0a4 4 0 0 0 8 0",
  folder: "M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z",
  people:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8",
  file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M8 13h8m-8 4h6",
  calendar:
    "M8 3v4m8-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z",
  shield: "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Zm-3-10 2 2 4-4",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10 4v-4m0-4h.01",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  chevron: "m6 9 6 6 6-6",
  right: "m9 18 6-6-6-6",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  plus: "M12 5v14M5 12h14",
  pin: "M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  search: "M15.5 15.5 21 21m-4-11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  close: "m6 6 12 12M18 6 6 18",
  check: "m5 12 5 5L20 7",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10-6v6l4 2",
  upload: "M12 16V3m-5 5 5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3",
  list: "M9 5h11M9 12h11M9 19h11M3 5l1 1 2-2m-3 8 1 1 2-2m-3 8 1 1 2-2",
  trash: "M4 7h16m-13 0 1 14h8l1-14M9 7V4h6v3m-4 4v6m2-6v6",
  spark: "M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Zm7 1v4m-2-2h4",
  eye: "M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  lock: "M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5Zm7 4v3",
};

export type IconName = keyof typeof icons;

export function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}

export const tagline = "Understand Your Case. Know Your Rights. Take Your Next Step.";
export const disclaimer =
  "NYAYA is informational and organisational only. Case records are user-entered (not live court data), AI outputs summarise uploaded text only, and nothing on this platform constitutes formal legal advice.";

export const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors motion-reduce:transition-none disabled:cursor-not-allowed disabled:opacity-60";
export const primary = `${btn} border-[1.5px] border-transparent bg-ink text-card hover:bg-navy-hover`;
export const secondary = `${btn} border-[1.5px] border-line bg-card text-ink hover:bg-sand`;
export const field =
  "min-h-11 w-full min-w-0 rounded-lg border border-control bg-card px-3 text-sm font-normal text-ink placeholder:text-muted";
export const panel = "rounded-xl border-[1.5px] border-line bg-card shadow-tactile";
export const eyebrow = "font-mono text-sm font-semibold tracking-[.12em] uppercase";

export const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(date.includes("T") ? date : `${date}T12:00:00+05:30`));

export const formatShortDateIST = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(iso));

export const formatTimeIST = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));

export const formatSlotRangeIST = (startsAt: string, endsAt: string) =>
  `${formatDate(startsAt)} · ${formatTimeIST(startsAt)}–${formatTimeIST(endsAt)} IST`;

export const nowInIndiaIST = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());

export const istDateTimeToIso = (dateStr: string, timeStr: string) =>
  new Date(`${dateStr}T${timeStr}:00+05:30`).toISOString();

export const splitTags = (value: string) =>
  value
    .split(/\s*(?:[,;&]|\band\b)\s*/i)
    .map((item) => item.trim())
    .filter(Boolean);

export const avatarText = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");

export function ArchArt({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 550 600"
      fill="none"
      className={`pointer-events-none absolute ${className}`}
    >
      <g stroke="var(--color-gold-light)" strokeWidth="1" opacity=".36">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <path
            key={i}
            d={`M${42 + i * 17} 600V290a${230 - i * 17} ${230 - i * 17} 0 0 1 ${460 - i * 34} 0v310`}
          />
        ))}
        <path d="M272 24v576M20 290h510M42 405h460M42 492h460M42 548h460" strokeDasharray="3 8" />
        <circle cx="272" cy="290" r="65" />
        <circle cx="272" cy="290" r="52" />
        <path d="M272 212v156m-78-78h156M260 290l12-21 12 21-12 21-12-21Z" />
        <path d="M18 405h35m-17-17v34m465 70h35m-17-17v34M272 43l7 12-7 12-7-12 7-12Z" />
      </g>
      <path
        d="M272 284v12m-6-6h12M510 103v22m-11-11h22M48 172v14m-7-7h14"
        stroke="var(--color-gold-light)"
        strokeWidth="1.4"
      />
      <circle cx="436" cy="166" r="4" fill="var(--color-bronze)" />
    </svg>
  );
}

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className={`flex min-w-0 items-center gap-3 ${light ? "text-card" : "text-ink"}`}>
      <span
        className={`grid size-11 shrink-0 place-items-center rounded-full border ${light ? "border-flame-light/60 text-flame-light" : "border-ink bg-ink text-flame-light"}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 32 32"
          width="27"
          height="27"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M7 25V15a9 9 0 0 1 18 0v10M4 25h24M12 22V12l8 10V12m-4-8v3" />
          <path d="M9 28h14" />
        </svg>
      </span>
      <span className="font-display text-[26px] leading-none font-semibold tracking-[.08em]">
        NYAYA
      </span>
    </div>
  );
}

export function DemoBadge({ label = "Sample / Demo Data" }: { label?: string }) {
  return (
    <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-bronze/65 bg-gold-wash px-3 text-xs font-bold whitespace-nowrap text-bronze-dark">
      <span className="size-2 rotate-45 rounded-[1px] bg-bronze" />
      {label}
    </span>
  );
}

export function Badge({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: "slate" | "green" | "amber" | "red";
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold ${
        tone === "green"
          ? "border-bronze/55 bg-gold-wash text-ink"
          : tone === "amber"
            ? "border-bronze/55 bg-wash text-bronze-dark"
            : tone === "red"
              ? "border-control/65 bg-card text-ink"
              : "border-line bg-sand text-ink"
      }`}
    >
      <span
        className={`size-1.5 rounded-full ${tone === "green" || tone === "amber" ? "bg-bronze" : "bg-current"}`}
      />
      {children}
    </span>
  );
}

export function Label({ children, label }: { children: ReactNode; label: string }) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm font-bold">
      {label}
      {children}
    </label>
  );
}

export function Empty({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div
      className={`${panel} grid justify-items-start gap-3 border-l-4 border-l-marigold px-5 py-8`}
    >
      <span className="rounded-xl bg-wash p-3 text-primary">
        <Icon name={icon} />
      </span>
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      <p className="max-w-md text-sm text-muted">{description}</p>
      {action}
    </div>
  );
}

export function PanelHeading({
  icon,
  title,
  extra,
}: {
  icon: IconName;
  title: string;
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-wash text-primary">
        <Icon name={icon} size={18} />
      </span>
      <h2 className="min-w-0 flex-1 font-display text-xl leading-tight font-semibold">{title}</h2>
      {extra}
    </div>
  );
}

export function Switch({
  checked,
  onClick,
  label,
}: {
  checked: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center rounded-md"
    >
      <span
        className={`relative h-[24px] w-10 rounded-full border ${checked ? "border-ink bg-ink" : "border-control bg-sand"}`}
      >
        <span
          className={`absolute top-[2px] size-[18px] rounded-full shadow-sm ${checked ? "right-[2px] bg-gold-light" : "left-[2px] border border-control bg-card"}`}
        />
      </span>
    </button>
  );
}

export function Dialog({
  title,
  close,
  children,
  drawer = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      aria-labelledby="dialog-title"
      className={`max-w-xl border-[1.5px] border-line border-t-4 border-t-flame bg-paper p-0 text-ink backdrop:bg-ink/60 ${
        drawer
          ? "inset-y-0 right-0 left-auto m-0 h-dvh max-h-dvh w-full sm:w-[32rem]"
          : "m-auto max-h-[90dvh] w-[calc(100%-2rem)] rounded-xl"
      }`}
    >
      <div className="p-5 sm:p-7">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-line pb-4">
          <h2 id="dialog-title" className="font-display text-2xl font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close dialog"
            className={`${secondary} size-11 shrink-0 px-0`}
          >
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function PortalHero({
  eyebrow: section,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <section className="relative isolate overflow-hidden rounded-xl border-l-[3px] border-bronze bg-ink px-5 py-6 text-card shadow-tactile sm:px-7 sm:py-7">
      <ArchArt className="right-4 -bottom-32 hidden w-72 opacity-65 sm:block" />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-xl">
          <p className={`${eyebrow} mb-2 flex items-center gap-2 text-gold-light`}>
            <Icon name="scale" size={16} />
            {section}
          </p>
          <h1 className="font-display text-[clamp(2.25rem,4vw,4.2rem)] leading-tight font-medium tracking-[-.045em]">
            {title}
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-6 text-on-navy">{description}</p>
        </div>
        {action}
      </div>
    </section>
  );
}
