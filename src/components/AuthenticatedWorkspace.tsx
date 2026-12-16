import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth";
import { LiveAdminQueue } from "./LiveAdminQueue";
import { LiveAdvocatePortal } from "./LiveAdvocatePortal";
import { LiveClientWorkspace } from "./LiveClientWorkspace";
import { LiveDirectory } from "./LiveDirectory";
import { Badge, Brand, Empty, Icon, avatarText, primary, secondary, tagline } from "./ui";
import type { IconName } from "./ui";

type LiveView = "cases" | "find" | "slots" | "shared" | "approvals";

interface NavItem {
  id: LiveView;
  label: string;
  icon: IconName;
}

export function AuthenticatedWorkspace() {
  const { user, profile, advocateProfile, profileLoading, authError, refreshProfile, signOut } =
    useAuth();
  const [notice, setNotice] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  const role = profile?.role ?? "client";
  const advStatus = advocateProfile?.status;
  const isApprovedAdvocate = role === "advocate" && advStatus === "approved";

  const navItems: NavItem[] =
    role === "admin"
      ? [
          { id: "approvals", label: "Advocate Approvals", icon: "shield" },
          { id: "cases", label: "My Cases & Checklists", icon: "folder" },
        ]
      : isApprovedAdvocate
        ? [
            { id: "slots", label: "Slots & Bookings", icon: "calendar" },
            { id: "shared", label: "Shared Cases", icon: "folder" },
          ]
        : [
            { id: "cases", label: "My Cases & Checklists", icon: "folder" },
            { id: "find", label: "Find Advocates & Book", icon: "people" },
          ];

  const defaultView: LiveView =
    role === "admin" ? "approvals" : isApprovedAdvocate ? "slots" : "cases";

  const [view, setView] = useState<LiveView>(defaultView);

  useEffect(() => {
    setView((current) => (navItems.some((item) => item.id === current) ? current : defaultView));
  }, [defaultView, role, advStatus]);

  const displayName = profile?.full_name?.trim() || user?.email?.split("@")[0] || "NYAYA Member";
  const initials = avatarText(displayName) || "NY";

  const roleBadgeLabel =
    role === "admin"
      ? "Admin"
      : isApprovedAdvocate
        ? "Verified Advocate"
        : advStatus === "pending"
          ? "Client · Advocate Pending"
          : advStatus === "rejected"
            ? "Client · Advocate Rejected"
            : "Client";

  const roleBadgeTone =
    role === "admin" || isApprovedAdvocate
      ? "green"
      : advStatus === "pending"
        ? "amber"
        : advStatus === "rejected"
          ? "red"
          : "slate";

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    setSigningOut(false);
  };

  const canAccessView = (target: LiveView): boolean => {
    if (target === "approvals") return role === "admin";
    if (target === "slots" || target === "shared") return isApprovedAdvocate;
    return role === "client" || role === "admin" || !isApprovedAdvocate;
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

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Badge tone={roleBadgeTone}>{roleBadgeLabel}</Badge>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-bold text-ink">{displayName}</p>
              {user?.email && <p className="font-mono text-xs text-muted">{user.email}</p>}
            </div>
            <span
              aria-hidden="true"
              className="grid size-10 place-items-center rounded-full border-[1.5px] border-line bg-wash font-mono text-sm font-semibold text-ink"
            >
              {initials}
            </span>
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleSignOut()}
              className={secondary}
            >
              {signingOut ? "Signing out…" : "Sign Out"}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1570px] flex-1 flex-col px-4 sm:px-7 lg:px-9">
        {profile && (
          <div className="mt-4 flex flex-wrap items-end justify-between gap-2 border-b-[1.5px] border-line pb-2">
            <nav aria-label="Workspace navigation" className="flex flex-wrap gap-1.5">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setView(item.id);
                    setNotice("");
                  }}
                  aria-current={view === item.id ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-2 rounded-lg border border-b-2 px-3 text-left text-sm font-bold ${
                    view === item.id
                      ? "border-line border-b-bronze bg-card text-ink"
                      : "border-transparent text-muted hover:bg-sand"
                  }`}
                >
                  <Icon name={item.icon} size={18} className="shrink-0" />
                  {item.label}
                </button>
              ))}
            </nav>
          </div>
        )}

        <main id="workspace" className="min-w-0 flex-1 py-5 lg:py-6">
          {profileLoading && !profile ? (
            <div className="rounded-xl border-[1.5px] border-line bg-card p-6 shadow-tactile">
              <p className="font-display text-xl font-semibold">Loading your NYAYA workspace…</p>
              <p className="mt-1 text-sm text-muted">
                Fetching your profile and role permissions from Supabase.
              </p>
            </div>
          ) : !profile || !user ? (
            <div className="rounded-xl border-[1.5px] border-line border-l-4 border-l-bronze bg-card p-6 shadow-tactile">
              <h1 className="font-display text-2xl font-semibold">Profile unavailable</h1>
              <p className="mt-2 text-sm text-muted">
                {authError ||
                  "We could not load your profile record. Retry or sign out and sign back in."}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => void refreshProfile()} className={primary}>
                  Retry
                </button>
                <button type="button" onClick={() => void handleSignOut()} className={secondary}>
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-2 font-mono text-sm text-muted">
                <span>
                  {role === "admin"
                    ? "Admin workspace"
                    : isApprovedAdvocate
                      ? "Advocate workspace"
                      : "Client workspace"}
                </span>
                <Icon name="right" size={13} />
                <span className="font-semibold text-ink">
                  {navItems.find((item) => item.id === view)?.label ?? "Workspace"}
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

              {advocateProfile?.status === "pending" && (
                <div
                  role="status"
                  className="mb-5 flex flex-wrap items-start justify-between gap-3 rounded-xl border-[1.5px] border-marigold bg-honey p-4 text-sm text-ink shadow-tactile"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <Icon name="clock" size={19} className="mt-0.5 shrink-0 text-ember" />
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="font-display text-base">
                          Advocate verification pending
                        </strong>
                        <Badge tone="amber">pending</Badge>
                      </div>
                      <p className="mt-1 leading-6 text-muted">
                        Your enrolment (
                        <code className="text-ink">{advocateProfile.bar_enrolment_no}</code> ·{" "}
                        {advocateProfile.district}) is awaiting Admin approval. Advocate Portal
                        features (consultation slots and shared cases) remain locked until approved;
                        your personal client workspace remains available below.
                      </p>
                    </div>
                  </div>
                  <button type="button" onClick={() => void refreshProfile()} className={secondary}>
                    Check status
                  </button>
                </div>
              )}

              {advocateProfile?.status === "rejected" && (
                <div
                  role="status"
                  className="mb-5 flex flex-wrap items-start gap-3 rounded-xl border-[1.5px] border-control bg-wash p-4 text-sm text-ink shadow-tactile"
                >
                  <Icon name="info" size={19} className="mt-0.5 shrink-0 text-ember" />
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="font-display text-base">
                        Advocate application not approved
                      </strong>
                      <Badge tone="red">rejected</Badge>
                    </div>
                    <p className="mt-1 leading-6 text-muted">
                      Your advocate verification for enrolment{" "}
                      <code className="text-ink">{advocateProfile.bar_enrolment_no}</code> was
                      marked rejected. Advocate Portal routes are unavailable; you may continue
                      using your Client workspace.
                    </p>
                  </div>
                </div>
              )}

              {role === "advocate" && !advocateProfile && (
                <div
                  role="alert"
                  className="mb-5 rounded-xl border-[1.5px] border-marigold bg-honey p-4 text-sm text-ink"
                >
                  Your account has the <code className="font-mono">advocate</code> role, but no{" "}
                  <code className="font-mono">advocate_profiles</code> record was found. Advocate
                  Portal tools are disabled until an advocate profile exists and is approved.
                </div>
              )}

              {!canAccessView(view) ? (
                <Empty
                  icon="shield"
                  title="Workspace access restricted"
                  description="You do not have the required database role or verification status for this section."
                  action={
                    <button type="button" onClick={() => setView(defaultView)} className={primary}>
                      Return to your workspace
                    </button>
                  }
                />
              ) : view === "cases" ? (
                <LiveClientWorkspace
                  userId={user.id}
                  onNotice={setNotice}
                  onNavigateToDirectory={() => setView("find")}
                />
              ) : view === "find" ? (
                <LiveDirectory userId={user.id} onNotice={setNotice} />
              ) : view === "slots" || view === "shared" ? (
                <LiveAdvocatePortal
                  userId={user.id}
                  advocateName={displayName}
                  view={view}
                  onNavigate={(next) => {
                    setView(next);
                    setNotice("");
                  }}
                  onNotice={setNotice}
                />
              ) : (
                <LiveAdminQueue adminUserId={user.id} onNotice={setNotice} />
              )}
            </>
          )}
        </main>
      </div>
    </>
  );
}
