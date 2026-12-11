#!/usr/bin/env node
/**
 * Bootstrap a HeyJohnry Studio administrator (normally the first owner).
 *
 *   node --env-file=.env.local scripts/studio-create-admin.mjs --email you@example.com [--name "Your Name"] [--role owner|admin]
 *   node --env-file=.env.local scripts/studio-create-admin.mjs --email you@example.com --invite
 *   node --env-file=.env.local scripts/studio-create-admin.mjs --email you@example.com --set-password
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SECRET_KEY
 * from the environment. Run the Studio migrations first.
 *
 * - New account: prompts for a password (hidden input, typed twice) and
 *   creates the auth user with a confirmed email. With --invite, the account
 *   is created without a password; set one via "Forgot password" on
 *   /studio/forgot-password (open the emailed link in the same browser).
 * - Existing account (this Supabase project is shared with another app, so
 *   the person may already have one): keeps the password unless
 *   --set-password is given, confirms the email, then grants Studio access.
 * - Upserts public.admin_profiles with the role (default owner), active.
 *
 * Never prints the password, keys or the database URL.
 */
import { createClient } from "@supabase/supabase-js";

const HELP = `
Usage: node --env-file=.env.local scripts/studio-create-admin.mjs --email <email> [options]

Options
  --email <email>    Account email (required)
  --name "<name>"    Full name shown in the Studio
  --role owner|admin Studio role (default: owner)
  --invite           Create the account without a password; set it later with
                     "Forgot password" at /studio/forgot-password
  --set-password     Existing account: prompt for a new password
  -h, --help         Show this help

Environment
  NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SECRET_KEY

Note: this Supabase project is shared with another app. Creating a new auth
user also makes that app's own trigger add a row to its "profiles" table.
That is expected; this script does not touch it.
`;

function fail(message, code = 1) {
  console.error(`✗ ${message}`);
  process.exit(code);
}

function parseArgs(argv) {
  const out = { email: "", name: "", role: "owner", invite: false, setPassword: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const [flag, inline] = arg.includes("=") ? [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)] : [arg, undefined];
    const value = () => {
      if (inline !== undefined) return inline;
      const next = argv[++i];
      if (next === undefined || next.startsWith("--")) fail(`${flag} needs a value.`);
      return next;
    };
    switch (flag) {
      case "--email":
        out.email = value().trim().toLowerCase();
        break;
      case "--name":
        out.name = value().trim().slice(0, 120);
        break;
      case "--role":
        out.role = value().trim();
        break;
      case "--invite":
        out.invite = true;
        break;
      case "--set-password":
        out.setPassword = true;
        break;
      case "-h":
      case "--help":
        out.help = true;
        break;
      default:
        fail(`Unknown option: ${flag}. Use --help.`);
    }
  }
  return out;
}

/** Reads a line from the terminal without echoing it. */
function promptHidden(question) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) fail("An interactive terminal is required to type the password (or use --invite).");
    process.stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
    };
    function onData(chunk) {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          cleanup();
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          cleanup();
          process.stdout.write("\n");
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") {
          value = value.slice(0, -1);
          continue;
        }
        if (ch >= " ") value += ch;
      }
    }
    stdin.on("data", onData);
  });
}

function passwordProblem(password) {
  if (password.length < 12) return "Use at least 12 characters.";
  if (password.length > 128) return "Use at most 128 characters.";
  if (!/[a-z]/i.test(password) || !/\d/.test(password)) return "Use letters and at least one number.";
  return null;
}

async function askNewPassword() {
  for (let attempt = 0; attempt < 3; attempt++) {
    const password = await promptHidden("New password (min 12 chars, letters + a number): ");
    const problem = passwordProblem(password);
    if (problem) {
      console.error(`  ${problem}`);
      continue;
    }
    const confirm = await promptHidden("Repeat password: ");
    if (confirm !== password) {
      console.error("  Passwords do not match.");
      continue;
    }
    return password;
  }
  fail("No valid password entered.");
}

async function findUserByEmail(admin, email) {
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) fail(`Could not list users (${error.status ?? "error"}): ${error.message}`);
    const match = data.users.find((u) => u.email?.toLowerCase() === email);
    if (match) return match;
    if (data.users.length < 1000) return null;
  }
  return null;
}

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  console.log(HELP);
  process.exit(0);
}
if (!args.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(args.email)) fail("Provide a valid --email. Use --help for usage.");
if (!["owner", "admin"].includes(args.role)) fail('--role must be "owner" or "admin".');
if (args.invite && args.setPassword) fail("Use either --invite or --set-password, not both.");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  fail("NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SECRET_KEY must be set.\n  Run: node --env-file=.env.local scripts/studio-create-admin.mjs --email you@example.com");
}

const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

// Fail early (before creating anything) if the Studio schema is missing.
{
  const { error } = await admin.from("admin_profiles").select("user_id", { head: true, count: "exact" });
  if (error) fail(`public.admin_profiles is not available (${error.code ?? "error"}). Apply the Studio migrations first.`);
}

let user = await findUserByEmail(admin, args.email);
const metadata = args.name ? { full_name: args.name } : undefined;

if (!user) {
  const password = args.invite ? undefined : await askNewPassword();
  const { data, error } = await admin.auth.admin.createUser({ email: args.email, password, email_confirm: true, user_metadata: metadata });
  if (error || !data.user) fail(`Could not create the account: ${error?.message ?? "no user returned"}`);
  user = data.user;
  console.log(`✓ Created auth account for ${args.email}${args.invite ? " (no password yet)" : ""}.`);
  console.log("  Note: the other app sharing this Supabase project may add its own profiles row for this account; that is expected.");
} else {
  const attributes = { email_confirm: true };
  if (args.setPassword) attributes.password = await askNewPassword();
  const { error } = await admin.auth.admin.updateUserById(user.id, attributes);
  if (error) fail(`Could not update the existing account: ${error.message}`);
  console.log(`✓ Found existing auth account for ${args.email}${args.setPassword ? "; password updated" : "; password unchanged"}.`);
}

const profile = { user_id: user.id, email: args.email, role: args.role, is_active: true };
if (args.name) profile.full_name = args.name;
const { error: profileError } = await admin.from("admin_profiles").upsert(profile, { onConflict: "user_id" });
if (profileError) {
  fail(
    profileError.code === "23505"
      ? "Another Studio administrator already uses this email address."
      : `Could not save the Studio profile (${profileError.code ?? "error"}): ${profileError.message}`
  );
}

console.log(`✓ Studio access granted: ${args.email} is an active ${args.role === "owner" ? "owner" : "administrator"}.`);
if (args.invite && !user.last_sign_in_at) {
  console.log("  Next: open /studio/forgot-password, request a link for this email and open it in the same browser to set a password.");
} else {
  console.log("  Next: sign in at /studio/login.");
}
