import {
  BarChart3,
  Bot,
  Cloud,
  Code2,
  Cpu,
  Database,
  Gauge,
  Globe,
  LayoutDashboard,
  Layers,
  Megaphone,
  Palette,
  PenTool,
  Plug,
  Rocket,
  Search,
  Server,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Workflow,
  Wrench,
  Zap,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

/**
 * Icons a service card can use on the public /services page. The first six
 * are the ones the site shipped with; services store the name as a string.
 * Shared by the public page, the Studio editor and server-side validation.
 */
export const SERVICE_ICONS = {
  LayoutDashboard,
  Globe,
  Wrench,
  ShoppingBag,
  Bot,
  Palette,
  Code2,
  Smartphone,
  Server,
  Database,
  Cloud,
  Cpu,
  Workflow,
  Plug,
  Search,
  BarChart3,
  Gauge,
  Rocket,
  ShieldCheck,
  Zap,
  Sparkles,
  Layers,
  Megaphone,
  PenTool,
} satisfies Record<string, LucideIcon>;

export type ServiceIconName = keyof typeof SERVICE_ICONS;

export const SERVICE_ICON_NAMES = Object.keys(SERVICE_ICONS) as [ServiceIconName, ...ServiceIconName[]];

export const DEFAULT_SERVICE_ICON: ServiceIconName = "LayoutDashboard";

export function isServiceIcon(name: string | null | undefined): name is ServiceIconName {
  return !!name && Object.prototype.hasOwnProperty.call(SERVICE_ICONS, name);
}

/** Renders a service icon by name (unknown names fall back to LayoutDashboard). */
export function ServiceIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = isServiceIcon(name) ? SERVICE_ICONS[name] : SERVICE_ICONS[DEFAULT_SERVICE_ICON];
  return <Icon {...props} />;
}

/** "ShoppingBag" -> "Shopping bag" */
export function iconLabel(name: string): string {
  return name
    .replace(/([a-z])([A-Z0-9])/g, "$1 $2")
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
}
