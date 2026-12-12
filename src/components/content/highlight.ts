/**
 * Tiny syntax highlighter for blog code blocks. It splits code into tokens
 * that the Markdown renderer wraps in styled <span>s, so nothing is ever
 * injected as HTML. It is deliberately small (no grammar packages): enough to
 * make TypeScript/TSX, JSON, HTML, CSS and shell snippets readable.
 */

export type TokenKind = "plain" | "keyword" | "string" | "comment" | "number" | "tag" | "attr" | "punct";
export interface Token {
  kind: TokenKind;
  text: string;
}

type Rule = [kind: TokenKind | "word", pattern: string];

const JS_KEYWORDS = new Set(
  (
    "import export from default const let var function return if else for while do switch case break continue new " +
    "class extends implements interface type enum as async await try catch finally throw typeof instanceof in of " +
    "void null undefined true false this super yield satisfies readonly public private protected static declare keyof"
  ).split(" ")
);
const SHELL_KEYWORDS = new Set("npm npx pnpm yarn bun node git cd export curl echo sudo cp mv rm mkdir cat".split(" "));

const STRING = String.raw`"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'`;

const RULES: Record<string, Rule[]> = {
  js: [
    ["comment", String.raw`\/\/[^\n]*|\/\*[\s\S]*?\*\/`],
    ["string", `${STRING}|\`(?:[^\`\\\\]|\\\\.)*\``],
    ["tag", String.raw`(?<=^|[\s(>{=?:,])<\/?[A-Za-z][\w.:-]*|\/>`],
    ["number", String.raw`\b\d[\d_]*(?:\.\d+)?\b`],
    ["word", String.raw`[A-Za-z_$][\w$]*`],
    ["punct", String.raw`=>|[{}()[\];,.:=<>+\-*/!?&|]`],
  ],
  json: [
    ["attr", String.raw`"(?:[^"\\\n]|\\.)*"(?=\s*:)`],
    ["string", String.raw`"(?:[^"\\\n]|\\.)*"`],
    ["number", String.raw`-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b`],
    ["keyword", String.raw`\b(?:true|false|null)\b`],
    ["punct", String.raw`[{}[\],:]`],
  ],
  html: [
    ["comment", String.raw`<!--[\s\S]*?-->`],
    ["tag", String.raw`<\/?[A-Za-z][\w:-]*|\/?>`],
    ["attr", String.raw`[\w:-]+(?==)`],
    ["string", STRING],
  ],
  css: [
    ["comment", String.raw`\/\*[\s\S]*?\*\/`],
    ["string", STRING],
    ["attr", String.raw`[\w-]+(?=\s*:)`],
    ["number", String.raw`-?\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms)?\b`],
    ["punct", String.raw`[{}();:,]`],
  ],
  shell: [
    ["comment", String.raw`(?<=^|\s)#[^\n]*`],
    ["string", STRING],
    ["attr", String.raw`(?<=\s)--?[\w-]+`],
    ["word", String.raw`[A-Za-z_][\w.-]*`],
  ],
};

const ALIASES: Record<string, keyof typeof RULES> = {
  js: "js", jsx: "js", ts: "js", tsx: "js", javascript: "js", typescript: "js", mjs: "js",
  json: "json", jsonc: "json",
  html: "html", xml: "html", svg: "html",
  css: "css",
  bash: "shell", sh: "shell", shell: "shell", zsh: "shell", console: "shell",
};

const compiled = new Map<string, { regex: RegExp; kinds: Rule[0][] }>();

function grammar(lang: keyof typeof RULES) {
  let entry = compiled.get(lang);
  if (!entry) {
    const rules = RULES[lang]!;
    entry = {
      regex: new RegExp(rules.map(([, p]) => `(${p})`).join("|"), "g"),
      kinds: rules.map(([kind]) => kind),
    };
    compiled.set(lang, entry);
  }
  return entry;
}

export function highlightCode(code: string, lang?: string): Token[] {
  const key = lang ? ALIASES[lang.toLowerCase()] : undefined;
  if (!key) return [{ kind: "plain", text: code }];
  const { regex, kinds } = grammar(key);
  const keywords = key === "shell" ? SHELL_KEYWORDS : JS_KEYWORDS;
  const tokens: Token[] = [];
  const push = (kind: TokenKind, text: string) => {
    const prev = tokens[tokens.length - 1];
    if (prev && prev.kind === kind) prev.text += text;
    else tokens.push({ kind, text });
  };

  regex.lastIndex = 0;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(code))) {
    if (match[0] === "") {
      regex.lastIndex++;
      continue;
    }
    if (match.index > last) push("plain", code.slice(last, match.index));
    const group = match.findIndex((m, i) => i > 0 && m !== undefined);
    let kind = kinds[group - 1] ?? "plain";
    if (kind === "word") {
      const next = code[match.index + match[0].length];
      kind = keywords.has(match[0]) ? "keyword" : key === "js" && next === "(" ? "tag" : "plain";
    }
    push(kind as TokenKind, match[0]);
    last = match.index + match[0].length;
  }
  if (last < code.length) push("plain", code.slice(last));
  return tokens;
}
