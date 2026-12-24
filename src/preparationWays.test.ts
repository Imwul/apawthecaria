// @ts-expect-error Vitest runs this in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import PreparationWays from './components/PreparationWays';
import { preparationWays } from './preparationWays';
import { TOOL_BY_ID } from './rules/data/tools';
import { shownReference } from './rulebook/readingPresentation';
import type { CanonicalToolState } from './rules/toolEngine';

const book = JSON.parse(readFileSync(new URL('../extracted_rulebook.json', import.meta.url), 'utf8')) as (string | { text: string })[];
const page = (n: number) => { const row = book[n - 1]; return (typeof row === 'string' ? row : row.text).replace(/-\s*\n/g, '-').replace(/\s+/g, ' '); };
const tool = (toolId: string, more: Partial<CanonicalToolState> = {}): CanonicalToolState => ({ instanceId: toolId, toolId, upgradeId: null, charges: null, broken: false, consumed: false, acquiredBy: 'test', appliedEffectIds: [], ...more });
const basics = ['belt-knife', 'mortar-and-pestle', 'camp-kettle', 'teeth', 'paws'].map(id => tool(id));
const names = (rows: readonly { name: string }[]) => rows.map(row => row.name);

describe('조제 방법 on 나와 가방', () => {
  it('sends the reader to the page that really describes each way', () => {
    const { now, later } = preparationWays(basics, []);
    const pages = Object.fromEntries([...now, ...later].map(row => [row.id, row.page]));
    const words: Record<string, string> = { grind: '[GRIND/CRUSH]', boil: '[BOIL/BREW]', chew: '[CHEW/DIGEST]', add: '[ADD/APPLY]', cook: '[COOKED]', distil: '[DISTILLED]', catalyse: '[CATALYSE]', pound: '[POUND]', 'double-boil': '[DOUBLE BOIL]', purify: '[PURIFY]' };
    expect(Object.keys(pages).sort()).toEqual(Object.keys(words).sort());
    for (const [id, word] of Object.entries(words)) expect(page(pages[id]), id).toContain(word);
    expect(page(pages.distil)).toContain('[PRESERVE]');
    // A link opens that very tool or lesson, not the whole page to look through.
    for (const row of [...now, ...later].filter(entry => entry.does)) expect(shownReference(row.entryId!)?.sourcePage, row.id).toBe(row.page);
  });

  it('parts what the bag can already do from what still needs a tool or a lesson', () => {
    const start = preparationWays(basics, []);
    expect(names(start.now)).toEqual(['갈기 · 부수기', '끓이기 · 우려내기', '씹기 · 소화하기', '넣기 · 바르기']);
    expect(names(start.later)).toEqual(['요리하기', '증류하기 · 보존하기', '촉매로 합치기', '가루로 빻기', '이중탕', '정화하기']);
    const grown = preparationWays([tool('mortar-and-pestle', { upgradeId: 'granite-mortar' }), tool('camp-kettle', { upgradeId: 'double-boiler' }), tool('big-iron-cauldron'), tool('glass-alembic'), tool('copper-frying-pan')], ['purify-trained']);
    expect(grown.later).toEqual([]);
    expect(grown.now.find(row => row.id === 'grind')?.lines).toEqual(['화강암 절구와 공이']);
  });

  it('asks the price and the place the tool is really sold at', () => {
    const { later } = preparationWays(basics, []);
    const row = (id: string) => later.find(entry => entry.id === id)!;
    expect(row('cook').price).toBe(`장신구 ${TOOL_BY_ID.get('copper-frying-pan')!.cost}개`);
    expect(row('cook').lines.join(' ')).toContain('구리 프라이팬이 있어야 해요. 산맥 정착지에서 구해요.');
    expect(row('distil').lines.join(' ')).toContain('철제 가마솥이 있어야 해요. 산맥·늪지 정착지에서 구해요.');
    expect(row('catalyse').lines.join(' ')).toContain('호수 정착지에서 구해요.');
    expect(row('double-boil').price).toBe('장신구 3개');
    expect(row('purify').price).toBeUndefined();
    expect(row('purify').lines.join(' ')).toContain('봄에 산맥에서 채집하다');
  });

  it('says a broken or lost tool is why a way is closed', () => {
    const { now, later } = preparationWays([tool('camp-kettle', { broken: true })], []);
    expect(names(now)).toEqual(['씹기 · 소화하기', '넣기 · 바르기']);
    expect(later.find(row => row.id === 'boil')?.lines).toEqual(['낡은 캠프 주전자가 부서져 있어요. 고치면 다시 할 수 있어요.']);
    expect(later.find(row => row.id === 'grind')?.lines).toEqual(['나무 절구와 공이가 있어야 해요. 어느 정착지나 도시에서든 구해요.']);
  });

  it('never says a name twice, and links only the ways with a rule of their own', () => {
    const markup = renderToStaticMarkup(createElement(PreparationWays, { tools: basics, conditions: [], onOpen: vi.fn() }));
    const read = markup.replace(/ aria-label="[^"]*"/g, '');
    for (const name of ['갈기 · 부수기', '끓이기 · 우려내기', '요리하기', '이중탕', '정화하기']) expect(read.split(name)).toHaveLength(2);
    expect(read.indexOf('지금 할 수 있어요')).toBeLessThan(read.indexOf('갈기 · 부수기'));
    expect(read.indexOf('넣기 · 바르기')).toBeLessThan(read.indexOf('아직 할 수 없어요'));
    expect(read.indexOf('아직 할 수 없어요')).toBeLessThan(read.indexOf('요리하기'));
    const sentences = [...read.matchAll(/<p>([^<]+)<\/p>/g)].map(([, said]) => said);
    expect(new Set(sentences).size).toBe(sentences.length);
    expect([...read.matchAll(/룰북 (\d+)쪽/g)].map(([, at]) => at)).toEqual(['62', '63', '66', '66', '180']);
    expect(read).not.toContain('rotate');
  });
});
