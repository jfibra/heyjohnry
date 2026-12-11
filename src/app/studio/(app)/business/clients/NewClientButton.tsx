"use client";

import { Modal } from "@/components/studio/ui/forms";
import { Button } from "@/components/studio/ui/primitives";
import { StudioIcon } from "@/components/studio/icons";
import { ClientForm } from "@/components/studio/business/ClientForm";
import { createClientRecord } from "./actions";

export function NewClientButton({ label = "New client", variant = "primary" }: { label?: string; variant?: "primary" | "secondary" }) {
  return (
    <Modal
      size="lg"
      title="New client"
      description="Add a client manually. Clients can also be created by converting a lead."
      trigger={(open) => (
        <Button variant={variant} onClick={open}>
          <StudioIcon name="Plus" className="h-4 w-4" /> {label}
        </Button>
      )}
    >
      {(close) => <ClientForm action={createClientRecord} submitLabel="Create client" onCancel={close} />}
    </Modal>
  );
}
