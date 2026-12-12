import { Fragment, type ReactNode } from "react";

/**
 * Small, safe Markdown renderer for blog posts and Studio previews. It builds
 * React elements directly (no HTML injection), supports the subset authors
 * need — headings, paragraphs, lists, quotes, code, images, links, emphasis,
 * horizontal rules — and only allows http(s), mailto, tel and relative URLs.
 */

type Variant = "site" | "studio";

const STYLES: Record<Variant, Record<string, string>> = {
  site: {
    root: "space-y-5 text-sm sm:text-base text-[#b4b8bb] leading-relaxed",
    h1: "font-display text-3xl sm:text-4xl font-bold uppercase text-white pt-4",
    h2: "font-display text-2xl sm:text-3xl font-bold uppercase text-white pt-4 pb-2 border-b border-white/10",
    h3: "font-display text-xl font-bold uppercase text-[#e40a2d] pt-3",
    h4: "font-display text-lg font-semibold uppercase text-white pt-2",
    p: "",
    ul: "list-disc pl-6 space-y-2 marker:text-[#e40a2d]",
    ol: "list-decimal pl-6 space-y-2 marker:text-[#e40a2d]",
    quote: "border-l-4 border-[#e40a2d] bg-[#191919] rounded-r-xl px-5 py-3 italic text-white/85",
    pre: "overflow-x-auto rounded-xl bg-black/60 border border-white/10 p-4 text-[13px] leading-6 text-[#e5e7eb] font-mono",
    code: "rounded bg-white/10 px-1.5 py-0.5 text-[0.9em] text-white font-mono",
    a: "text-[#e40a2d] underline underline-offset-2 hover:text-white",
    hr: "border-white/10",
    img: "rounded-xl border border-white/10 w-full h-auto",
    strong: "text-white font-semibold",
  },
  studio: {
    root: "space-y-4 text-sm text-zinc-700 leading-relaxed",
    h1: "text-2xl font-semibold text-zinc-900",
    h2: "text-xl font-semibold text-zinc-900 pt-2",
    h3: "text-lg font-semibold text-zinc-900",
    h4: "text-base font-semibold text-zinc-900",
    p: "",
    ul: "list-disc pl-5 space-y-1",
    ol: "list-decimal pl-5 space-y-1",
    quote: "border-l-4 border-zinc-300 pl-4 italic text-zinc-600",
    pre: "overflow-x-auto rounded-lg bg-zinc-900 p-3 text-xs leading-5 text-zinc-100 font-mono",
    code: "rounded bg-zinc-100 px-1 py-0.5 text-[0.9em] text-zinc-800 font-mono",
    a: "text-[#e40a2d] underline underline-offset-2",
    hr: "border-zinc-200",
    img: "rounded-lg border border-zinc-200 max-w-full h-auto",
    strong: "font-semibold text-zinc-900",
  },
};

export function safeUrl(raw: string): string | null {
  const url = raw.trim();
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  if (url.startsWith("#")) return url;
  return null;
}

