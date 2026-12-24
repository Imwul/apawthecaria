import { RULE_TAGS, normalizeRuleTag } from './rules/tags';
import type { RuleTag } from './rules/types';
import { RULE_TAG_LABELS_KO } from './localization/ruleTagsKo';
import { TAG_READING_KO } from './localization/tagReadingKo';

// Each effect keeps its familiar hue: letters in this ink, over a light stroke of the same ink.
export const RULE_TAG_INKS: Record<RuleTag, string> = {
  PAIN: '#9f272f',
  WOUND: '#a03822',
  INFECTION: '#29663b',
  PARASITE: '#7a4a24',
  SENSES: '#633596',
  SLEEP: '#30559e',
  BREATH: '#195d8b',
  BURN: '#7a5900',
  FUR: '#66503c',
  FEATHER: '#17676b',
  HIDE: '#794726',
  SCALE: '#126c51',
  POISON: '#89308d',
  STOMACH: '#536a12',
  TEMPERATURE: '#994305',
  JOY: '#795500',
  MOOD: '#97384d',
  INSTINCT: '#514942',
  ELSEWHERE: '#216837',
  NERVES: '#572698',
  FAIR: '#6f5814',
  FOUL: '#694b7c'
};

export const ruleTagInk = (tag: string): string => {
  const canonical = normalizeRuleTag(tag);
  return canonical ? RULE_TAG_INKS[canonical] : '#55574a';
};

/** How a tag is written on the page: "Pain", not "PAIN". Names that are not game tags stay as they are. */
export const ruleTagName = (tag: string): string => {
  const canonical = normalizeRuleTag(tag);
  return canonical ? canonical[0] + canonical.slice(1).toLowerCase() : tag;
};

/** Only tag fields use this; player-written memories are never rewritten. */
export function englishRuleTagText(text: string): string {
  let result = text;
  for (const tag of RULE_TAGS) {
    for (const label of new Set([RULE_TAG_LABELS_KO[tag], TAG_READING_KO[tag]])) {
      result = result.replaceAll(`${label} (${tag})`, tag).replaceAll(`${tag} · ${label}`, tag);
    }
  }
  return result;
}

export type TagTextPart = { text: string } | { tag: RuleTag; value?: string; minimum: boolean };
export function splitRuleTagText(text: string): TagTextPart[] {
  const input = englishRuleTagText(text);
  const matcher = new RegExp(`\\b(MINIMUM\\s+)?(${RULE_TAGS.join('|')})\\b(?:[ \\t]+([+-]?\\d+(?:/\\d+)?))?`, 'g');
  const parts: TagTextPart[] = [];
  let cursor = 0;
  for (const match of input.matchAll(matcher)) {
    // The tag already stands out, so "[FAIR 2]" does not need its brackets as well.
    const framed = input[match.index - 1] === '[' && input[match.index + match[0].length] === ']' && match.index > cursor;
    const until = framed ? match.index - 1 : match.index;
    if (until > cursor) parts.push({ text: input.slice(cursor, until) });
    parts.push({ tag: match[2] as RuleTag, value: match[3], minimum: Boolean(match[1]) });
    cursor = match.index + match[0].length + (framed ? 1 : 0);
  }
  if (cursor < input.length) parts.push({ text: input.slice(cursor) });
  return parts;
}
