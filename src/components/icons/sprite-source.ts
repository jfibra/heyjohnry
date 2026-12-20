/**
 * What goes into public/icons/brands.svg: every social and tech-stack mark,
 * as <symbol id="social-linkedin">, <symbol id="stack-react"> and so on.
 * Pages reference the file with <use>, so the path data isn't repeated in
 * each page's HTML and React payload. Rebuild after changing an icon:
 * node scripts/icons/build-sprite.ts (a unit test fails while it's stale).
 */
import { SOCIAL_ICON_PATHS } from "../social/socialIconPaths.ts";
import { STACK_ICONS } from "../conversion/stackIcons.ts";

export function spriteSymbols(): { id: string; d: string }[] {
  return [
    ...Object.entries(SOCIAL_ICON_PATHS).map(([name, d]) => ({ id: `social-${name}`, d })),
    ...Object.entries(STACK_ICONS).map(([name, d]) => ({ id: `stack-${name}`, d })),
  ];
}

export function spriteSvg(): string {
  const symbols = spriteSymbols()
    .map(({ id, d }) => `<symbol id="${id}" viewBox="0 0 24 24"><path d="${d}"/></symbol>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg">${symbols}</svg>\n`;
}
