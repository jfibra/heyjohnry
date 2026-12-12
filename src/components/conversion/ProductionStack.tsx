import { productionStack } from "@/data/productionStack";
import { isTodo } from "@/lib/todo";
import { Reveal } from "@/components/mystory/MotionPrimitives";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { STACK_ICONS } from "./stackIcons";

/** Groups with their real (non-TODO) tools; empty groups are dropped. */
function visibleStack() {
  return productionStack
    .map((group) => ({
      title: group.title,
      tools: group.tools.filter((tool) => !isTodo(tool.name) && !isTodo(tool.usage)),
    }))
    .filter((group) => group.tools.length > 0);
}

/**
 * "Shipped in production": the tools used on live projects, grouped, each
 * with one line about how it was used. Replaces the old skill % bars.
 */
export function ProductionStack() {
  const groups = visibleStack();
  if (groups.length === 0) return null;
  return (
    <div>
      <Reveal className="mb-14">
        <SectionTitle
          eyebrow="MY STACK"
          title="SHIPPED IN PRODUCTION"
          description="Tools I have used on live client projects and on this site, and what I used them for."
          align="center"
        />
      </Reveal>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {groups.map((group) => (
          <Reveal key={group.title}>
            <section
              aria-labelledby={`stack-${group.title.replace(/\W+/g, "-").toLowerCase()}`}
              className="rounded-[20px] bg-[#141414] border border-white/10 p-6 sm:p-8 h-full"
            >
              <h3
                id={`stack-${group.title.replace(/\W+/g, "-").toLowerCase()}`}
                className="font-display text-lg font-bold uppercase tracking-[0.14em] text-[#e40a2d] mb-5"
              >
                {group.title}
              </h3>
              <ul className="space-y-4">
                {group.tools.map((tool) => {
                  const icon = tool.icon ? STACK_ICONS[tool.icon] : undefined;
                  return (
                    <li key={tool.name} className="flex items-start gap-4">
                      <span className="w-11 h-11 shrink-0 rounded-xl bg-[#191919] border border-white/10 text-white flex items-center justify-center">
                        {icon ? (
                          <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
                            <path d={icon} />
                          </svg>
                        ) : (
                          <span aria-hidden="true" className="font-display text-sm font-bold">
                            {tool.name.charAt(0)}
                          </span>
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="font-display text-base font-bold uppercase tracking-wide text-white">
                          {tool.name}
                        </div>
                        <p className="text-sm text-[#878c8f] leading-relaxed">{tool.usage}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
