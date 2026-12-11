import type { ProposalStatus } from "@/lib/studio/types";
import { ActionButton } from "@/components/studio/ui/forms";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";
import { setProposalStatus } from "./actions";

const NEXT: Record<ProposalStatus, { status: ProposalStatus; label: string; icon: StudioIconName }[]> = {
  draft: [{ status: "sent", label: "Mark sent", icon: "Send" }],
  sent: [
    { status: "viewed", label: "Viewed", icon: "Eye" },
    { status: "accepted", label: "Accepted", icon: "CheckCircle2" },
    { status: "declined", label: "Declined", icon: "XCircle" },
  ],
  viewed: [
    { status: "accepted", label: "Accepted", icon: "CheckCircle2" },
    { status: "declined", label: "Declined", icon: "XCircle" },
  ],
  accepted: [],
  declined: [],
  expired: [{ status: "sent", label: "Re-send", icon: "Send" }],
};

/** One-click status transitions; `expired` is offered when the validity date has passed. */
export function ProposalTransitions({ id, title, status, pastValidity }: { id: string; title: string; status: ProposalStatus; pastValidity: boolean }) {
  const steps = [...NEXT[status]];
  if (pastValidity && (status === "sent" || status === "viewed")) steps.push({ status: "expired", label: "Expired", icon: "Clock" });
  if (!steps.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {steps.map((step) => (
        <ActionButton
          key={step.status}
          action={setProposalStatus.bind(null, id, step.status)}
          size="sm"
          variant="outline"
          className="h-7 px-2 text-xs"
          title={`${step.label}: ${title}`}
        >
          <StudioIcon name={step.icon} className="h-3.5 w-3.5" />
          {step.label}
        </ActionButton>
      ))}
    </div>
  );
}
