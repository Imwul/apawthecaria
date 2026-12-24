import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { REAGENTS, isForagingPreparationAvailableInSeason, resolveForaging, type Season } from '../rules';
import { forageRows, type ForageRow, type NeededTag } from '../foragingScene';
import ForagePlaces from './ForagePlaces';
import ForagingScene, { type ForagingSceneProps } from './ForagingScene';

const rowsFor = (card: number, input: { season?: Season; points?: number; needed?: NeededTag[]; only?: string[] } = {}): ForageRow[] => {
  const season = input.season || 'Summer';
  const search = resolveForaging({
    transactionId: 'scene', state: {
      season, currentRegion: 'Forest', currentLocationType: 'Wilds', foragingPoints: input.points || 0, inventory: [], toolIds: []
    },
    forageRegion: 'Forest', locationRelation: 'current', card
  });
  return forageRows({
    candidates: search.value!.candidates.filter(row => !input.only || input.only.includes(row.reagentId)),
    season, foragingPoints: input.points || 0, needed: input.needed || [], toolIds: []
  });
};
const scene = (props: Partial<ForagingSceneProps>) => renderToStaticMarkup(createElement(ForagingScene, {
  kind: '채집', title: '여름의 숲에서 재료 찾기', status: { days: '남은 날 9일', goal: '여정 목표 2/6' },
  cards: [{ suit: '♥', value: 7 }], cardImage: (suit, value) => `${suit}${value}.svg`, told: ['♥ 7을 뽑았어요.'],
  find: null, prompt: null, onPrompt: vi.fn(), ...props
}));
const cherry = REAGENTS.find(row => row.canonicalName === 'Cherry Trees')!;
const text = (html: string) => html.replace(/<[^>]+>/g, ' ');

describe('one search, one window', () => {
  it('reads as the rulebook plays it: the card, what it reaches, then what goes in the Bag', () => {
    const html = scene({ find: { rows: rowsFor(7), hours: 1, onTake: vi.fn(), pass: { note: '빈손으로 가면 채집 포인트가 1 올라요 (0 → 1).', onPass: vi.fn() } } });
    const order = ['♥7.svg', '♥ 7을 뽑았어요.', '무엇을 담을까요?', '빈손으로 가면 채집 포인트가 1 올라요', '빈손으로 지나가기', '가방에 담기'].map(part => html.indexOf(part));
    expect(order.every(at => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('never asks the player for a card', () => {
    const html = scene({ find: { rows: rowsFor(7), hours: 1, onTake: vi.fn() } });
    expect(html).not.toMatch(/<select|type="number"|뽑은 카드 입력|랜덤 뽑기/);
  });

  it.each(['Summer', 'Spring'] as const)('offers every Cherry Tree Part of the season, with or without the Tool to prepare it (%s)', season => {
    const rows = rowsFor(12, { season, only: [cherry.id] });
    const html = scene({ find: { rows, hours: 1, onTake: vi.fn() } });
    const seasonal = cherry.preparations.filter(part => isForagingPreparationAvailableInSeason(part, season));
    expect([...html.matchAll(/data-choice="([^"]+)"/g)].map(match => match[1]).sort()).toEqual(seasonal.map(part => part.id).sort());
    expect(html).not.toMatch(/data-choice="[^"]+"[^>]*disabled/);
    if (season === 'Summer') expect(html).toContain('약을 지을 때');
  });

  it('puts what the Patient needs first and says which effect that is', () => {
    const needed: NeededTag[] = [{ tag: 'PAIN', threshold: 1 }];
    const rows = rowsFor(13, { needed });
    const html = scene({ find: { rows, hours: 1, onTake: vi.fn() } });
    const wanted = rows.filter(row => row.relevant && row.reach !== 'missed');
    expect(wanted.length).toBeGreaterThan(0);
    expect(html).toContain(`필요한 약효가 있는 재료 ${wanted.length}가지`);
    expect(html.indexOf('필요한 약효가 있는 재료')).toBeLessThan(html.indexOf('처방과 상관없는 재료'));
  });

  it('names the Points a Reagent costs before it is pressed', () => {
    const rows = rowsFor(2, { points: 2 });
    const spend = rows.find(row => row.reach === 'spend')!;
    expect(text(scene({ find: { rows: [spend], hours: 1, onTake: vi.fn() } }))).toContain(`채집 포인트 ${spend.gap} 쓰고 얻기`);
  });

  it('goes on with one press when the card reaches nothing', () => {
    const rows = rowsFor(12).map(row => ({ ...row, reach: 'missed' as const, gap: 3 }));
    const html = scene({ find: { rows, hours: 1, onTake: vi.fn(), pass: { note: '빈손으로 가면 채집 포인트가 1 올라요 (0 → 1).', onPass: vi.fn() } } });
    expect(html).not.toContain('가방에 담기');
    expect(html).not.toContain('빈손으로 지나가기');
    expect(html).toMatch(/<button[^>]*>다음<\/button>/);
    expect(html).toContain('채집 포인트가 1 올라요');
  });

  it('lets one of two cards be pressed, and shows no way out while neither is written down', () => {
    const html = scene({ cards: [{ suit: '♥', value: 3 }, { suit: '♠', value: 11 }], onPickCard: vi.fn() });
    expect(html.match(/foraging-scene__pick[\s\S]*♥3\.svg[\s\S]*♠11\.svg/)).not.toBeNull();
    expect(html).not.toContain('나중에 이어 하기');
    expect(scene({ onLeave: vi.fn() })).toContain('나중에 이어 하기');
  });

  it('asks a question from the rules in place of the list, in the same window', () => {
    const html = scene({
      find: { rows: rowsFor(7), hours: 1, onTake: vi.fn() },
      prompt: { title: '티탄 카메라', message: '이 카드로 할까요?', options: [{ value: 'keep', label: '이 카드로 찾기' }] }
    });
    expect(html).toContain('이 카드로 할까요?');
    expect(html).not.toContain('무엇을 담을까요?');
    expect(html.match(/role="dialog"/g)).toHaveLength(1);
  });

  it('ends a finished search with its story and one button', () => {
    const html = scene({ told: ['큰짐승이 나타나 채집을 그만두고 달아났어요.'], onEnd: vi.fn() });
    expect(html).toContain('달아났어요');
    expect(html.match(/<button[^>]*>다음<\/button>/g)).toHaveLength(1);
  });
});

describe('where to search', () => {
  it('shows what each place promises, and why a place is closed instead of hiding it', () => {
    const html = text(renderToStaticMarkup(createElement(ForagePlaces, { onGo: vi.fn(), groups: [
      { title: '어디서 찾을까요?', note: '누르면 바로 카드를 뽑아요.', places: [
        { id: 'here', label: '이곳, 숲 · 1시간', lines: [{ when: 'PAIN 1', then: '재료 3가지' }], blocked: '정착지와 도시 안에서는 채집할 수 없어요' },
        { id: 'near', label: '이웃한 늪지 · 2시간', lines: [{ when: 'PAIN 1', then: '재료 7가지, 희귀도 2부터' }] }
      ] },
      { title: '길동무를 혼자 보낼까요?', places: [] }
    ] })));
    expect(html.replace(/\s+/g, ' ')).toContain('지금은 고를 수 없어요 · 정착지와 도시 안에서는 채집할 수 없어요');
    expect(html).not.toContain('재료 3가지');
    expect(html).toContain('재료 7가지, 희귀도 2부터');
    expect(html).not.toContain('길동무를 혼자 보낼까요?');
  });
});
