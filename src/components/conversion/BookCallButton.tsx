import { SplitPillButton } from "@/components/ui/SplitPillButton";
import { bookingUrl, BOOK_CALL_LABEL } from "@/lib/booking";

/**
 * "Book a free 15-min call": opens the scheduling link from
 * siteConfig.bookingUrl in a new tab and records a book_call event (the
 * tracker adds the page path; `placement` says which button on the page).
 * Renders nothing while the link is unset.
 */
export function BookCallButton({
  placement,
  label = BOOK_CALL_LABEL,
  size = "md",
  variant = "outline",
  className,
}: {
  /** Where the button sits, e.g. "home hero"; sent as the event label. */
  placement: string;
  label?: string;
  size?: "sm" | "md" | "lg";
  variant?: "crimson" | "outline";
  className?: string;
}) {
  const url = bookingUrl();
  if (!url) return null;
  return (
    <SplitPillButton
      label={label}
      href={url}
      external
      size={size}
      variant={variant}
      className={className}
      track={{ event: "book_call", category: "conversion", label: placement }}
    />
  );
}
