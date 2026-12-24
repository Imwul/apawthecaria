// @ts-expect-error Vitest runs this in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { RulebookReferenceRequest } from '../rulebook/types';
import RulebookReferenceDrawer from './RulebookReferenceDrawer';

const drawer = (request: RulebookReferenceRequest) => renderToStaticMarkup(createElement(RulebookReferenceDrawer, { request, onClose: vi.fn() }));
const chips = (markup: string) => [...(markup.match(/<nav[^>]*aria-label="함께 찾은 것"[^>]*>(.*?)<\/nav>/)?.[1] || '').matchAll(/<button([^>]*)>(.*?)<\/button>/g)]
  .map(([, attributes, inside]) => ({ on: attributes.includes('aria-pressed="true"'), text: inside.replace(/<[^>]+>/g, '|') }));

describe('the rulebook panel beside a link', () => {
  it('names each thing on the page once and marks the one being read', () => {
    const found = chips(drawer({ page: 62, title: '도구' }));
    expect(found.map(chip => chip.text)).toEqual(['도구와 개조', '캔버스 천막', '구리 프라이팬', '철제 가마솥', '나무껍질 배', '기본 도구 교체품', '석궁', '석궁 볼트']);
    expect(found.map(chip => chip.on)).toEqual([true, false, false, false, false, false, false, false]);
  });

  it('adds the page only to names that would read the same', () => {
    const found = chips(drawer({ query: '도구', title: '도구' }));
    const names = found.map(chip => chip.text.split('|')[0]);
    for (const [at, chip] of found.entries()) expect(chip.text.includes('p.'), chip.text).toBe(names.indexOf(names[at]) !== names.lastIndexOf(names[at]));
  });

  it('leaves the choice out when the link asked for one thing', () => {
    expect(chips(drawer({ entryId: 'tool:big-iron-cauldron', page: 62, title: '보존하기' }))).toEqual([]);
  });

  it('wraps the names instead of hiding them sideways, with room before the text', () => {
    const css = readFileSync(new URL('../feature-layout.css', import.meta.url), 'utf8');
    expect(css).not.toMatch(/\.rulebook-drawer > nav[^{]*\{[^}]*(?:overflow-x|min-width: 12rem)/);
    expect(css).toMatch(/\.rulebook-drawer > nav \{[^}]*margin-bottom: 1\.5rem/);
  });
});
