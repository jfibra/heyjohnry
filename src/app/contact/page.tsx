import React from "react";
import { ContactSection } from "@/components/sections/ContactSection";

export const metadata = {
  title: "Contact Us",
  description:
    "Get in touch with Johnry Fibra for web engineering, SaaS development, and technical consulting.",
};

export default function ContactPage() {
  return (
    <div className="relative py-12 sm:py-20 bg-gradient-to-b from-slate-50/70 via-white to-slate-50/50 min-h-[90vh] overflow-hidden">
      {/* Ambient Aesthetic Backgrounds */}
      <div className="ambient-hero-orb-1" />
      <div className="ambient-hero-orb-2" />
      <div className="absolute inset-0 bg-grid-pattern opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <ContactSection />
      </div>
    </div>
  );
}
