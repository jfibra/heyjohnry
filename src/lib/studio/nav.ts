/** Studio sidebar structure. Icons are lucide-react component names. */
export interface NavItem {
  label: string;
  href: string;
  icon: string;
  /** Match child routes as active (default true) */
  prefix?: boolean;
  badgeKey?: "unreadNotifications" | "newLeads" | "dueFollowUps" | "openErrors";
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export const STUDIO_NAV: NavSection[] = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", href: "/studio", icon: "LayoutDashboard", prefix: false }],
  },
  {
    title: "Analytics",
    items: [
      { label: "Overview", href: "/studio/analytics", icon: "LineChart", prefix: false },
      { label: "Live Visitors", href: "/studio/analytics/live", icon: "Radio" },
      { label: "Traffic Sources", href: "/studio/analytics/sources", icon: "Share2" },
      { label: "Geographic", href: "/studio/analytics/geo", icon: "Globe2" },
      { label: "Devices & Browsers", href: "/studio/analytics/devices", icon: "MonitorSmartphone" },
      { label: "Pages & Engagement", href: "/studio/analytics/pages", icon: "FileText" },
      { label: "Events & Conversions", href: "/studio/analytics/events", icon: "MousePointerClick" },
      { label: "Visitor Journeys", href: "/studio/analytics/sessions", icon: "Route" },
    ],
  },
  {
    title: "Business",
    items: [
      { label: "Leads & Inquiries", href: "/studio/business/leads", icon: "Inbox", badgeKey: "newLeads" },
      { label: "Clients", href: "/studio/business/clients", icon: "Users" },
      { label: "Opportunities", href: "/studio/business/opportunities", icon: "Target" },
      { label: "Proposals", href: "/studio/business/proposals", icon: "FileSignature" },
      { label: "Projects", href: "/studio/business/projects", icon: "Briefcase" },
      { label: "Follow-ups", href: "/studio/business/follow-ups", icon: "AlarmClock", badgeKey: "dueFollowUps" },
    ],
  },
  {
    title: "Website",
    items: [
      { label: "Homepage", href: "/studio/website/homepage", icon: "Home" },
      { label: "About", href: "/studio/website/about", icon: "UserRound" },
      { label: "Portfolio", href: "/studio/website/portfolio", icon: "FolderKanban" },
      { label: "Services", href: "/studio/website/services", icon: "Layers" },
      { label: "Blog", href: "/studio/website/blog", icon: "PenSquare" },
      { label: "Developer Tools", href: "/studio/website/tools", icon: "Wrench" },
      { label: "Short Links & QR Codes", href: "/studio/website/links", icon: "Link2" },
      { label: "Skills & Experience", href: "/studio/website/skills", icon: "Award" },
      { label: "Testimonials", href: "/studio/website/testimonials", icon: "Quote" },
      { label: "FAQs", href: "/studio/website/faqs", icon: "HelpCircle" },
      { label: "SEO Management", href: "/studio/website/seo", icon: "Search" },
    ],
  },
  {
    title: "Developer",
    items: [
      { label: "Tool Performance", href: "/studio/developer/tools", icon: "Gauge" },
      { label: "API & Integrations", href: "/studio/developer/integrations", icon: "Plug" },
      { label: "Website Health", href: "/studio/developer/health", icon: "HeartPulse" },
      { label: "Error Logs", href: "/studio/developer/errors", icon: "Bug", badgeKey: "openErrors" },
      { label: "Activity Logs", href: "/studio/developer/activity", icon: "History" },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Notifications", href: "/studio/notifications", icon: "Bell", badgeKey: "unreadNotifications" },
      { label: "Profile", href: "/studio/profile", icon: "CircleUser" },
      { label: "Settings", href: "/studio/settings", icon: "Settings" },
    ],
  },
];
