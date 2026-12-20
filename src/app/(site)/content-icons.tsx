import type { LucideIcon, LucideProps } from "lucide-react";
import {
  Award,
  BarChart3,
  Braces,
  Bot,
  Boxes,
  Briefcase,
  CheckCircle2,
  Clock,
  Cloud,
  CloudLightning,
  Code2,
  Compass,
  Cpu,
  Database,
  FileCode,
  FileJson,
  Gauge,
  GitBranch,
  Globe,
  HardDrive,
  Heart,
  KeyRound,
  Layers,
  Layout,
  LayoutDashboard,
  Lightbulb,
  Link2,
  Mail,
  Maximize2,
  MessageSquare,
  Minimize2,
  Monitor,
  Network,
  Palette,
  PenTool,
  QrCode,
  Rocket,
  ScanSearch,
  Search,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Target,
  Terminal,
  TrendingUp,
  Unlink,
  Users,
  Workflow,
  Wrench,
  Zap,
} from "lucide-react";

/**
 * Icons that CMS content (homepage highlights, about principles, developer
 * tools) can reference by name. Kept to a curated list so the public bundle
 * doesn't ship the whole icon set. Studio icon pickers use the same names.
 */
export const CONTENT_ICONS = {
  Award,
  BarChart3,
  Braces,
  Bot,
  Boxes,
  Briefcase,
  CheckCircle2,
  Clock,
  Cloud,
  CloudLightning,
  Code2,
  Compass,
  Cpu,
  Database,
  FileCode,
  FileJson,
  Gauge,
  GitBranch,
  Globe,
  HardDrive,
  Heart,
  KeyRound,
  Layers,
  Layout,
  LayoutDashboard,
  Lightbulb,
  Link2,
  Mail,
  Maximize2,
  MessageSquare,
  Minimize2,
  Monitor,
  Network,
  Palette,
  PenTool,
  QrCode,
  Rocket,
  ScanSearch,
  Search,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Target,
  Terminal,
  TrendingUp,
  Unlink,
  Users,
  Workflow,
  Wrench,
  Zap,
} satisfies Record<string, LucideIcon>;

export type ContentIconName = keyof typeof CONTENT_ICONS;

export const CONTENT_ICON_NAMES = Object.keys(CONTENT_ICONS) as ContentIconName[];

export function isContentIcon(name: string | null | undefined): name is ContentIconName {
  return !!name && Object.prototype.hasOwnProperty.call(CONTENT_ICONS, name);
}

/** Renders a CMS icon by name; unknown names fall back to `fallback` (Wrench). */
export function ContentIcon({
  name,
  fallback = "Wrench",
  ...props
}: { name: string | null | undefined; fallback?: ContentIconName } & LucideProps) {
  const Icon = isContentIcon(name) ? CONTENT_ICONS[name] : CONTENT_ICONS[fallback];
  return <Icon {...props} />;
}
