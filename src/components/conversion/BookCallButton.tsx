import { SplitPillButton } from "@/components/ui/SplitPillButton";
import { bookingUrl } from "@/lib/booking";

/**
 * "Book a 15-min call" — opens the scheduling link from siteConfig.bookingUrl.
 * Renders nothing until that link is set (it is a TODO-JOHNRY placeholder).
 */
export function BookCallButton({
  label = "Book a 15-min call",
  size = "md",
  variant = "outline",
  className,
}: {
  label?: string;
  size?: "sm" | "md" | "lg";
  variant?: "crimson" | "outline";
  className?: string;
}) {
  const url = bookingUrl();
  if (!url) return null;
  return <SplitPillButton label={label} href={url} external size={size} variant={variant} className={className} />;
}
