/**
 * Example patterns for the regex tester, each with sample text. The unit
 * tests check that each one matches exactly what its note says.
 */
export interface RegexExample {
  id: string;
  label: string;
  pattern: string;
  flags: string;
  text: string;
  /** What it shows, for the button's title and the tests. */
  note: string;
  /** A replacement that shows off the pattern's groups. */
  replacement?: string;
}

export const REGEX_EXAMPLES: RegexExample[] = [
  {
    id: "email",
    label: "Email address",
    pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$",
    flags: "gm",
    text: "juan@example.com\nnot-an-email\nmaria.santos@company.ph\nhello@localhost",
    note: "A simple check, one address per line: something, an @, and a domain with a dot.",
  },
  {
    id: "ph-mobile",
    label: "PH mobile number",
    pattern: "(?:\\+63|0)9\\d{2}[- ]?\\d{3}[- ]?\\d{4}\\b",
    flags: "g",
    text: "Call 09171234567, +63 is optional: +639981234567 or 0917-123-4567. Landline (032) 234 5678 doesn't match.",
    note: "Philippine mobile numbers starting 09 or +639, with or without spaces or dashes.",
  },
  {
    id: "date",
    label: "Date (YYYY-MM-DD)",
    pattern: "\\b(?<year>\\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\\d|3[01])\\b",
    flags: "g",
    text: "Due 2026-12-21, moved from 2026-13-01 (no month 13) to 2027-01-05.",
    note: "ISO dates with named groups for the year, month and day.",
    replacement: "$<day>/$<month>/$<year>",
  },
  {
    id: "hex-color",
    label: "Hex color",
    pattern: "#(?:[0-9a-fA-F]{3}){1,2}\\b",
    flags: "g",
    text: "Brand red #e40a2d, white #fff, and #12345 is too short.",
    note: "CSS colors in 3- or 6-digit hex.",
  },
  {
    id: "url",
    label: "Web address",
    pattern: "https?://[^\\s\"'<>]+",
    flags: "gi",
    text: "See https://heyjohnry.com/tools and HTTP://example.com/page?x=1 for details",
    note: "Links starting http:// or https://, up to the next space or quote.",
  },
  {
    id: "ipv4",
    label: "IPv4 address",
    pattern: "\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b",
    flags: "g",
    text: "Server 192.168.1.10, gateway 10.0.0.1, not 256.1.1.1",
    note: "Four numbers from 0 to 255 separated by dots.",
  },
];
