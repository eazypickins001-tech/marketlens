/**
 * Number extraction for the validators.
 *
 * Only standalone numbers count. The `4` in "naira4coin" and the `15` in
 * "Galaxy A15" are part of words, not claims, and treating them as numbers made
 * the validator reject perfectly good prose about real product names.
 */

export function standaloneNumbers(text: string): string[] {
  const matches = text.match(/(?<![A-Za-z0-9])\d[\d,]*(?:\.\d+)?(?![A-Za-z0-9])/g) ?? [];
  return matches.map((token) => token.replace(/,/g, ''));
}
