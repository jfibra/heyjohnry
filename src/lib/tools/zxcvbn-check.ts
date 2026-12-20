/**
 * zxcvbn-ts password check, loaded with a dynamic import only when someone
 * types in the checker. Runs entirely in the browser: no "pwned passwords"
 * matcher or any other network lookup is included.
 */
import { ZxcvbnFactory, type ZxcvbnResult } from "@zxcvbn-ts/core";
import { adjacencyGraphs, dictionary as commonDictionary } from "@zxcvbn-ts/language-common";
import { dictionary as enDictionary, translations } from "@zxcvbn-ts/language-en";

const factory = new ZxcvbnFactory({
  translations,
  graphs: adjacencyGraphs,
  dictionary: { ...commonDictionary, ...enDictionary },
});

export type { ZxcvbnResult };

export function checkPassword(password: string): ZxcvbnResult {
  return factory.check(password.slice(0, 256));
}
