import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { AdvocateProfile, Profile } from "./types";

export interface ClientSignUpInput {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  district: string;
  preferredLanguage: string;
}

export interface AdvocateRegistrationInput extends ClientSignUpInput {
  barEnrolmentNo: string;
  practiceAreas: string[];
  languages: string[];
  availabilityNote: string;
}

export interface SignUpResult {
  error: string | null;
  needsEmailConfirmation: boolean;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  advocateProfile: AdvocateProfile | null;
  loading: boolean;
  profileLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  refreshProfile: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpClient: (input: ClientSignUpInput) => Promise<SignUpResult>;
  registerAdvocate: (input: AdvocateRegistrationInput) => Promise<SignUpResult>;
  signOut: () => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchUserRecords(userId: string): Promise<{
  profile: Profile | null;
  advocateProfile: AdvocateProfile | null;
  error: string | null;
}> {
  const [profileRes, advocateRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("advocate_profiles").select("*").eq("id", userId).maybeSingle(),
  ]);

  if (profileRes.error) {
    return { profile: null, advocateProfile: null, error: profileRes.error.message };
  }

  // If the auth trigger just fired asynchronously, retry once briefly when profile is missing.
  let profile = profileRes.data;
  if (!profile) {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const retryRes = await supabase.from("profiles").select("*").eq("id", userId).maybeSingle();
    if (retryRes.error) {
      return { profile: null, advocateProfile: null, error: retryRes.error.message };
    }
    profile = retryRes.data;
  }

  if (advocateRes.error) {
    return { profile, advocateProfile: null, error: advocateRes.error.message };
  }

  return {
    profile,
    advocateProfile: advocateRes.data,
    error: null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [advocateProfile, setAdvocateProfile] = useState<AdvocateProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  const loadProfileForSession = useCallback(async (nextSession: Session | null) => {
    const seq = ++requestSeqRef.current;

    if (!nextSession?.user) {
      setProfile(null);
      setAdvocateProfile(null);
      setProfileLoading(false);
      return;
    }

    setProfileLoading(true);
    const result = await fetchUserRecords(nextSession.user.id);
    if (seq !== requestSeqRef.current) return;

    setProfile(result.profile);
    setAdvocateProfile(result.advocateProfile);
    if (result.error) {
      setAuthError(result.error);
    } else if (!result.profile) {
      setAuthError(
        "Signed in, but your profile record was not found yet. Please refresh or contact support.",
      );
    } else {
      setAuthError(null);
    }
    setProfileLoading(false);
  }, []);

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      const { data, error } = await supabase.auth.getSession();
      if (!mounted) return;

      if (error) {
        setAuthError(error.message);
        setSession(null);
        setLoading(false);
        return;
      }

      setSession(data.session);
      await loadProfileForSession(data.session);
      if (mounted) setLoading(false);
    };

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      void loadProfileForSession(nextSession).finally(() => {
        if (mounted) setLoading(false);
      });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadProfileForSession]);

  const refreshProfile = useCallback(async () => {
    await loadProfileForSession(session);
  }, [loadProfileForSession, session]);

  const signIn = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(error.message);
      return { error: error.message };
    }
    return { error: null };
  }, []);

  const signUpClient = useCallback(async (input: ClientSignUpInput): Promise<SignUpResult> => {
    setAuthError(null);
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          full_name: input.fullName,
          phone: input.phone,
          district: input.district,
          preferred_language: input.preferredLanguage,
        },
      },
    });

    if (error) {
      setAuthError(error.message);
      return { error: error.message, needsEmailConfirmation: false };
    }

    return {
      error: null,
      needsEmailConfirmation: !data.session,
    };
  }, []);

  const registerAdvocate = useCallback(
    async (input: AdvocateRegistrationInput): Promise<SignUpResult> => {
      setAuthError(null);
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          data: {
            full_name: input.fullName,
            phone: input.phone,
            district: input.district,
            preferred_language: input.preferredLanguage,
            bar_enrolment_no: input.barEnrolmentNo,
            practice_areas: input.practiceAreas,
            languages: input.languages,
            availability_note: input.availabilityNote,
          },
        },
      });

      if (error) {
        setAuthError(error.message);
        return { error: error.message, needsEmailConfirmation: false };
      }

      return {
        error: null,
        needsEmailConfirmation: !data.session,
      };
    },
    [],
  );

  const signOut = useCallback(async () => {
    setAuthError(null);
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(error.message);
      return { error: error.message };
    }
    setSession(null);
    setProfile(null);
    setAdvocateProfile(null);
    return { error: null };
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      advocateProfile,
      loading,
      profileLoading,
      authError,
      clearAuthError,
      refreshProfile,
      signIn,
      signUpClient,
      registerAdvocate,
      signOut,
    }),
    [
      session,
      profile,
      advocateProfile,
      loading,
      profileLoading,
      authError,
      clearAuthError,
      refreshProfile,
      signIn,
      signUpClient,
      registerAdvocate,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
