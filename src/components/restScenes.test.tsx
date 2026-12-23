import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { RowTalkView } from '../rowTalk';
import BarrowScene, { type BarrowSceneProps } from './BarrowScene';
import BarterScene, { type BarterStage } from './BarterScene';
import MarketPlace from './MarketPlace';
import RestSeason, { type RestSeasonProps } from './RestSeason';
import ChoiceList from './ChoiceList';
import { RowTalkPanel } from './RowTalk';
import { PROMPT_DECLINED, ScenePromptBox } from './ScenePromptBox';
import TradeRows, { type TradeRow } from './TradeRows';

const status = { days: '겨울, 스풀킵', bag: { text: '가방 2/6', urgent: false } };
const cardImage = (suit: string, value: number) => `${suit}${value}.svg`;
const html = (node: ReactElement) => renderToStaticMarkup(node);
const readsInOrder = (markup: string, parts: string[]) => {
  const page = markup.replace(/<link[^>]*>| aria-label="[^"]*"/g, '');
  const at = parts.map(part => page.indexOf(part));
  parts.forEach((part, index) => expect(at[index], part).toBeGreaterThan(-1));
  expect([...at].sort((a, b) => a - b)).toEqual(at);
};
const button = (page: string, label: string) => page.match(new RegExp(`<button[^>]*>${label}</button>`))![0];
const row = (id: string, more: Partial<TradeRow> = {}): TradeRow => ({ id, title: `${id} 이름`, price: `${id} 값`, note: `${id} 효과`, act: { label: `${id} 누르기`, onPress: vi.fn() }, ...more });
const quiet: RowTalkView = { place: '', trail: [], question: null, lines: [], problem: '' };
const panel = (view: RowTalkView) => createElement(RowTalkPanel, { view, cardImage, onAnswer: vi.fn(), onAgain: vi.fn(), onStop: vi.fn(), onRemember: vi.fn() });

describe('between two Journeys', () => {
  const show = (props: Partial<RestSeasonProps>) => html(createElement(RestSeason, {
    status, picture: null, here: ['긴 길을 마쳤어요.'], told: [], closed: [], visits: [], home: [], view: null, talk: null, onRemember: vi.fn(), ...props
  }));

  it('hears the rumour first, then offers every activity with what it brings, in sight', () => {
    const page = show({ rumour: row('소문'), activities: [row('가'), row('나')], closed: [row('다', { act: { label: '하기', blocked: '도시에서만 할 수 있어요', onPress: vi.fn() } })] });
    readsInOrder(page, ['겨울, 스풀킵', '긴 길을 마쳤어요.', '소문 효과', '무엇을 하며 지낼까요?', '가 이름', '가 값', '가 효과', '가 누르기', '나 이름', '이번에는 못 하는 것 1가지', '도시에서만 할 수 있어요']);
    expect(page).not.toMatch(/<select|role="dialog"/);
  });

  it('turns the season on the same page, after the player has looked back on the activity', () => {
    const page = show({ season: { story: ['푹 쉬었어요.'], memory: { journalId: 'j', label: '이번 휴식기는 어땠나요?' }, rows: [row('봄으로'), row('겨울에 머물기')] } });
    readsInOrder(page, ['푹 쉬었어요.', '이번 휴식기는 어땠나요?', '안 써도 괜찮아요', '다음 계절로 넘어갈까요?', '봄으로 효과', '겨울에 머물기 효과']);
    expect(page).not.toContain('무엇을 하며 지낼까요?');
  });
});

