/**
 * Word and character counter: counts, reading time, keyword density and
 * platform limits. Plain functions with no imports, so they run in the
 * browser and in unit tests alike. Regular expressions that need Unicode
 * property escapes are built with `new RegExp` (the TypeScript target is
 * ES2017) and avoid lookbehind, which older Safari versions reject.
 */

/** Average adult silent reading speed for non-fiction (Brysbaert, 2019, Journal of Memory and Language 109). */
export const READING_WPM = 238;
/** Average speed reading aloud, from the same review. */
export const READ_ALOUD_WPM = 183;

/**
 * Published limits. X: docs.x.com "Counting characters". Instagram: Meta's
 * Instagram Graph API reference (IG User Media, caption). LinkedIn: LinkedIn
 * Help, "Differences between posting updates and publishing articles".
 */
export const PLATFORM_LIMITS = {
  x: 280,
  instagram: { caption: 2200, hashtags: 30, mentions: 20 },
  linkedin: 3000,
} as const;

const CJK = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}";
const cjkChar = new RegExp(`[${CJK}]`, "gu");
// A word: letters, marks and digits, joined by an apostrophe or hyphen ("don't", "e-mail"),
// or by a point or comma between digits ("1,000", "3.5").
const wordPattern = new RegExp("[\\p{L}\\p{M}\\p{N}]+(?:(?:['\u2019\\-]|[.,](?=\\p{N}))[\\p{L}\\p{M}\\p{N}]+)*", "gu");
const hasWordChar = new RegExp("[\\p{L}\\p{N}]", "u");
const whitespace = new RegExp("\\s", "u");

/** The words of `text`, in order and as typed. Chinese and Japanese characters count one word each, as word processors count them. */
export function tokenize(text: string): string[] {
  return text.replace(cjkChar, " $& ").match(wordPattern) ?? [];
}

const normalizeWord = (w: string) => w.toLowerCase().replace(/\u2019/g, "'");

type SegmenterLike = { segment(input: string): Iterable<{ segment: string }> };
function segmenter(granularity: "grapheme" | "sentence"): SegmenterLike | null {
  const Segmenter = (Intl as unknown as { Segmenter?: new (locale: string | undefined, options: { granularity: string }) => SegmenterLike }).Segmenter;
  return Segmenter ? new Segmenter(undefined, { granularity }) : null;
}

/** Characters as people see them: an emoji with a skin tone or a flag counts once. */
export function graphemes(text: string): string[] {
  const seg = segmenter("grapheme");
  return seg ? Array.from(seg.segment(text), (s) => s.segment) : Array.from(text);
}

/** Sentences that contain at least one letter or digit. */
export function sentences(text: string): string[] {
  const seg = segmenter("sentence");
  const parts = seg ? Array.from(seg.segment(text), (s) => s.segment) : text.split(/[.!?\u2026]+\s+|\n+/);
  return parts.flatMap((p) => p.split(/\n+/)).map((p) => p.trim()).filter((p) => hasWordChar.test(p));
}

export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  readingSeconds: number;
  speakingSeconds: number;
  /** Average words per sentence, rounded to one decimal. */
  averageSentence: number;
  longestSentence: number;
}

export function textStats(text: string): TextStats {
  const words = tokenize(text).length;
  const chars = graphemes(text);
  const list = sentences(text);
  const lengths = list.map((s) => tokenize(s).length);
  return {
    words,
    characters: chars.length,
    charactersNoSpaces: chars.filter((c) => !whitespace.test(c)).length,
    sentences: list.length,
    paragraphs: text.split(/\r?\n/).filter((line) => hasWordChar.test(line)).length,
    readingSeconds: Math.round((words / READING_WPM) * 60),
    speakingSeconds: Math.round((words / READ_ALOUD_WPM) * 60),
    averageSentence: list.length ? Math.round((words / list.length) * 10) / 10 : 0,
    longestSentence: lengths.reduce((max, n) => (n > max ? n : max), 0),
  };
}

