import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

const missingEnvVars: string[] = [];
if (!supabaseUrl) missingEnvVars.push("VITE_SUPABASE_URL");
if (!supabasePublishableKey) missingEnvVars.push("VITE_SUPABASE_PUBLISHABLE_KEY");

if (missingEnvVars.length > 0) {
  const message = `[NYAYA] Missing required Supabase environment variable(s): ${missingEnvVars.join(", ")}. Copy .env.example to .env.local and set your Supabase project URL and publishable key.`;
  console.error(message);
  throw new Error(message);
}

export const supabase = createClient<Database>(supabaseUrl!, supabasePublishableKey!);
