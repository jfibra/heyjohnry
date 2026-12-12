import { CheckCircle2 } from "lucide-react";
import { trustStrip } from "@/data/trust";
import { isTodo } from "@/lib/todo";
import { RecommendedByLine } from "./Recommendations";

/** The promises in src/data/trust.ts that are confirmed and filled in. */
export function trustItems(): string[] {
  if (!trustStrip.confirmed) return [];
  return trustStrip.items.filter((item) => !isTodo(item));
}

/**
 * Shown near calls to action: "Recommended by 5 colleagues on LinkedIn",
 * then the promises ("Fixed quote before we start · You own 100% of the
 * code · …") once they are confirmed in src/data/trust.ts.
 */
export function TrustStrip({
  align = "center",
  className = "",
}: {
  align?: "center" | "left";
  className?: string;
}) {
  const items = trustItems();
  return (
    <div className={`space-y-3 ${className}`}>
      <RecommendedByLine align={align} />
      {items.length > 0 && (
        <ul
          aria-label="What every project includes"
          className={`flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm text-[#b4b8bb] ${
            align === "center" ? "justify-center text-center" : "justify-start"
          }`}
        >
          {items.map((item) => (
            <li key={item} className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#e40a2d] shrink-0" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
