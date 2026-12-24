import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { RULE_TAGS } from './rules/tags';
import { RULE_TAG_INKS, ruleTagInk, ruleTagName, splitRuleTagText, englishRuleTagText } from './ruleTagPresentation';
import { RuleTagText } from './components/RuleTag';

const luminance = (hex: string) => {
  const channels = hex.slice(1).match(/../g)!.map(channel => parseInt(channel, 16) / 255)
    .map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
};

const mix = (ink: string, ground: string, share: number) => `#${[1, 3, 5].map(at => Math.round(
  parseInt(ink.slice(at, at + 2), 16) * share + parseInt(ground.slice(at, at + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
const contrast = (light: string, dark: string) => (luminance(light) + .05) / (luminance(dark) + .05);
// @ts-expect-error Vitest runs this source audit in Node; the browser build does not include Node types.
const css: string = (await import('node:fs')).readFileSync(new URL('./storybook.css', import.meta.url), 'utf8');

describe('game tag reading', () => {
  it('keeps all 22 tags readable in their own ink, on the page and over their own stroke', () => {
    expect(Object.keys(RULE_TAG_INKS).sort()).toEqual([...RULE_TAGS].sort());
    const share = Number(css.match(/color-mix\(in srgb, var\(--tag-ink\) (\d+)%, transparent\) 58% 88%/)?.[1]) / 100;
    expect(share).toBeGreaterThan(0);
    for (const tag of RULE_TAGS) {
      const ink = ruleTagInk(tag);
      expect(contrast('#f1f2d6', ink), `${tag} on the green strip`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(mix(ink, '#fff9e9', share), ink), `${tag} over its stroke`).toBeGreaterThanOrEqual(4.5);
    }
    expect(new Set(Object.values(RULE_TAG_INKS)).size).toBe(22);
  });
  it('writes a tag as a word, the same everywhere, and flows with the sentence around it', () => {
    expect(RULE_TAGS.map(ruleTagName)).toContain('Temperature');
    expect(ruleTagName('parasites')).toBe('Parasite');
    expect(ruleTagName('사용자 태그')).toBe('사용자 태그');
    const block = css.slice(css.indexOf('.rule-tag[data-rule-tag] {')).split('}')[0];
    expect(block).toContain('display: inline-block');
    expect(block).not.toMatch(/border|!important/);
  });
  it('uses exact canonical identities and keeps unknown labels neutral', () => {
    expect(ruleTagInk('parasites')).toBe(ruleTagInk('PARASITE'));
    expect(ruleTagInk('PAINT')).not.toBe(ruleTagInk('PAIN'));
    expect(splitRuleTagText('PAINT 2')).toEqual([{ text: 'PAINT 2' }]);
  });
  it('cleans known legacy bilingual tag fields without changing surrounding words', () => {
    expect(englishRuleTagText('통증 (PAIN) 2 OR WOUND · 상처 1')).toBe('PAIN 2 OR WOUND 1');
    expect(englishRuleTagText('통증에 관한 나의 기억')).toBe('통증에 관한 나의 기억');
  });
  it('retains alternative recipes, separate doses and minimum FAIR rather than merging requirements', () => {
    const recipe = '(INFECTION 3 + INFECTION 2) OR (PAIN 2 + MINIMUM FAIR 3)';
    const parts = splitRuleTagText(recipe);
    expect(parts.filter(part => 'tag' in part)).toEqual([
      { tag: 'INFECTION', value: '3', minimum: false },
      { tag: 'INFECTION', value: '2', minimum: false },
      { tag: 'PAIN', value: '2', minimum: false },
      { tag: 'FAIR', value: '3', minimum: true }
    ]);
    expect(parts.filter(part => 'text' in part).map(part => part.text).join('')).toBe('( + ) OR ( + )');
    const html = renderToStaticMarkup(<RuleTagText text={recipe} />);
    expect(html.replace(/<[^>]*>/g, '')).toBe('(Infection 3 + Infection 2) OR (Pain 2 + Fair ≥ 3)');
    expect(html).not.toContain('통증 (PAIN)');
  });
  it('keeps the numerical progress attached to the label in comparisons', () => {
    const html = renderToStaticMarkup(<RuleTagText text="PAIN 0/2 · FAIR 3/3" />);
    expect(html.replace(/<[^>]*>/g, '')).toBe('Pain 0/2 · Fair 3/3');
    expect(html).toContain('data-rule-tag="FAIR"');
  });
});
