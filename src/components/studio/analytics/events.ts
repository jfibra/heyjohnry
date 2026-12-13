import type { StudioIconName } from "@/components/studio/icons";

/** Icon per tracked event name (see src/lib/analytics/tracker.ts). */
const EVENT_ICONS: Record<string, StudioIconName> = {
  contact_submit: "Send",
  hire_me_click: "Target",
  book_call: "CalendarClock",
  email_click: "Mail",
  phone_click: "Phone",
  whatsapp_click: "MessageSquare",
  form_start: "PenSquare",
  outbound_click: "ExternalLink",
  social_click: "Share2",
  project_click: "FolderKanban",
  file_download: "Download",
  tool_launch: "Wrench",
  tool_action: "Zap",
  video_play: "PlayCircle",
  video_complete: "CheckCircle2",
  web_vital: "Gauge",
};

export function eventIcon(name: string): StudioIconName {
  return EVENT_ICONS[name] ?? "MousePointerClick";
}
