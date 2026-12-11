#!/usr/bin/env node
/**
 * Applies supabase/migrations/*.sql to the database in DATABASE_URL, in order,
 * each in its own transaction. Applied versions are recorded in
 * supabase_migrations.schema_migrations (the table the Supabase CLI uses), so
 * `supabase db push` and this script never apply the same file twice.
 *
 *   node --env-file=.env.local scripts/studio/apply-migrations.mjs            # apply pending
 *   node --env-file=.env.local scripts/studio/apply-migrations.mjs --dry-run  # list only
 *   node --env-file=.env.local scripts/studio/apply-migrations.mjs --status   # applied/pending
 *   node --env-file=.env.local scripts/studio/apply-migrations.mjs --until=20261211100500
 *
 * The connection string is never printed.
 */
import { readdir, readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dir = join(root, "supabase", "migrations");
const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const statusOnly = args.has("--status");
// --until=<14-digit version>: apply only migrations up to and including it
const until = process.argv.find((a) => a.startsWith("--until="))?.slice(8);

// DATABASEURL is accepted as an alias of DATABASE_URL.
const url = process.env.DATABASE_POOLER_URL || process.env.DATABASE_URL || process.env.DATABASEURL;
if (!url) {
  console.error("DATABASE_POOLER_URL / DATABASE_URL is not set. Run with: node --env-file=.env.local scripts/studio/apply-migrations.mjs");
  process.exit(1);
}

const files = (await readdir(dir)).filter((f) => /^\d{14}_[\w-]+\.sql$/.test(f)).sort();

const client = new pg.Client({
  connectionString: url,
  ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false },
  application_name: "heyjohnry-migrations",
});

try {
  await client.connect();
  await client.query(`
    create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (
      version text primary key,
      statements text[],
      name text
    );
  `);
  const { rows } = await client.query("select version from supabase_migrations.schema_migrations");
  const applied = new Set(rows.map((r) => r.version));
  const pending = files.filter((f) => !applied.has(f.slice(0, 14)) && (!until || f.slice(0, 14) <= until));

  if (statusOnly || dryRun) {
    for (const f of files) console.log(`${applied.has(f.slice(0, 14)) ? "applied" : "pending"}  ${f}`);
    if (dryRun) console.log(`\n${pending.length} pending migration(s); nothing applied (dry run).`);
    process.exit(0);
  }

  if (pending.length === 0) {
    console.log("Database is up to date.");
    process.exit(0);
  }

  for (const file of pending) {
    const sql = await readFile(join(dir, file), "utf8");
    const version = file.slice(0, 14);
    const name = file.slice(15, -4);
    process.stdout.write(`Applying ${file} … `);
    try {
      await client.query("begin");
      await client.query(sql);
      await client.query("insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, $3)", [
        version,
        name,
        [sql],
      ]);
      await client.query("commit");
      console.log("done");
    } catch (err) {
      await client.query("rollback").catch(() => {});
      console.log("FAILED");
      console.error(`  ${err.message}`);
      if (err.position) console.error(`  at character ${err.position}`);
      process.exit(1);
    }
  }
  // Ask PostgREST to pick up the new tables and functions immediately.
  await client.query("notify pgrst, 'reload schema'");
  console.log(`\nApplied ${pending.length} migration(s).`);
} catch (err) {
  console.error(`Migration run failed: ${err.message}`);
  if (err.code === "ENOTFOUND" && /^db\./.test(new URL(url).hostname)) {
    console.error(
      "The direct database host is IPv6-only. Without IPv6, set DATABASE_POOLER_URL to the Session pooler\n" +
        "connection string from Supabase → Connect (e.g. postgresql://postgres.<ref>:<password>@aws-1-<region>.pooler.supabase.com:5432/postgres)."
    );
  }
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
