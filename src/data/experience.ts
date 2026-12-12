export interface ExperienceItem {
  id: string;
  role: string;
  organization: string;
  period: string;
  location: string;
  description: string;
  achievements: string[];
  skills: string[];
  type: "Full-time" | "Contract / Freelance" | "Open Source";
}

export const experiences: ExperienceItem[] = [
  {
    id: "lead-dev",
    role: "Senior Full-Stack Engineer & Consultant",
    organization: "Independent / HeyJohnry Labs",
    period: "2023 — Present",
    location: "Remote",
    description:
      "Partnering with tech startups and businesses to architect and ship bespoke web applications, SaaS MVPs, and modern interactive digital experiences.",
    achievements: [
      "Engineered over 12 full-stack web products from concept to high-scale production deployment.",
      "Achieved sub-second First Contentful Paint and 99+ Core Web Vitals scores across all client frontends.",
      "Spearheaded database schema optimization and API caching strategies reducing server costs by ~40%.",
    ],
    skills: ["Next.js", "TypeScript", "React", "PostgreSQL", "Tailwind CSS", "GCP", "Vercel"],
    type: "Contract / Freelance",
  },
  {
    id: "fullstack-dev",
    role: "Full-Stack Web Developer",
    organization: "TODO-JOHNRY: employer name, or a plain description such as \"Digital agency (client work)\"",
    period: "2021 — 2023",
    location: "Hybrid",
    description:
      "Led end-to-end development of customer-facing portals, administrative tooling, and high-conversion e-commerce systems.",
    achievements: [
      "Developed reusable React UI component libraries adopted across 4 major flagship client apps.",
      "Integrated third-party payment gateways, automated webhook handlers, and transactional email systems.",
      "Mentored junior developers on TypeScript best practices, Git workflows, and unit testing.",
    ],
    skills: ["React", "Node.js", "Express", "REST APIs", "Prisma", "Docker", "Tailwind CSS"],
    type: "Full-time",
  },
  {
    id: "frontend-dev",
    role: "Frontend Engineer",
    organization: "TODO-JOHNRY: employer name, or a plain description of the company type",
    period: "2019 — 2021",
    location: "On-site",
    description:
      "Crafted responsive, accessible, and animation-rich user interfaces for modern web platforms.",
    achievements: [
      "Translated complex Figma design systems into pixel-perfect, accessible HTML/CSS/JavaScript components.",
      "Reduced bundle size by 35% via dynamic code-splitting and asset optimization pipelines.",
    ],
    skills: ["JavaScript", "HTML5/CSS3", "React", "Sass", "Webpack", "UI/UX Design"],
    type: "Full-time",
  },
];

export const experienceTimeline = experiences.map((e) => ({
  role: e.role,
  company: e.organization,
  period: e.period,
  description: e.description,
  technologies: e.skills,
}));
