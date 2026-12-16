import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { AdvocateProfile, AdvocateStatus, Profile } from "../lib/types";
import {
  Badge,
  Empty,
  Icon,
  PortalHero,
  avatarText,
  formatDate,
  panel,
  primary,
  secondary,
} from "./ui";

type FilterValue = "all" | AdvocateStatus;

type ApplicantProfileSummary = Pick<
  Profile,
  "id" | "full_name" | "phone" | "district" | "preferred_language" | "role"
>;

interface AdminApplicantRow extends AdvocateProfile {
  profile: ApplicantProfileSummary | null;
}

function statusTone(status: AdvocateStatus): "amber" | "green" | "red" {
  if (status === "pending") return "amber";
  if (status === "approved") return "green";
  return "red";
}

export function LiveAdminQueue({
  adminUserId,
  onNotice,
}: {
  adminUserId: string;
  onNotice: (message: string) => void;
}) {
  const [applicants, setApplicants] = useState<AdminApplicantRow[]>([]);
  const [filter, setFilter] = useState<FilterValue>("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchApplicants = useCallback(async () => {
    setLoading(true);
    setError(null);

    const { data, error: fetchError } = await supabase
      .from("advocate_profiles")
      .select(
        "*, profile:profiles!advocate_profiles_id_fkey(id, full_name, phone, district, preferred_language, role)",
      )
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError(`Could not load advocate applications: ${fetchError.message}`);
      setLoading(false);
      return;
    }

    setApplicants((data ?? []) as unknown as AdminApplicantRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchApplicants();
  }, [fetchApplicants]);

  const handleDecision = async (
    applicant: AdminApplicantRow,
    decision: "approved" | "rejected",
  ) => {
    setError(null);
    setBusyId(applicant.id);
    const reviewedAt = new Date().toISOString();

    try {
      const { error: updateAdvError } = await supabase
        .from("advocate_profiles")
        .update({
          status: decision,
          reviewed_by: adminUserId,
          reviewed_at: reviewedAt,
        })
        .eq("id", applicant.id);

      if (updateAdvError) {
        setError(`Could not update advocate status: ${updateAdvError.message}`);
        return;
      }

      if (decision === "approved" && applicant.profile?.role !== "admin") {
        const { error: updateRoleError } = await supabase
          .from("profiles")
          .update({ role: "advocate" })
          .eq("id", applicant.id);

        if (updateRoleError) {
          setError(
            `Advocate marked approved, but updating profile role failed: ${updateRoleError.message}`,
          );
          await fetchApplicants();
          return;
        }
      }

      await fetchApplicants();
      const name = applicant.profile?.full_name?.trim() || applicant.bar_enrolment_no;
      onNotice(
        decision === "approved"
          ? `Approved ${name} and enabled their Advocate role.`
          : `Rejected application for ${name}.`,
      );
    } finally {
      setBusyId(null);
    }
  };

  const filters: { id: FilterValue; label: string; count: number; accent: string }[] = [
    {
      id: "all",
      label: "All",
      count: applicants.length,
      accent: "border-l-ink",
    },
    {
      id: "pending",
      label: "Pending",
      count: applicants.filter((a) => a.status === "pending").length,
      accent: "border-l-marigold",
    },
    {
      id: "approved",
      label: "Approved",
      count: applicants.filter((a) => a.status === "approved").length,
      accent: "border-l-teal-civic",
    },
    {
      id: "rejected",
      label: "Rejected",
      count: applicants.filter((a) => a.status === "rejected").length,
      accent: "border-l-flame",
    },
  ];

  const items = filter === "all" ? applicants : applicants.filter((item) => item.status === filter);

  return (
    <div className="grid gap-5">
      <PortalHero
        eyebrow="Admin portal"
        title="Advocate verification"
        description="Review Bar enrolment submissions and approve or reject applicants for the client advocate directory."
        action={
          <button
            type="button"
            onClick={() => void fetchApplicants()}
            className={`${secondary} focus-visible:outline-gold-light`}
          >
            Refresh queue
          </button>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-l-4 border-bronze bg-wash p-4 text-sm text-ink"
        >
          <span className="flex items-start gap-2">
            <Icon name="info" size={17} className="mt-0.5 shrink-0 text-ember" />
            <span>{error}</span>
          </span>
          <button type="button" onClick={() => void fetchApplicants()} className={secondary}>
            Retry
          </button>
        </div>
      )}

      <div
        role="group"
        aria-label="Filter verification queue"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={`${panel} flex min-h-16 items-center justify-between gap-3 border-l-4 px-4 py-2 text-left text-sm font-bold ${item.accent} ${
              filter === item.id ? "bg-wash ring-1 ring-ink/30" : "hover:bg-sand"
            }`}
          >
            <span className="flex items-center gap-2">
              <Icon
                name={
                  item.id === "pending"
                    ? "clock"
                    : item.id === "approved"
                      ? "shield"
                      : item.id === "rejected"
                        ? "close"
                        : "list"
                }
                size={18}
              />
              {item.label}
            </span>
            <span className="font-display text-3xl font-medium">{item.count}</span>
          </button>
        ))}
      </div>

      <section aria-labelledby="verification-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="verification-title" className="font-display text-xl font-extrabold">
            Advocate verification queue
          </h2>
          <Badge tone={filter === "all" ? "slate" : statusTone(filter)}>
            {items.length} {filter}
          </Badge>
        </div>

        {loading ? (
          <div className={`${panel} p-6`}>
            <p className="text-sm text-muted">Loading advocate verification queue…</p>
          </div>
        ) : items.length ? (
          <div className="grid gap-3">
            {items.map((item) => {
              const name = item.profile?.full_name?.trim() || "Advocate Applicant";
              const busy = busyId === item.id;
              return (
                <article
                  key={item.id}
                  className={`${panel} flex flex-wrap items-center justify-between gap-4 border-l-4 p-4 sm:p-5 ${
                    item.status === "pending"
                      ? "border-l-marigold"
                      : item.status === "approved"
                        ? "border-l-teal-civic"
                        : "border-l-flame"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-sand font-display text-lg font-semibold text-primary">
                      {avatarText(name) || "AD"}
                    </span>
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-xl font-semibold">Adv. {name}</h3>
                        <Badge tone={statusTone(item.status)}>{item.status}</Badge>
                        {item.profile?.role && (
                          <Badge tone="slate">role: {item.profile.role}</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-muted">
                        <strong className="text-ink">Enrolment:</strong>{" "}
                        <span className="font-mono">{item.bar_enrolment_no}</span> · {item.district}
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        <strong className="text-ink">Practice:</strong>{" "}
                        {item.practice_areas.length
                          ? item.practice_areas.join(", ")
                          : "Not specified"}{" "}
                        <span aria-hidden="true">·</span>{" "}
                        <strong className="text-ink">Languages:</strong>{" "}
                        {item.languages.length ? item.languages.join(", ") : "Not specified"}
                      </p>
                      {(item.profile?.phone || item.profile?.preferred_language) && (
                        <p className="mt-1 text-sm text-muted">
                          {item.profile?.phone && (
                            <>
                              <strong className="text-ink">Phone:</strong>{" "}
                              <span className="font-mono">{item.profile.phone}</span>
                            </>
                          )}
                          {item.profile?.phone && item.profile?.preferred_language && " · "}
                          {item.profile?.preferred_language && (
                            <>
                              <strong className="text-ink">Preferred language:</strong>{" "}
                              {item.profile.preferred_language}
                            </>
                          )}
                        </p>
                      )}
                      {item.availability_note && (
                        <p className="mt-1 text-sm text-muted">{item.availability_note}</p>
                      )}
                      {item.reviewed_at && (
                        <p className="mt-1 font-mono text-xs text-muted">
                          Reviewed {formatDate(item.reviewed_at)}
                        </p>
                      )}
                    </div>
                  </div>

                  {item.status === "pending" && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        className={`${secondary} border-bronze/65`}
                        aria-label={`Reject ${name}`}
                        onClick={() => void handleDecision(item, "rejected")}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        className={primary}
                        aria-label={`Approve ${name}`}
                        onClick={() => void handleDecision(item, "approved")}
                      >
                        <Icon name="check" size={16} />
                        {busy ? "Saving…" : "Approve"}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <Empty
            icon="shield"
            title={`No ${filter === "all" ? "" : `${filter} `}applications`}
            description="Advocate applications appear here when they match the selected filter."
            action={
              filter !== "all" ? (
                <button type="button" className={secondary} onClick={() => setFilter("all")}>
                  Show all applications
                </button>
              ) : undefined
            }
          />
        )}
      </section>
    </div>
  );
}
