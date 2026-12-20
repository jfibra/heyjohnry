/**
 * One GA4 event for every free tool: tool_use with tool_name (the tool's
 * slug) and tool_option (the main choice, such as a preset or mode). Also
 * recorded in the site's own analytics. Never the address, text or file
 * someone used the tool on.
 */
import { track } from "@/lib/analytics/browser";

export function toolUse(toolName: string, toolOption: string) {
  if (typeof window === "undefined") return;
  const params = { tool_name: toolName, tool_option: toolOption.slice(0, 100) };
  window.gtag?.("event", "tool_use", params);
  track("tool_use", { category: "tools", label: toolName, props: params });
}
