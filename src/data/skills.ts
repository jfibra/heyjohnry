export interface SkillItem {
  name: string;
  level: "Advanced" | "Proficient" | "Specialized";
  iconName: string;
  highlight?: boolean;
}

export interface SkillGroup {
  category: string;
  description: string;
  color: string;
  skills: SkillItem[];
}

export const skillGroups: SkillGroup[] = [
  {
    category: "Frontend Engineering",
    description: "Building responsive, blazing-fast, and accessible web experiences",
    color: "from-cyan-500/20 to-blue-500/20 text-cyan-400 border-cyan-500/30",
    skills: [
      { name: "React 19 / Next.js", level: "Advanced", iconName: "Code2", highlight: true },
      { name: "TypeScript", level: "Advanced", iconName: "FileCode", highlight: true },
      { name: "Tailwind CSS", level: "Advanced", iconName: "Palette", highlight: true },
      { name: "Framer Motion", level: "Proficient", iconName: "Sparkles" },
      { name: "HTML5 / Semantic A11y", level: "Advanced", iconName: "Globe" },
      { name: "State Management (Zustand/Redux)", level: "Proficient", iconName: "Layers" },
      { name: "Web Performance & Core Web Vitals", level: "Specialized", iconName: "Gauge", highlight: true },
    ],
  },
  {
    category: "Backend & APIs",
    description: "Architecting resilient, type-safe APIs and backend services",
    color: "from-violet-500/20 to-purple-500/20 text-violet-400 border-violet-500/30",
    skills: [
      { name: "Node.js / Express", level: "Advanced", iconName: "Server", highlight: true },
      { name: "Next.js Server Actions & Route Handlers", level: "Advanced", iconName: "Cpu", highlight: true },
      { name: "REST & GraphQL APIs", level: "Proficient", iconName: "Network" },
      { name: "Authentication (NextAuth / JWT / OAuth)", level: "Proficient", iconName: "ShieldCheck" },
      { name: "Microservices Architecture", level: "Specialized", iconName: "Boxes" },
      { name: "Python / FastApi", level: "Proficient", iconName: "Terminal" },
    ],
  },
  {
    category: "Databases & Storage",
    description: "Designing optimized schemas, queries, and data workflows",
    color: "from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30",
    skills: [
      { name: "PostgreSQL & Supabase", level: "Advanced", iconName: "Database", highlight: true },
      { name: "Prisma & Drizzle ORM", level: "Advanced", iconName: "Workflow", highlight: true },
      { name: "Redis & In-Memory Caching", level: "Proficient", iconName: "Zap" },
      { name: "MongoDB", level: "Proficient", iconName: "HardDrive" },
      { name: "Google Cloud Storage / S3", level: "Proficient", iconName: "Cloud" },
    ],
  },
  {
    category: "DevOps, Cloud & Tooling",
    description: "Automating deployments, CI/CD pipelines, and cloud environments",
    color: "from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/30",
    skills: [
      { name: "Vercel & Edge Network", level: "Advanced", iconName: "CloudLightning", highlight: true },
      { name: "Docker & Containerization", level: "Proficient", iconName: "Container" },
      { name: "Git & GitHub Actions CI/CD", level: "Advanced", iconName: "GitBranch", highlight: true },
      { name: "Google Cloud Platform (GCP)", level: "Proficient", iconName: "CloudFog" },
      { name: "Testing (Vitest / Playwright)", level: "Proficient", iconName: "CheckCircle2" },
      { name: "Figma to Code", level: "Advanced", iconName: "Layout" },
    ],
  },
];
