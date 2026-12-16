import { useEffect, useState } from "react";
import { AuthCard } from "./components/AuthCard";
import type { AuthMode } from "./components/AuthCard";
import { AuthenticatedWorkspace } from "./components/AuthenticatedWorkspace";
import { DemoWorkspace, demoRoles } from "./components/DemoWorkspace";
import type { DemoRole } from "./components/DemoWorkspace";
import {
  ArchArt,
  Brand,
  DemoBadge,
  Icon,
  btn,
  disclaimer,
  eyebrow,
  tagline,
} from "./components/ui";
import type { IconName } from "./components/ui";
import { useAuth } from "./lib/auth";

const features: { icon: IconName; title: string; copy: string }[] = [
  {
    icon: "folder",
    title: "Organise cases",
    copy: "Dates, documents, and next steps in one place.",
  },
  {
    icon: "file",
    title: "Read with clarity",
    copy: "Plain-language summaries grounded in the PDF.",
  },
  {
    icon: "people",
    title: "Find an advocate",
    copy: "Browse profiles and request a consultation.",
  },
];

function Landing({
  initialMode,
  onPreview,
}: {
  initialMode: AuthMode;
  onPreview: (role: DemoRole) => void;
}) {
  return (
    <main className="grid min-h-[calc(100dvh-65px)] flex-1 min-[900px]:grid-cols-[55fr_45fr]">
      <section
        aria-label="About NYAYA"
        className="relative isolate flex flex-col overflow-hidden bg-ink px-5 py-6 text-card sm:px-9 sm:py-8 lg:px-[clamp(2rem,4.5vw,5.75rem)] lg:py-10"
      >
        <ArchArt className="right-[-12%] bottom-[-12%] w-[min(80%,40rem)] opacity-65 sm:right-[-8%] sm:bottom-[-9%] sm:opacity-80" />
        <div className="relative flex items-center justify-between gap-3">
          <Brand light />
          <span className="hidden border-l border-card/30 pl-3 font-mono text-sm tracking-[.08em] text-on-navy sm:block">
            THE CIVIC WORKSPACE
          </span>
        </div>
        <div className="relative mt-10 lg:mt-[clamp(3rem,7vh,6.5rem)]">
          <p className={`${eyebrow} mb-5 flex items-center gap-2 text-flame-light`}>
            <span className="size-2 rotate-45 bg-flame-light" /> Legal clarity, by design
          </p>
          <h1 className="font-display text-[clamp(2.55rem,4.4vw,5.5rem)] leading-[1.02] font-medium tracking-[-.052em]">
            <span className="block">Organise every paper.</span>
            <span className="block">Understand every clause.</span>
            <em className="block font-medium text-flame-light">Meet the right advocate.</em>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-6 text-on-navy sm:text-base">{tagline}</p>
        </div>
        <div className="relative mt-7 grid gap-4 border-t border-card/25 pt-5 sm:grid-cols-3 lg:mt-9 lg:pt-6">
          {features.map((feature, index) => (
            <article key={feature.title} className="min-w-0 rounded-lg bg-ink/80">
              <div className="mb-2 flex items-center gap-2 text-gold-light">
                <Icon name={feature.icon} size={18} />
                <span className="font-mono text-sm">0{index + 1}</span>
              </div>
              <h2 className="font-display text-lg font-medium">{feature.title}</h2>
              <p className="mt-1 text-sm leading-5 text-on-navy">{feature.copy}</p>
            </article>
          ))}
        </div>
        <div className="relative mt-auto pt-7 lg:pt-10">
          <p className="mb-2.5 text-sm font-bold text-card">Explore Demo Workspace as:</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Explore Demo Workspace">
            {demoRoles.map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => onPreview(role)}
                className={`${btn} rounded-full border border-gold-light/55 bg-ink px-3.5 text-card hover:border-gold-light hover:text-gold-light focus-visible:outline-gold-light`}
              >
                <Icon
                  name={role === "Client" ? "user" : role === "Advocate" ? "scale" : "shield"}
                  size={16}
                />
                {role}
                <Icon name="arrow" size={14} />
              </button>
            ))}
          </div>
        </div>
      </section>

      <section
        aria-label="NYAYA account"
        className="grid min-w-0 grid-rows-[auto_1fr] bg-paper px-5 py-6 sm:px-9 sm:py-8 lg:px-[clamp(2rem,4.9vw,6.5rem)] lg:py-10"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-sm tracking-wide text-muted">ACCOUNT ACCESS</span>
          <DemoBadge />
        </div>
        <div className="flex items-center justify-center py-8 lg:py-10">
          <div className="w-full max-w-[32rem]">
            <AuthCard initialMode={initialMode} />
          </div>
        </div>
      </section>
    </main>
  );
}

export default function App() {
  const { session, loading } = useAuth();
  const [demoRole, setDemoRole] = useState<DemoRole | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>("Sign In");

  // Keep unauthenticated demo preview strictly isolated from real signed-in sessions.
  useEffect(() => {
    if (session) {
      setDemoRole(null);
    }
  }, [session]);

  const enterDemo = (role: DemoRole) => {
    if (session) return;
    setDemoRole(role);
    window.scrollTo(0, 0);
  };

  const exitDemo = (mode: AuthMode = "Sign In") => {
    setDemoRole(null);
    setAuthMode(mode);
    window.scrollTo(0, 0);
  };

  return (
    <div className="flex min-h-screen flex-col">
      {loading ? (
        <main className="mx-auto flex w-full max-w-[1570px] flex-1 items-center justify-center px-4 py-12 sm:px-7 lg:px-9">
          <div className="w-full max-w-md rounded-xl border-[1.5px] border-line bg-card p-6 text-center shadow-tactile">
            <div className="mb-4 flex justify-center">
              <Brand />
            </div>
            <p className="font-display text-xl font-semibold">Checking session…</p>
            <p className="mt-1 text-sm text-muted">Connecting to your NYAYA workspace.</p>
          </div>
        </main>
      ) : session ? (
        <AuthenticatedWorkspace />
      ) : demoRole ? (
        <DemoWorkspace key={demoRole} initialRole={demoRole} onExitDemo={exitDemo} />
      ) : (
        <Landing initialMode={authMode} onPreview={enterDemo} />
      )}

      <footer className="border-t-[1.5px] border-line bg-sand">
        <div className="mx-auto grid max-w-[1570px] items-start gap-x-4 gap-y-1.5 px-5 py-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:px-7 lg:px-9">
          <span className="inline-flex items-center gap-2 font-mono text-sm font-semibold text-ink">
            <Icon name="info" size={17} className="shrink-0 text-ember" /> INFORMATIONAL ONLY
          </span>
          <p className="min-w-0 text-sm leading-5 text-muted">{disclaimer}</p>
        </div>
      </footer>
    </div>
  );
}
