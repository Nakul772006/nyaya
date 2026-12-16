import { useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "../lib/auth";
import { Badge, Icon, Label, btn, eyebrow, field, primary, splitTags } from "./ui";

export type AuthMode = "Sign In" | "Create Client Account" | "Advocate Registration";

export function AuthCard({ initialMode }: { initialMode: AuthMode }) {
  const { signIn, signUpClient, registerAdvocate, authError, clearAuthError } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);
  const [advocateConfirmation, setAdvocateConfirmation] = useState(false);

  const isAdvocate = mode === "Advocate Registration";
  const isSignIn = mode === "Sign In";

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setShowPassword(false);
    setLocalError(null);
    setConfirmationMessage(null);
    setAdvocateConfirmation(false);
    clearAuthError();
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLocalError(null);
    setConfirmationMessage(null);
    setAdvocateConfirmation(false);
    clearAuthError();

    const data = new FormData(event.currentTarget);
    const get = (key: string) => String(data.get(key) ?? "").trim();

    const email = get("email");
    const password = String(data.get("password") ?? "");

    if (!email || !password) {
      setLocalError("Enter both an email address and password.");
      return;
    }

    setSubmitting(true);
    try {
      if (isSignIn) {
        const res = await signIn(email, password);
        if (res.error) setLocalError(res.error);
        return;
      }

      const fullName = get("name");
      const phone = get("phone");
      const district = get("district");
      const preferredLanguage = get("language");

      if (isAdvocate) {
        const barEnrolmentNo = get("enrolment");
        const practiceAreas = splitTags(get("practice"));
        const languages = splitTags(get("languages"));
        const availabilityNote = get("availability");

        if (!practiceAreas.length || !languages.length) {
          setLocalError("Enter at least one practice area and one language.");
          return;
        }

        const res = await registerAdvocate({
          fullName,
          email,
          password,
          phone,
          district,
          preferredLanguage,
          barEnrolmentNo,
          practiceAreas,
          languages,
          availabilityNote,
        });

        if (res.error) {
          setLocalError(res.error);
        } else if (res.needsEmailConfirmation) {
          setAdvocateConfirmation(true);
          setConfirmationMessage(
            "Check your email to confirm your account. Your advocate profile has been recorded with pending verification status.",
          );
        }
        return;
      }

      const res = await signUpClient({
        fullName,
        email,
        password,
        phone,
        district,
        preferredLanguage,
      });

      if (res.error) {
        setLocalError(res.error);
      } else if (res.needsEmailConfirmation) {
        setConfirmationMessage(
          "Account created. Please check your email inbox and click the confirmation link before signing in.",
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeError = localError || authError;

  return (
    <div className="w-full">
      <p className={`${eyebrow} mb-3 text-ember`}>
        <span className="mr-2 inline-block h-px w-6 align-middle bg-ember" /> Your legal workspace
      </p>
      <h2 className="font-display text-[clamp(2.4rem,4vw,4.15rem)] leading-[1.05] font-medium tracking-[-.045em]">
        {isSignIn ? "Welcome back." : isAdvocate ? "Join as an advocate." : "Start your case file."}
      </h2>
      <p className="mt-3 max-w-md text-sm leading-6 text-muted">
        {isSignIn
          ? "Sign in with your NYAYA account to access your cases, checklists, and consultation workspace."
          : isAdvocate
            ? "Register with your Bar enrolment and practice details. Applications start as pending admin verification."
            : "Create a client account to organise manual case records and preparation checklists."}
      </p>

      <div
        role="group"
        aria-label="Authentication options"
        className="mt-6 mb-6 grid grid-cols-1 gap-1 rounded-xl border-[1.5px] border-line bg-sand p-1 min-[420px]:grid-cols-[.77fr_1.2fr_1.17fr]"
      >
        {(["Sign In", "Create Client Account", "Advocate Registration"] as const).map((item) => (
          <button
            type="button"
            key={item}
            aria-pressed={mode === item}
            onClick={() => switchMode(item)}
            className={`${btn} px-1.5 leading-tight ${mode === item ? "bg-ink text-card shadow-sm" : "text-muted hover:bg-card"}`}
          >
            {item}
          </button>
        ))}
      </div>

      {activeError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border-l-4 border-bronze bg-wash p-3 text-sm text-ink"
        >
          <Icon name="info" size={17} className="mt-0.5 shrink-0 text-ember" />
          <p className="min-w-0 [overflow-wrap:anywhere]">{activeError}</p>
        </div>
      )}

      {confirmationMessage ? (
        <div role="status" className="rounded-xl border-[1.5px] border-marigold bg-honey p-5">
          <Badge tone={advocateConfirmation ? "amber" : "green"}>
            {advocateConfirmation ? "Pending Admin Verification" : "Confirm Your Email"}
          </Badge>
          <p className="mt-3 text-sm leading-6 text-ink">{confirmationMessage}</p>
          <button type="button" onClick={() => switchMode("Sign In")} className={`${primary} mt-4`}>
            Go to Sign In <Icon name="arrow" size={16} />
          </button>
        </div>
      ) : (
        <form key={mode} onSubmit={handleSubmit} className="grid gap-4">
          {!isSignIn && (
            <Label label="Full name">
              <input
                name="name"
                required
                className={`${field} min-h-12`}
                placeholder={isAdvocate ? "e.g. Farah Khan" : "e.g. Aditi Sharma"}
                autoComplete="name"
              />
            </Label>
          )}

          <Label label="Email address">
            <input
              name="email"
              type="email"
              required
              className={`${field} min-h-12`}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </Label>

          <div className="relative">
            <Label label="Password">
              <input
                name="password"
                type={showPassword ? "text" : "password"}
                minLength={8}
                required
                className={`${field} min-h-12 pr-14`}
                placeholder="At least 8 characters"
                autoComplete={isSignIn ? "current-password" : "new-password"}
              />
            </Label>
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-0.5 bottom-0.5 grid size-11 place-items-center rounded-lg text-muted hover:bg-sand"
            >
              <Icon name="eye" size={18} />
            </button>
          </div>

          {!isSignIn && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Label label="Phone">
                <input type="tel" name="phone" required className={field} autoComplete="tel" />
              </Label>
              <Label label="Preferred language">
                <select className={field} name="language" required defaultValue="">
                  <option value="" disabled>
                    Select language
                  </option>
                  {["English", "Hindi", "Kannada", "Marathi", "Tamil", "Telugu", "Urdu"].map(
                    (language) => (
                      <option key={language} value={language}>
                        {language}
                      </option>
                    ),
                  )}
                </select>
              </Label>
            </div>
          )}

          {!isSignIn && (
            <Label label="District">
              <input
                name="district"
                required
                className={field}
                placeholder="e.g. Bengaluru Urban"
              />
            </Label>
          )}

          {isAdvocate && (
            <>
              <Label label="Bar / enrolment number">
                <input
                  name="enrolment"
                  required
                  className={`${field} font-mono`}
                  placeholder="e.g. KAR/1184/2015"
                />
              </Label>
              <div className="grid gap-4 sm:grid-cols-2">
                <Label label="Practice areas (comma-separated)">
                  <input
                    name="practice"
                    required
                    className={field}
                    placeholder="e.g. Civil, Tenancy"
                  />
                </Label>
                <Label label="Languages (comma-separated)">
                  <input
                    name="languages"
                    required
                    className={field}
                    placeholder="e.g. Kannada, English"
                  />
                </Label>
              </div>
              <Label label="Availability note">
                <textarea
                  name="availability"
                  required
                  className={`${field} py-2`}
                  placeholder="e.g. Weekday mornings (IST)"
                />
              </Label>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`${primary} mt-1 min-h-12 justify-between`}
          >
            {submitting ? "Please wait…" : isAdvocate ? "Submit for verification" : mode}
            <Icon name="arrow" size={18} />
          </button>

          <div className="mt-2 flex items-start gap-2.5 rounded-lg border border-line bg-sand px-3.5 py-3 text-sm leading-5 text-muted">
            <Icon name="lock" size={17} className="mt-0.5 shrink-0 text-ember" />
            <p>
              <strong className="text-ink">Supabase Auth enabled.</strong> Or use{" "}
              <strong className="text-ink">Explore Demo Workspace</strong> on the left to try sample
              data without signing in.
            </p>
          </div>
        </form>
      )}
    </div>
  );
}
