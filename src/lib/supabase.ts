import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  "https://aatnogirkheaivvtheva.supabase.co";

const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  "";

const supabaseServiceKey = process.env.SUPABASE_SECRET_KEY || "";

// Standard client for public operations
export const supabase = createClient(supabaseUrl, supabaseAnonKey || supabaseServiceKey);

// Admin client using service role secret key for server-side trusted operations
export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseServiceKey || supabaseAnonKey
);