/** "45 sec", "3 min 20 sec", "12 min". */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds} sec`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes >= 10) return `${Math.round(seconds / 60)} min`;
  return rest ? `${minutes} min ${rest} sec` : `${minutes} min`;
}

// Common words left out of keyword density when asked: English, then Filipino.
const ENGLISH = `a about above after again against all also am an and any are aren't as at be because been before being below between both but by
can can't could did didn't do does doesn't doing don't down during each few for from further get got had has have having he her here hers herself
him himself his how i i'm if in into is isn't it it's its itself just let's may me might more most must my myself no nor not now of off on once only
or other our ours ourselves out over own same shall she should so some such than that that's the their theirs them themselves then there there's
these they they're this those through to too under until up us very was wasn't we we're were weren't what when where which while who whom why will
with won't would you you're your yours yourself yourselves`;
const FILIPINO = `ako akin amin ang at atin ay ba daw dahil din dito diyan doon e eh hindi ikaw iyan iyo iyon ito ka kami kanya kapag kasi kay kaya kayo
ko kung lang may mayroon mga mo na naman namin nang natin ng nga ni nila ninyo nito niya niyan noon o pa para pero po raw rin sa si sila siya ta tayo
wala yan yun yung`;
export const COMMON_WORDS: ReadonlySet<string> = new Set(`${ENGLISH} ${FILIPINO}`.split(/\s+/).filter(Boolean));

const isNumber = (w: string) => /^[\d.,]+$/.test(w);
const isCommon = (w: string) => COMMON_WORDS.has(w) || isNumber(w);

export interface KeywordRow {
  phrase: string;
  count: number;
  /** Share of all words, in percent, one decimal. */
  density: number;
}

/** Lower-cased words, sentence by sentence, so phrases never run across two sentences. */
function sentenceWords(text: string): string[][] {
  return sentences(text).map((s) => tokenize(s).map(normalizeWord));
}

/**
 * The most used words (n = 1) or phrases (n = 2 or 3). Density is the count
 * divided by the total number of words. With ignoreCommon, single words that
 * are common (or numbers) are skipped, and so are phrases that start or end
 * with one. Phrases need at least two uses to be listed.
 */
export function keywordDensity(text: string, options: { n: 1 | 2 | 3; ignoreCommon: boolean; limit?: number }): KeywordRow[] {
  const groups = sentenceWords(text);
  const total = groups.reduce((sum, g) => sum + g.length, 0);
  if (!total) return [];
  const counts = new Map<string, number>();
  for (const words of groups) {
    for (let i = 0; i + options.n <= words.length; i++) {
      const gram = words.slice(i, i + options.n);
      if (options.ignoreCommon && (isCommon(gram[0]) || isCommon(gram[gram.length - 1]))) continue;
      if (gram.every(isNumber)) continue;
      const key = gram.join(" ");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const min = options.n === 1 ? 1 : 2;
  return [...counts]
    .filter(([, count]) => count >= min)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, options.limit ?? 10)
    .map(([phrase, count]) => ({ phrase, count, density: Math.round((count / total) * 1000) / 10 }));
}

/** How often a word or phrase appears (whole words, any case), and its density. */
export function phraseCount(text: string, phrase: string): { count: number; density: number } {
  const target = tokenize(phrase).map(normalizeWord);
  const groups = sentenceWords(text);
  const total = groups.reduce((sum, g) => sum + g.length, 0);
  if (!target.length || !total) return { count: 0, density: 0 };
  let count = 0;
  for (const words of groups) {
    for (let i = 0; i + target.length <= words.length; i++) {
      if (target.every((w, j) => words[i + j] === w)) count++;
    }
  }
  return { count, density: Math.round((count / total) * 1000) / 10 };
}

// --- X (Twitter) ------------------------------------------------------------

// Code points that count once on X (twitter-text v3 configuration); everything else counts twice.
const X_SINGLE: [number, number][] = [
  [0, 4351],
  [8192, 8205],
  [8208, 8223],
  [8242, 8247],
];
const X_URL_LENGTH = 23;
const TLDS = "com|net|org|ph|io|co|ai|app|dev|gov|edu|info|biz|me|us|uk|au|ca|de|fr|es|it|nl|jp|kr|cn|sg|my|in|id|th|vn|hk|tw|nz|xyz|site|online|store|shop|tech|page|link|ly|tv|fm|asia|blog|news|live|cloud|digital|art|design";
const urlPattern = new RegExp(
  `(^|[\\s(])((?:https?:\\/\\/[^\\s]+)|(?:(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+(?:${TLDS})(?::\\d+)?(?:\\/[^\\s]*)?))(?=$|[\\s).,!?;:'"])`,
  "giu",
);
const pictographic = new RegExp("\\p{Extended_Pictographic}|\\p{Regional_Indicator}|\\u20e3", "u");

function isEmoji(grapheme: string): boolean {
  if (!pictographic.test(grapheme)) return false;
  const cp = grapheme.codePointAt(0) ?? 0;
  // © and ® count as plain characters unless shown as emoji (with U+FE0F).
  return cp > 0xff || grapheme.includes("\ufe0f");
}

/** Links found the way X finds them: with http(s):// or as a bare domain such as example.com/page. Trailing punctuation isn't part of a link. */
export function findLinks(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(urlPattern)) out.push(m[2].replace(/[.,!?;:'"]+$/, ""));
  return out;
}

/**
 * Length of a post as X counts it: text normalized to NFC, every link counts
 * 23, every emoji 2, and other characters 1 or 2 by their code point (Latin,
 * punctuation and common symbols 1; Chinese, Japanese, Korean and most other
 * scripts 2).
 */
export function xLength(text: string): number {
  const normalized = text.normalize("NFC");
  let total = 0;
  let rest = "";
  let last = 0;
  for (const m of normalized.matchAll(urlPattern)) {
    const link = m[2].replace(/[.,!?;:'"]+$/, "");
    const start = (m.index ?? 0) + m[1].length;
    rest += normalized.slice(last, start);
    last = start + link.length;
    total += X_URL_LENGTH;
  }
  rest += normalized.slice(last);
  for (const g of graphemes(rest)) {
    if (isEmoji(g)) {
      total += 2;
      continue;
    }
    for (const ch of g) {
      const cp = ch.codePointAt(0) ?? 0;
      total += X_SINGLE.some(([lo, hi]) => cp >= lo && cp <= hi) ? 1 : 2;
    }
  }
  return total;
}

const hashtagPattern = new RegExp("(^|[^\\p{L}\\p{N}_&])#[\\p{L}\\p{M}\\p{N}_]+", "gu");
const mentionPattern = new RegExp("(^|[^\\p{L}\\p{N}_])@[A-Za-z0-9._]+", "gu");

export function countHashtags(text: string): number {
  return Array.from(text.matchAll(hashtagPattern)).length;
}

export function countMentions(text: string): number {
  return Array.from(text.matchAll(mentionPattern)).length;
}
