"use client";

import { useState, useTransition } from "react";
import type { ProjectStatus } from "@/lib/studio/types";
import { Select } from "@/components/studio/ui/fields";
import { toast } from "@/components/studio/ui/toast";
import { StudioIcon } from "@/components/studio/icons";
import { PROJECT_STATUSES, PROJECT_STATUS_LABELS } from "@/components/studio/business/constants";
import { setProjectStatus } from "../actions";

/** Quick status change from the project header (the DB notifies admins of the change). */
export function ProjectStatusSelect({ projectId, status }: { projectId: string; status: ProjectStatus }) {
  const [value, setValue] = useState<ProjectStatus>(status);
  const [pending, startTransition] = useTransition();
  return (
    <label className="flex items-center gap-2 text-xs font-medium text-zinc-600">
      Status
      <span className="relative">
        <Select
          value={value}
          disabled={pending}
          aria-busy={pending}
          className="h-8 w-40 text-[13px]"
          onChange={(e) => {
            const next = e.target.value as ProjectStatus;
            const previous = value;
            setValue(next);
            startTransition(async () => {
              const result = await setProjectStatus(projectId, next);
              if (result.ok) toast.success(result.message ?? "Status updated");
              else {
                toast.error(result.error);
                setValue(previous);
              }
            });
          }}
        >
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {PROJECT_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
        {pending && <StudioIcon name="Loader2" className="absolute -right-6 top-2 h-4 w-4 animate-spin text-zinc-400" />}
      </span>
    </label>
  );
}
