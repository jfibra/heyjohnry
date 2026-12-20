# Changelog

Changes to the free tools on heyjohnry.com, newest first.

## 2026-12-20

### Link shortener
- Google Web Risk checking is on in production (`WEB_RISK_API_KEY` set in Vercel); the tool's guide and FAQ now say links on Google's malware, phishing and unwanted-software lists are refused.
- Migration `20261220090000_short_links_safety.sql` applied to production: 6 of 21 existing links turned off (3 pointing to other heyjohnry.com short links, 2 with reserved names, 1 to a private IP address). A copy of the table taken just before is kept in `backups.short_links_20261220`.
- Refuses destinations that aren't http or https (now a 400 with a message instead of a 500), IP addresses, private and local networks (checked by DNS, and again when connecting), other link shorteners, other heyjohnry.com short links (no more redirect loops or chains), and links with a user name or password in them.
- Follows a destination's redirects on the server (up to 5, within 5 seconds) and checks every address on the way.
- Checks the destination with Google Web Risk when `WEB_RISK_API_KEY` is set; flagged links are refused, and links checked while the key or the API is unavailable are marked "unchecked".
- Custom names: 2 to 50 letters, numbers, `-` and `_`, unique regardless of case. Invalid names are refused with a message instead of being silently changed; reserved names (admin, tools and every top-level page) return 409; a short list of offensive words is blocked.
- Random names come from a cryptographic source and are retried if taken.
- The API returns `{ slug, short_url, destination_url, created_at, stats_url }` and no longer exposes the internal id; the short URL no longer depends on the request's Origin header.
- New private stats page for each new link (`/s/<name>/stats?key=…`), shown once when the link is created.
- `/s/*` responses carry `X-Robots-Tag: noindex`. Short links that break the rules, or are marked unsafe, no longer redirect.
- Migration `20261220090000_short_links_safety.sql`: new columns (`risk_status`, `last_checked_at`, `stats_key`, `report_count`, `deactivated_reason`), names unique regardless of case, the table no longer readable with the public key, and older links that break the rules turned off with the reason recorded.
