"use client";

import React from "react";
import Image from "next/image";
import { Project } from "@/data/projects";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { GithubIcon } from "@/components/ui/Icons";
import { Layers, BarChart3, Lock, Globe } from "lucide-react";

export interface ProjectModalProps {
  project: Project | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ProjectModal({ project, isOpen, onClose }: ProjectModalProps) {
  if (!project) return null;

  const domainName = project.liveUrl
    ? project.liveUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")
    : `${project.slug}.com`;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={project.title}>
      <div className="space-y-6">
        {/* Browser Mockup Preview in Modal */}
        <div className="browser-frame border border-slate-200 shadow-sm rounded-xl overflow-hidden">
          <div className="browser-header">
            <div className="browser-dot bg-rose-400" />
            <div className="browser-dot bg-amber-400" />
            <div className="browser-dot bg-emerald-400" />
            <div className="browser-address">
              <Lock className="w-2.5 h-2.5 text-slate-400 mr-1 shrink-0" />
              <span className="truncate">{domainName}</span>
            </div>
          </div>
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100">
            <Image
              src={project.image || `/images/projects/${project.slug}.jpg`}
              alt={`${project.title} Preview Mockup`}
              fill
              className="object-cover object-top"
              sizes="(max-width: 768px) 100vw, 650px"
            />
          </div>
        </div>

        {/* Badges & Category */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="blue" size="md">
            {project.category}
          </Badge>
          {project.badge && (
            <Badge variant="purple" size="md">
              {project.badge}
            </Badge>
          )}
        </div>

        {/* Tagline */}
        <p className="text-base text-slate-900 font-semibold leading-relaxed">
          {project.tagline}
        </p>

        {/* Long Description */}
        <div className="text-sm text-slate-600 space-y-3 leading-relaxed">
          <p>{project.longDescription || project.description}</p>
        </div>

        {/* Challenges & Solutions */}
        {project.challenges && (
          <div className="space-y-3 pt-2">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="font-bold text-slate-900 mb-1">Key Engineering Challenge:</div>
              <div className="text-slate-600 leading-relaxed">{project.challenges}</div>
            </div>
            {project.solutions && (
              <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-100 text-xs">
                <div className="font-bold text-blue-900 mb-1">Technical Solution:</div>
                <div className="text-blue-800 leading-relaxed">{project.solutions}</div>
              </div>
            )}
          </div>
        )}

        {/* Key Metrics / Highlights */}
        {project.metrics && project.metrics.length > 0 && (
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 mb-3">
              <BarChart3 className="w-4 h-4 text-blue-600" /> Key Project Highlights
            </div>
            <div className="space-y-2">
              {project.metrics.map((metric, idx) => (
                <div key={idx} className="bg-white p-2.5 rounded-lg border border-slate-200 text-xs text-slate-700 font-medium flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                  <span>{metric}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tech Stack */}
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 mb-2.5">
            <Layers className="w-4 h-4 text-blue-600" /> Technologies &amp; Architecture
          </div>
          <div className="flex flex-wrap gap-2">
            {project.tags.map((tech) => (
              <span
                key={tech}
                className="text-xs px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-slate-700 font-medium"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-4 border-t border-slate-200">
          {project.liveUrl && (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto"
            >
              <Button
                variant="primary"
                className="w-full"
                icon={<Globe className="w-4 h-4" />}
                iconPosition="right"
              >
                Visit Live Website
              </Button>
            </a>
          )}
          {project.githubUrl && (
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto"
            >
              <Button
                variant="outline"
                className="w-full"
                icon={<GithubIcon className="w-4 h-4" />}
              >
                View Repository
              </Button>
            </a>
          )}
        </div>
      </div>
    </Modal>
  );
}