function renderInline(text: string, s: Record<string, string>, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // order matters: code, image, link, bold, italic
  const pattern = /(`[^`]+`)|(!\[[^\]]*\]\([^)\s]+\))|(\[[^\]]+\]\([^)\s]+\))|(\*\*[^*]+\*\*|__[^_]+__)|(\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${i++}`;
    if (match[1]) {
      nodes.push(<code key={key} className={s.code}>{token.slice(1, -1)}</code>);
    } else if (match[2]) {
      const [, alt, src] = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(token) ?? [];
      const href = src ? safeUrl(src) : null;
      // eslint-disable-next-line @next/next/no-img-element
      nodes.push(href ? <img key={key} src={href} alt={alt ?? ""} loading="lazy" className={s.img} /> : alt ?? "");
    } else if (match[3]) {
      const [, label, target] = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token) ?? [];
      const href = target ? safeUrl(target) : null;
      const external = href ? /^https?:/i.test(href) : false;
      nodes.push(
        href ? (
          <a key={key} href={href} className={s.a} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {renderInline(label ?? "", s, key)}
          </a>
        ) : (
          label
        )
      );
    } else if (match[4]) {
      nodes.push(<strong key={key} className={s.strong}>{renderInline(token.slice(2, -2), s, key)}</strong>);
    } else if (match[5]) {
      nodes.push(<em key={key}>{renderInline(token.slice(1, -1), s, key)}</em>);
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

interface Block {
  type: "h" | "p" | "ul" | "ol" | "quote" | "code" | "hr";
  level?: number;
  lines: string[];
  lang?: string;
}

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) {
      i++;
      continue;
    }
    const fence = /^```\s*([\w-]*)\s*$/.exec(line.trim());
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i]!.trim())) body.push(lines[i++]!);
      i++;
      blocks.push({ type: "code", lines: body, lang: fence[1] || undefined });
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push({ type: "h", level: heading[1]!.length, lines: [heading[2]!.trim()] });
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      blocks.push({ type: "hr", lines: [] });
      i++;
      continue;
    }
    if (/^\s*>/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i]!)) body.push(lines[i++]!.replace(/^\s*>\s?/, ""));
      blocks.push({ type: "quote", lines: body });
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i]!)) items.push(lines[i++]!.replace(/^\s*[-*+]\s+/, ""));
      blocks.push({ type: "ul", lines: items });
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i]!)) items.push(lines[i++]!.replace(/^\s*\d+[.)]\s+/, ""));
      blocks.push({ type: "ol", lines: items });
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() &&
      !/^(#{1,4})\s|^```|^\s*>|^\s*[-*+]\s+|^\s*\d+[.)]\s+/.test(lines[i]!)
    ) {
      para.push(lines[i++]!.trim());
    }
    blocks.push({ type: "p", lines: para });
  }
  return blocks;
}

export function Markdown({
  content,
  variant = "site",
  skipFirstH1 = false,
  className,
}: {
  content: string;
  variant?: Variant;
  /** Blog pages render the title separately. */
  skipFirstH1?: boolean;
  className?: string;
}) {
  const s = STYLES[variant];
  const blocks = parseBlocks(content || "");
  const skipIndex = skipFirstH1 ? blocks.findIndex((b) => b.type === "h" && b.level === 1) : -1;

  return (
    <div className={[s.root, className].filter(Boolean).join(" ")}>
      {blocks.map((block, idx) => {
        const key = `b${idx}`;
        switch (block.type) {
          case "h": {
            if (idx === skipIndex) return null;
            const level = Math.min(4, block.level ?? 2);
            // Site pages render their own <h1>, so a "#" heading in the
            // content becomes an <h2> (same styling) to keep a single H1.
            const tagLevel = variant === "site" ? Math.max(2, level) : level;
            const Tag = (`h${tagLevel}` as "h1" | "h2" | "h3" | "h4");
            return <Tag key={key} className={s[`h${level}`]}>{renderInline(block.lines[0] ?? "", s, key)}</Tag>;
          }
          case "ul":
          case "ol": {
            const List = block.type;
            return (
              <List key={key} className={s[block.type]}>
                {block.lines.map((item, j) => (
                  <li key={j}>{renderInline(item, s, `${key}-${j}`)}</li>
                ))}
              </List>
            );
          }
          case "quote":
            return (
              <blockquote key={key} className={s.quote}>
                {renderInline(block.lines.join(" "), s, key)}
              </blockquote>
            );
          case "code":
            return (
              <pre key={key} className={s.pre} data-lang={block.lang}>
                <code>{block.lines.join("\n")}</code>
              </pre>
            );
          case "hr":
            return <hr key={key} className={s.hr} />;
          default:
            return (
              <p key={key} className={s.p || undefined}>
                {block.lines.map((line, j) => (
                  <Fragment key={j}>
                    {j > 0 ? " " : null}
                    {renderInline(line, s, `${key}-${j}`)}
                  </Fragment>
                ))}
              </p>
            );
        }
      })}
    </div>
  );
}

/** Rough reading time for Markdown content (220 wpm, minimum 1 minute). */
export function readingMinutes(content: string): number {
  const words = (content || "").replace(/```[\s\S]*?```/g, " ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}