describe('the market', () => {
  const show = (view: RowTalkView | null) => html(createElement(MarketPlace, {
    status, title: '스풀킵 장터', here: [], told: [], have: [{ title: '장신구 4개', lines: ['무게 2/6'] }], view, talk: view && panel(view),
    sections: [{ id: 'tools', title: '도구', rows: [row('석궁'), row('천막', { act: { label: '사기', blocked: '장신구가 2개 모자라요', onPress: vi.fn() } })], elsewhere: [row('향신료')] }],
    back: [{ label: '휴식기로 돌아가기', note: '', onPress: vi.fn() }], bypass: { on: false, onChange: vi.fn() }
  }));

  it('keeps what one owns before the wares, and says what is still short', () => {
    const page = show(null);
    readsInOrder(page, ['장신구 4개', '무게 2/6', '석궁 값', '석궁 효과', '장신구가 2개 모자라요', '다른 곳에 가면 있는 것 1가지', '휴식기로 돌아가기']);
    expect(button(page, '사기')).toContain('disabled');
    expect(button(page, '석궁 누르기')).not.toContain('disabled');
  });

  it('asks and answers under the ware that was pressed', () => {
    readsInOrder(show({ ...quiet, place: '석궁', trail: ['벨트 칼'], question: { title: '값', message: '무엇을 낼까요?', options: [{ value: 'a', label: '유리구슬' }] } }),
      ['석궁 누르기', '벨트 칼', '무엇을 낼까요?', '유리구슬', '처음부터 다시 고르기', '천막 이름']);
    readsInOrder(show({ ...quiet, place: '석궁', lines: ['석궁을 샀어요.'], memory: { journalId: 'j', label: '누가 팔았나요?' } }), ['석궁 누르기', '석궁을 샀어요.', '누가 팔았나요?', '천막 이름']);
  });

  it('takes nothing back once a card is turned', () => {
    const page = html(panel({ ...quiet, trail: ['고른 것'], question: { title: '재료', message: '무엇을 받을까요?', options: [{ value: 'a', label: '톱니' }], cards: [{ suit: '♠', value: 8, owner: '잠수' }] } }));
    expect(page).toContain('♠8.svg');
    expect(page).not.toContain('처음부터 다시 고르기');
    expect(page).toContain('나중에 고르기');
  });
});

describe('small promises of the rows', () => {
  it('offers one way to say no, not two', () => {
    const ask = (value: string, label: string) => html(panel({ ...quiet, question: { title: '값', message: '낼까요?', options: [{ value: 'a', label: '내기' }, { value, label }] } }));
    expect(ask('b', '깎아 보기')).toContain('그만두기');
    expect(ask(PROMPT_DECLINED, '사지 않기')).not.toContain('그만두기');
  });

  it('says why something cannot be picked only while it cannot', () => {
    const list = (disabled: boolean) => html(createElement(ChoiceList, { label: '재료', value: '', onChange: vi.fn(), options: [{ value: 'a', label: '톱니', disabled, disabledReason: '가방에 없어요' }] }));
    expect(list(true)).toContain('가방에 없어요');
    expect(list(false)).not.toContain('가방에 없어요');
  });

  it('names the corner a row stands in, and shows a missing effect as its sign', () => {
    const page = html(createElement(TradeRows, { label: '약제소', view: null, talk: null, rows: [row('편지', { where: '우체동', act: { label: '건네기', blocked: '모자라요: [SLEEP 4]', onPress: vi.fn() } })] }));
    readsInOrder(page, ['우체동', '편지 이름', '모자라요']);
    expect(page).not.toContain('[SLEEP 4]');
  });

  it('starts a letter from the words already there, spaces and all', () => {
    const page = html(createElement(ScenePromptBox, { onPrompt: vi.fn(), prompt: { title: '편지', message: '무어라고 적혀 있나요?', options: [], field: { label: '편지', value: '  도와줘 ', done: '일지에 옮겨 적기' } } }));
    expect(page).toMatch(/<textarea[^>]*> {2}도와줘 <\/textarea>/);
    expect(page).toContain('일지에 옮겨 적기');
  });

  it('keeps the news in its own section when the thing bought is no longer for sale', () => {
    const page = html(createElement(MarketPlace, {
      status, title: '장터', here: [], told: [], have: [], goneFrom: 'friends', view: { ...quiet, place: '귀뚜라미', lines: ['귀뚜라미가 따라나섰어요.'] }, talk: panel({ ...quiet, lines: ['귀뚜라미가 따라나섰어요.'] }),
      sections: [{ id: 'tools', title: '도구', rows: [row('석궁')], elsewhere: [] }, { id: 'friends', title: '길동무', rows: [row('꿀벌')], elsewhere: [] }], back: [], bypass: { on: false, onChange: vi.fn() }
    }));
    readsInOrder(page, ['석궁 이름', '귀뚜라미가 따라나섰어요.']);
    expect(page.match(/귀뚜라미가 따라나섰어요/g)).toHaveLength(1);
  });
});

