import ToolLinksNav from "./ToolLinksNav";

/** The developer tools, linked from each other. */
export const DEV_PAGES = [
  { href: "/tools/json-formatter", label: "JSON formatter" },
  { href: "/tools/base64-encode-decode", label: "Base64 encode and decode" },
  { href: "/tools/url-encode-decode", label: "URL encode and decode" },
  { href: "/tools/jwt-decoder", label: "JWT decoder" },
  { href: "/tools/regex-tester", label: "Regex tester" },
  { href: "/tools/unix-timestamp-converter", label: "Unix timestamp converter" },
  { href: "/tools/uuid-generator", label: "UUID generator" },
] as const;

export default function DevToolsNav({ current }: { current: string }) {
  return <ToolLinksNav label="Developer tools" heading="More free developer tools" pages={DEV_PAGES} current={current} />;
}
