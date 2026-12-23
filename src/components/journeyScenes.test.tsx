import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { appFunction } from '../appFunctionTestkit';
import CharacterCreation, { type CharacterCreationProps, type CreationPerson } from './CharacterCreation';
import JourneyEnding, { JourneyOver, type JourneyEndingProps } from './JourneyEnding';
import JourneyStart, { type JourneyStartProps } from './JourneyStart';
import TangibleEffectsPanel from './TangibleEffectsPanel';

const html = (node: ReactElement) => renderToStaticMarkup(node);
const readsInOrder = (markup: string, parts: string[]) => {
  const page = markup.replace(/<link[^>]*>| aria-label="[^"]*"/g, '');
  const at = parts.map(part => page.indexOf(part));
  parts.forEach((part, index) => expect(at[index], part).toBeGreaterThan(-1));
  expect([...at].sort((a, b) => a - b)).toEqual(at);
};
const noPaperCards = (page: string) => expect(page).not.toMatch(/<select|type="number"|뽑은 카드 입력|랜덤 뽑기|실물/);
const button = (markup: string, label: string) => markup.match(new RegExp(`<button[^>]*>${label}</button>`))?.[0] || '';
const noop = vi.fn();

describe('the first page of a game', () => {
  const card = (id: string, topic: string, chosen: boolean) => ({ id, topic, page: 'p.10', card: chosen ? { suit: '♥', value: 7 } : null, chosen, faceSrc: chosen ? '♥7.svg' : undefined, title: '노련한', detail: '두더지, 오소리', options: [{ value: 'a', label: '노련한' }], value: '' });
  const person = (id: string, title: string, chosen: boolean): CreationPerson => ({
    id, title, cards: [card(`${id}-1`, '동물', chosen), card(`${id}-2`, '이동', chosen), card(`${id}-3`, '계기', chosen)],
    animal: { field: 'animal', value: '두더지', examples: ['두더지', '오소리'] }, name: { field: 'name', value: chosen ? title : '', placeholder: '이름' }
  });
  const page = (chosen: boolean, more: Partial<CharacterCreationProps> = {}) => html(createElement(CharacterCreation, {
    people: [person('self', '약제사', chosen), person('familiar', '길동무', chosen)], onTurn: noop, onPick: noop, onWrite: noop, onTurnAll: noop, faceDown: chosen ? 0 : 6,
    satchel: '벨트 칼이 들어 있어요.', memento: { id: 'm', label: '기념품', field: 'mementoNote', value: '' }, notes: [], waiting: chosen ? [] : ['약제사 이름'], onDone: noop, ...more
  }));

  it('reads: the cards of the apothecary, of the Familiar, the satchel, then the road', () => {
    const markup = page(false);
    readsInOrder(markup, ['여섯 장의 카드', '여섯 장 모두 뒤집기', 'spread-row-self', 'spread-row-familiar', '가방에 챙긴 것', '아직 정하지 않은 것: 약제사 이름', '이 모습으로 떠나기']);
    expect(button(markup, '이 모습으로 떠나기')).toContain('disabled');
    noPaperCards(markup);
  });

  it('shows each turned card as a picture and opens the way once nothing is missing', () => {
    const markup = page(true);
    expect(markup.match(/<img src="♥7\.svg/g)).toHaveLength(6);
    expect(markup).not.toContain('모두 뒤집기');
    expect(button(markup, '이 모습으로 떠나기')).not.toContain('disabled');
  });
});

describe('starting a Journey', () => {
  const base: JourneyStartProps = {
    status: { days: '봄, Odoak' }, here: ['지금은 봄이고, Odoak에 있어요.'], told: [],
    destination: { byHand: false, card: null, title: '', detail: '', options: [], onTurn: noop, onByHand: noop, onPick: noop, onUnpick: noop, onMeasured: noop, onOpenMap: noop },
    reason: { value: '', ideas: ['급한 환자를 도우러'], onChange: noop, onSettled: noop },
    goal: { byHand: false, card: null, title: '', purpose: '', text: '', options: [], value: '', own: { title: '', requirement: '' }, onTurn: noop, onByHand: noop, onPick: noop, onOwn: noop },
    helpers: [], deadline: { lines: ['12일 안에 닿아야 해요.'], reflection: '', onReflection: noop },
    before: [], map: createElement('i', null, '지도'), onLeave: noop
  };
  const page = (more: Partial<JourneyStartProps> = {}) => html(createElement(JourneyStart, { ...base, ...more }));
  const drawn = { ...base.destination, card: { suit: '♥', value: 7 }, faceSrc: '♥7.svg', title: '먼 곳', detail: '북쪽으로 가요.', options: [{ value: 'crowlett', label: 'Crowlett · 산맥의 정착지, 15경로' }] };

  it('asks in the order of the rulebook (p.18–21) and says what is still missing', () => {
    const markup = page();
    readsInOrder(markup, ['봄, Odoak', '새 여정을 떠나요', '지도', '어디로 떠날까요?', '왜 떠나나요?', '무엇을 이루고 싶나요?', '언제까지 닿아야 하나요?', '아직 정하지 않은 것: 목적지, 떠나는 까닭, 여정 목표', '떠나기']);
    expect(button(markup, '떠나기')).toContain('disabled');
    noPaperCards(markup);
  });

  it('turns one card into a picture, its meaning and the places it allows', () => {
    const markup = page({ destination: drawn });
    readsInOrder(markup, ['♥7.svg', '먼 곳', '북쪽으로 가요.', 'Crowlett', '15경로']);
    expect(markup).toMatch(/<button[^>]*data-choice="crowlett"/);
    expect(page({ destination: { ...drawn, options: [] } })).toContain('한 장 더 뒤집기');
  });

  it('asks for the distance only where no road tells it, and does not leave before the answer', () => {
    const picked = { id: 'crowlett', name: 'Crowlett', detail: '산맥의 정착지' };
    const ready = { reason: { ...base.reason, value: ' 봄이라서 ' }, goal: { ...base.goal, card: { suit: '♠', value: 1 }, title: '정의' } };
    const unmeasured = page({ ...ready, destination: { ...drawn, picked, unmeasured: '여기까지 13~24경로가 맞나요?' } });
    readsInOrder(unmeasured, ['Crowlett로 가요', '13~24경로가 맞나요?', '네, 맞아요', '목적지까지의 거리']);
    expect(button(unmeasured, 'Crowlett로 떠나기')).toContain('disabled');
    const markup = page({ ...ready, destination: { ...drawn, picked } });
    expect(markup).not.toContain('네, 맞아요');
    expect(button(markup, 'Crowlett로 떠나기')).not.toContain('disabled');
    // The player's own words stay as they were typed and are not offered a replacement.
    expect(markup).toContain('> 봄이라서 </textarea>');
    expect(markup).not.toContain('급한 환자를 도우러');
  });

  it('keeps last time\'s answer of a helper and asks only for what is not answered', () => {
    const helper = { id: 'pot', title: '화분에 무엇을 심을까요?', missing: '화분에 심을 식물', options: [{ value: 'mint', label: '박하' }], value: '', onChange: noop };
    expect(page({ helpers: [helper] })).toMatch(/data-choice="mint"/);
    expect(page({ helpers: [helper] })).toContain('여정 목표, 화분에 심을 식물');
    const answered = page({ helpers: [{ ...helper, value: 'mint' }] });
    expect(answered).toContain('바꾸기');
    expect(answered).not.toContain('화분에 심을 식물');
  });
});

describe('ending a Journey', () => {
  const effects = createElement('i', null, '오래 남을 변화');
  const base: JourneyEndingProps = {
    status: { days: '남은 날 2일' }, title: 'Crowlett에 닿았어요', arrival: ['10일 만에 닿았어요.'], told: [],
    goal: { name: '영감 수집', text: '모든 지역에서 채집해요.', reason: '봄이라서', standing: '6곳 가운데 2곳 · 4곳 모자라요', evidence: [] },
    behind: { lines: ['길드 명성이 5에서 8로 올랐어요.'], memories: [] },
    options: [{ value: 'success', label: '목표를 이루었어요' }, { value: 'failure', label: '이루지 못했어요' }],
    onOutcome: noop, questions: [], effects, memory: '', onMemory: noop, onDone: noop
  };
  const outcome = { value: 'failure', sentence: '‘영감 수집’을 이루지 못했어요.', question: '일부러 그런 건가요?' };
  const page = (more: Partial<JourneyEndingProps> = {}) => html(createElement(JourneyEnding, { ...base, ...more }));

  it('reads as a story: arriving, the Goal, the road behind, then the player\'s verdict', () => {
    const markup = page();
    readsInOrder(markup, ['남은 날 2일', 'Crowlett에 닿았어요', '10일 만에', '영감 수집', '4곳 모자라요', '봄이라서', '길드 명성이 5에서 8로', '어떻게 끝났나요?', '목표를 이루었어요', '아직 정하지 않은 것', '여정을 마치기']);
    expect(markup).not.toContain('오래 남을 변화');
    expect(button(markup, '여정을 마치기')).toContain('disabled');
    noPaperCards(markup);
  });

  it('asks the rest only after the verdict, and keeps what an older save had written', () => {
    const question = { id: 'blanket', title: '뜨개 담요를 쓸까요?', text: '여정이 이어져요.', options: [{ value: 'keep', label: '아끼기' }], value: '', onAnswer: noop };
    const asking = page({ outcome, questions: [question], memory: '  내가 쓴 글  ' });
    readsInOrder(asking, ['이루지 못했어요.', '다시 고르기', '뜨개 담요를 쓸까요?', '오래 남을 변화', '이 여정을 기억해 둘까요?', '일부러 그런 건가요?', '  내가 쓴 글  ']);
    expect(button(asking, '여정을 마치기')).toContain('disabled');
    expect(button(page({ outcome, questions: [{ ...question, value: 'keep' }] }), '여정을 마치기')).not.toContain('disabled');
  });

  it('closes with what changed and one way on', () => {
    const markup = html(createElement(JourneyOver, { status: { days: '봄' }, title: '여정을 마쳤어요', lines: ['길드 명성이 5 올랐어요.'], memory: '좋은 길이었다.', onRest: noop }));
    readsInOrder(markup, ['여정을 마쳤어요', '5 올랐어요', '좋은 길이었다.', '쉬러 가기']);
    expect(markup.match(/<button/g)).toHaveLength(1);
  });

  it('offers every lasting change as a button and lets the last one be taken back (p.39)', () => {
    const markup = html(createElement(TangibleEffectsPanel, { reputation: 5, trinketCount: 2, familiarLabel: '이끼', companions: [], locations: [], told: ['속도가 4에서 5로 늘었어요.'], onUndo: noop, onApply: noop, onRetire: noop }));
    readsInOrder(markup, ['속도가 4에서 5로', '되돌리기', '길동무', '길드', '지도', '숲의 동물들', '그 밖의 일']);
    noPaperCards(markup);
  });
});

describe('what the app does at the end', () => {
  const resolved = { status: 'resolved', value: {}, messages: [] };
  const choose = (bindings: Record<string, unknown>) => {
    const told = vi.fn(); const updateState = vi.fn(); const resolve = vi.fn(() => resolved);
    appFunction<(outcome: string) => void>('chooseJourneyOutcome', {
      state: { journey: { journeyId: 'j', status: 'active' } }, endingQuest: null, resolveCurrentMapLocationKey: () => 'here', setEndingMessage: told,
      resolveJourneyEnding: resolve, toJourneyRuntime: (s: object) => s, createClientTransaction: () => ({ id: 't', at: 7 }), localizeGameplayMessage: (text: string) => text,
      updateState, applyJourneyRuntime: vi.fn(), ...bindings
    })('partial');
    return { told, updateState, resolve };
  };

  it('only notes the verdict; nothing ends until the page is finished', () => {
    const { resolve, updateState } = choose({});
    expect(resolve).toHaveBeenCalledWith(expect.objectContaining({ transactionId: 'j:ending-selection', outcome: 'partial' }));
    expect(resolve).not.toHaveBeenCalledWith(expect.objectContaining({ playerDeclaredGoalComplete: expect.anything() }));
    expect(updateState).toHaveBeenCalledOnce();
  });

  it('says in place why a Knights\' Quest cannot end here', () => {
    const { told, updateState } = choose({ endingQuest: { destinationLocationId: 'barrow' } });
    expect(told).toHaveBeenCalledWith(expect.stringContaining('고분에 닿아'));
    expect(updateState).not.toHaveBeenCalled();
  });

  const rows = (inventory: object[], selectedOutcome: string, endingAnswers: Record<string, string> = {}, quests: object[] = [], endingBlanket: object | null = null) => appFunction<() => Array<{ id: string; options: Array<{ value: string }> }>>('endingQuestionRows', {
    state: { pendingEnding: { selectedOutcome } }, toEncounterP1TransactionState: () => ({ knightsQuests: quests, inventory }), endingAnswers, setEndingAnswers: vi.fn(), endingBlanket, keepGoingByBlanket: vi.fn(), canonicalToolOptions: [{ value: 'saw', label: '톱' }]
  })();
  const sketch = { id: 's', encounterP1: { kind: 'sketch' } };

  it('asks only what this Journey still leaves open', () => {
    expect(rows([], 'success')).toEqual([]);
    expect(rows([], 'success', {}, [], { id: 'b' })).toEqual([]);
    expect(rows([], 'failure', {}, [], { id: 'b' }).map(row => row.id)).toEqual(['blanket']);
    expect(rows([], 'success', {}, [{ status: 'behemoth-slain' }]).map(row => row.id)).toEqual(['knights']);
    expect(rows([sketch, { id: 'c', encounterP1: { kind: 'titan-codex' } }], 'success').map(row => row.id)).toEqual(['codex:c', 'sketch:s']);
    expect(rows([sketch], 'success', { 'sketch:s': 'tool' }).map(row => row.id)).toEqual(['sketch:s', 'sketch-tool:s']);
  });

  it('never makes giving something away the only answer', () => {
    for (const row of rows([sketch, { id: 'c', encounterP1: { kind: 'titan-codex' } }], 'success')) expect(row.options.map(option => option.value)).toContain('keep');
  });
});