describe('a Barter', () => {
  const show = (stage: BarterStage, verdict: string[] = [], cards: Array<{ suit: string; value: number; owner: string }> = []) => html(createElement(BarterScene, {
    status, cardImage, title: '무엇과 바꿀까요?', want: ['쐐기풀 잎'], story: stage.at === 'place' ? [] : ['상대를 만났어요.'], cards, verdict, stage, problem: '', onLeave: vi.fn(), onOpenRulebook: vi.fn()
  }));

  it('goes on in the same window from the street to the card, the price and the way out', () => {
    const page = show({
      at: 'price', owed: 2, ways: [{ value: '0', label: '장신구 2개 · 남는 장신구 1개' }], onPay: vi.fn(),
      leave: { label: '빈손으로 떠나기', note: '아무것도 내지 않아요.', onPress: vi.fn() }
    }, ['카드 값은 3. 희귀도 5에 2 모자라요.'], [{ suit: '♣', value: 3, owner: '물물교환' }]);
    readsInOrder(page, ['상대를 만났어요.', '쐐기풀 잎', '♣3.svg', '2 모자라요', '모자란 2만큼 무엇을 더 줄까요?', '장신구 2개', '남는 장신구 1개', '빈손으로 떠나기']);
    expect(page.match(/role="dialog"/g)).toHaveLength(1);
  });

  it('says what cannot be paid, and asks for a memory only at the end', () => {
    const short = show({ at: 'price', owed: 9, ways: [], short: '모아도 9에 못 미쳐요.', onPay: vi.fn(), leave: { label: '빈손으로 떠나기', note: '', onPress: vi.fn() } });
    expect(short).toContain('모아도 9에 못 미쳐요.');
    expect(short).not.toContain('<textarea');
    readsInOrder(show({ at: 'done', onDone: vi.fn() }, ['바로 바꾸기로 했어요.']), ['바로 바꾸기로 했어요.', '누구와 무엇을 주고받았나요?', '안 써도 괜찮아요', '다음']);
  });
});

describe('a Barrow', () => {
  const show = (props: Partial<BarrowSceneProps>) => html(createElement(BarrowScene, {
    status, cardImage, name: '검은 언덕', kind: '큰짐승의 고분', page: 118, onOpenRulebook: vi.fn(), story: [], cards: [], told: [], rows: [], view: null, talk: null, onRemember: vi.fn(), ...props
  }));

  it('tells what is asked before the choice, and keeps the way out beside the way in', () => {
    const page = show({ story: ['큰짐승이 자고 있어요.'], written: '  내가 쓴 글  ', challenge: { title: '수면 향', lines: ['4시간 안에 모아요.'] }, question: '도전할까요?', rows: [row('도전'), row('물러나기')] });
    readsInOrder(page, ['검은 언덕', '큰짐승이 자고 있어요.', '  내가 쓴 글  ', '수면 향', '4시간 안에 모아요.', '도전할까요?', '도전 효과', '물러나기 효과']);
  });

  it('ends with the cards, what came of them and one way on', () => {
    const page = show({ cards: [{ suit: '♦', value: 9, owner: '훔친 보물' }], told: ['붙잡혔어요.'], next: { note: '여정이 끝났어요.', onPress: vi.fn() } });
    readsInOrder(page, ['♦9.svg', '붙잡혔어요.', '여정이 끝났어요.', '다음']);
    expect(page).not.toContain('고를 수 있는 일');
  });
});
