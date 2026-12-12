import { CheckCircle2 } from "lucide-react";
import { trustStrip } from "@/data/trust";
import { isTodo } from "@/lib/todo";

/** The promises in src/data/trust.ts that are confirmed and filled in. */
export function trustItems(): string[] {
  if (!trustStrip.confirmed) return [];
  return trustStrip.items.filter((item) => !isTodo(item));
}

/**
 * "Fixed quote before we start · You own 100% of the code · …", shown near
 * calls to action. Renders nothing until the promises are confirmed in
 * src/data/trust.ts.
 */
export function TrustStrip({
  align = "center",
  className = "",
}: {
  align?: "center" | "left";
  className?: string;
}) {
  const items = trustItems();
  if (items.length === 0) return null;
  return (
    <ul
      aria-label="What every project includes"
      className={`flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm text-[#b4b8bb] ${
        align === "center" ? "justify-center text-center" : "justify-start"
      } ${className}`}
    >
      {items.map((item) => (
        <li key={item} className="inline-flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#e40a2d] shrink-0" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
