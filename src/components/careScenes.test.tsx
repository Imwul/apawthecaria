import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import PatientArrivalScene, { type ArrivalView, type PatientArrivalSceneProps } from './PatientArrivalScene';
import PatientClinic, { type PatientClinicProps } from './PatientClinic';
import RemedyScene, { type RemedyBenchView, type RemedyResultView, type RemedySceneProps } from './RemedyScene';
import LeavingStage, { ClinicDoor, KnitProjects, SellOddments } from './ClinicSide';

const status = { days: '남은 날 9일', timer: { text: '남은 7시간', urgent: false }, bag: { text: '가방 2/6', urgent: false } };
const cardImage = (suit: string, value: number) => `${suit}${value}.svg`;
const html = (node: ReactElement) => renderToStaticMarkup(node);
/** Preloads and names for screen readers are not where the eye reads. */
const readsInOrder = (markup: string, parts: string[]) => {
  const page = markup.replace(/<link[^>]*>| aria-label="[^"]*"/g, '');
  const at = parts.map(part => page.indexOf(part));
  parts.forEach((part, index) => expect(at[index], part).toBeGreaterThan(-1));
  expect([...at].sort((a, b) => a - b)).toEqual(at);
};
const noPaperCards = (page: string) => expect(page).not.toMatch(/<select|type="number"|뽑은 카드 입력|랜덤 뽑기|실물/);
const onward = (page: string, label: string) => page.match(new RegExp(`<button[^>]*>${label}</button>`))![0];

describe('a Patient at the door', () => {
  const met: ArrivalView = {
    question: 'personality', story: [],
    personality: { card: { suit: '♥', value: 3 }, options: [{ value: '0', label: '조용한' }, { value: '1', label: '씩씩한' }], chosen: '' }
  };
  const species = { card: { suit: '♣', value: 7 }, group: '굴 파는 동물', options: ['두더지', '오소리'], chosen: '' };
  const show = (view: ArrivalView, words = { name: '', note: '' }, more: Partial<PatientArrivalSceneProps> = {}) => html(createElement(PatientArrivalScene, {
    view, status, cardImage, words, onAnswer: vi.fn(), onWords: vi.fn(), onLeave: vi.fn(), onDone: vi.fn(), ...more
  }));

  it('shows one card and one question, and says what is still to be chosen', () => {
    const page = show(met);
    readsInOrder(page, ['남은 날 9일', '누군가 문을 두드려요', '♥3.svg', '첫인상이 어떤가요?', '조용한', '첫인상인지 골라 주세요']);
    expect(page).not.toContain('어떤 동물인가요?');
    expect(page).not.toContain('이름을 지어 줄까요?');
    expect(onward(page, '다음')).toContain('disabled');
    noPaperCards(page);
  });

  it('keeps each answer above the next question', () => {
    const page = show({ ...met, question: 'species', personality: { ...met.personality, chosen: '1' }, species });
    readsInOrder(page, ['씩씩한 첫인상이에요', '♣7.svg', '굴 파는 동물이에요. 어떤 동물인가요?', '두더지', '다른 동물이라면']);
    expect(page).not.toContain('조용한');
  });

  it('tells who came, what it is and how long there is, and only then offers a name nobody has to give', () => {
    const page = show({
      ...met, question: null, personality: { ...met.personality, chosen: '0' }, species: { ...species, chosen: '두더지' },
      diagnosis: {
        cards: [{ suit: '♦', value: 9, owner: '얼마나 무거운지' }, { suit: '♠', value: 2, owner: '어떤 질환인지' }], lines: ['♦ 9가 나와 가벼운 질환이에요.'],
        ailments: [{ id: 'a', name: '콧물', severity: '가벼운 질환', hours: 8, recipe: '[PAIN 1]', text: '콧물이 멈추지 않아요.' }]
      }
    }, { name: '보리', note: '' });
    readsInOrder(page, ['두더지', '♦9.svg', '♦ 9가 나와', '콧물', '8시간 안에', '필요 약효', '이름을 지어 줄까요?', 'value="보리"', '처음 만난 장면', '다음']);
    expect(onward(page, '다음')).not.toContain('disabled');
    noPaperCards(page);
  });
});

describe('a Patient sent on at the door', () => {
  it('is told about, not named', () => {
    const page = html(createElement(PatientArrivalScene, {
      view: { question: null, turnedAway: true, story: ['길드 명성이 2 올랐어요 (0 → 2).'], personality: { card: { suit: '♥', value: 3 }, options: [{ value: '0', label: '조용한' }], chosen: '0' } },
      status, cardImage, words: { name: '', note: '' }, onAnswer: vi.fn(), onWords: vi.fn(), onLeave: vi.fn(), onDone: vi.fn()
    }));
    expect(page).toContain('길드 명성이 2 올랐어요');
    expect(page).not.toContain('이름을 지어 줄까요?');
    expect(onward(page, '다음')).not.toContain('disabled');
  });
});

describe('a Remedy', () => {
  const bench: RemedyBenchView = {
    needed: [{ value: 'nettle', label: 'Nettles [쐐기풀] · [PAIN 1] 2회분' }], others: [{ value: 'plum', label: 'Plum [자두] · [FAIR 1] 1회분' }],
    picked: [], extras: [], extrasOn: [], recipes: [], vouched: [], told: [], footNote: '', waiting: '[PAIN 1]이 더 필요해요.'
  };
  const show = (more: Partial<RemedySceneProps>) => html(createElement(RemedyScene, {
    title: '보리의 콧물', ailment: '콧물', status, cardImage, bench: null, result: null, note: '', onNote: vi.fn(), onPart: vi.fn(), onExtra: vi.fn(),
    onRecipe: vi.fn(), onInspiration: vi.fn(), onVouch: vi.fn(), onTreat: vi.fn(), onThanks: vi.fn(), onDone: vi.fn(), onLeave: vi.fn(), ...more
  }));
  const given: RemedyResultView = {
    used: 'Nettles [쐐기풀]로 약을 지었어요.', cards: [], told: [], story: ['콧물이 나았어요.'],
    thanks: { chosen: '', options: [{ value: 'trade', label: '장신구 2개 받기 — 길드 명성은 1 올라요.' }, { value: 'gift', label: '선물로 주기 — 길드 명성이 3 올라요.' }] }
  };

  it('puts what helps first, and keeps 치료하기 shut with the reason beside it', () => {
    const page = show({ bench });
    readsInOrder(page, ['남은 7시간', '보리의 콧물', '무엇으로 만들까요?', 'Nettles', '처방과 상관없는 재료', 'Plum', '더 필요해요', '치료하기']);
    expect(onward(page, '치료하기')).toContain('disabled');
    noPaperCards(page);
  });

  it('opens 치료하기 once nothing is missing, with what it would pay', () => {
    const page = show({ bench: { ...bench, picked: ['nettle'], waiting: '', footNote: '장신구 2개를 받아요.', told: ['막자사발로 재료를 준비해요.'] } });
    readsInOrder(page, ['막자사발로 재료를 준비해요.', '장신구 2개를 받아요.', '치료하기']);
    expect(onward(page, '치료하기')).not.toContain('disabled');
  });

  it('says plainly when the Bag has nothing that helps', () => {
    expect(show({ bench: { ...bench, needed: [] } })).toContain('콧물에 듣는 재료가 아직 없어요.');
  });

  it('asks for the thanks, and tells the outcome only once that is settled', () => {
    const page = show({ result: given });
    readsInOrder(page, ['약을 지었어요', '어떻게 할까요?', '장신구 2개 받기', '선물로 주기']);
    expect(page).not.toContain('콧물이 나았어요.');
    expect(onward(page, '다음')).toContain('disabled');
    const settled = show({ result: { ...given, thanks: { ...given.thanks!, chosen: 'gift' } }, note: '비가 왔다' });
    readsInOrder(settled, ['약을 지었어요', '선물로 주기', '콧물이 나았어요.', '남기고 싶은 기억', '비가 왔다', '다음']);
    expect(settled).not.toContain('장신구 2개 받기');
    expect(onward(settled, '다음')).not.toContain('disabled');
  });

  it('shows the card the app turned and offers no way back past it', () => {
    const page = show({ result: { ...given, cards: [{ suit: '♠', value: 4, owner: '빗' }], told: ['빗질하다 부러졌어요.'] } });
    readsInOrder(page, ['♠4.svg', '빗질하다 부러졌어요.']);
    expect(page).not.toContain('되돌리기');
    expect(show({ result: { ...given, onUndo: vi.fn() } })).toContain('되돌리기');
  });
});

describe('the clinic page', () => {
  const props: PatientClinicProps = {
    status, needs: createElement('p', null, '필요 약효'), picture: createElement('img', { src: 'mascots.webp', alt: '' }), told: ['시간이 1 흘렀어요.'],
    patient: {
      name: '보리', species: '두더지', impression: '조용한', note: '비를 맞고 왔다', severity: '가벼운 질환', ailment: '콧물', hours: { current: 4, maximum: 7 },
      story: [{ label: '', text: '콧물이 멈추지 않아요.' }], ailments: [], ailmentId: 'a', identity: { name: '보리', speciesOptions: [], species: '두더지' }
    },
    places: [{ title: '재료를 찾으러 갈까요?', places: [{ id: 'self:Forest:current', label: '이곳, 숲 · 1시간' }] }], onGo: vi.fn(),
    barter: { act: { label: '물물교환하러 가기', onPress: vi.fn() }, lines: [] },
    standIn: { effects: [{ tag: 'PAIN', value: 1 }], methods: [], direct: false, onAnswer: vi.fn() },
    extras: null, sendAway: { label: '환자를 떠나보내기', onPress: vi.fn() }, onAilment: vi.fn(), onIdentity: vi.fn()
  };
  const show = (more: Partial<PatientClinicProps> = {}) => html(createElement(PatientClinic, { ...props, ...more }));

  it('reads who is here, what happened, what can be done, and leaves sending away for last', () => {
    readsInOrder(show(), ['남은 7시간', '필요 약효', '보리', '콧물', '7시간 가운데 4시간', '시간이 1 흘렀어요.', '재료를 찾으러 갈까요?', '물물교환하러 가기', '마땅한 재료가 없어요', '환자를 떠나보내기']);
  });

  it('puts the ready Remedy first and folds gathering away beneath it', () => {
    const page = show({ first: { title: '치료제를 만들 수 있어요', note: '', act: { label: '치료제 만들기', onPress: vi.fn() } } });
    readsInOrder(page, ['치료제를 만들 수 있어요', '재료를 더 모으기', '재료를 찾으러 갈까요?']);
    expect(page.match(/btn-cozy-primary/g)).toHaveLength(1);
  });

  it('says beside a closed button why it is closed', () => {
    const page = show({ barter: { act: { label: '물물교환하러 가기', blocked: '가까운 마을이 없어요.', onPress: vi.fn() }, lines: [] } });
    expect(page).toMatch(/disabled=""[^>]*>물물교환하러 가기<\/button><span>가까운 마을이 없어요\./);
  });

  it('asks which Ailment comes first only when there are several', () => {
    expect(show()).not.toContain('무엇부터 돌볼까요?');
    const ailments = [{ value: 'a', label: '콧물 · 4시간' }, { value: 'b', label: '기침 · 6시간' }];
    expect(show({ patient: { ...props.patient, ailments } })).toContain('앓는 곳이 2군데예요');
  });
});

describe('the door and the road', () => {
  const sell = { items: [{ value: 'x', label: '깃털 · 무게 1' }], rewardFor: (ids: string[]) => ({ weight: String(ids.length), trinkets: ids.length }), onSell: vi.fn() };

  it('says why nobody can come in', () => {
    const door = (blocked: string, resuming = false) => html(createElement(ClinicDoor, {
      status, picture: null, told: [], lost: null, onLostSeen: vi.fn(), resuming, blocked, onMeet: vi.fn(), cured: [], missed: []
    }));
    expect(door('')).not.toContain('disabled');
    expect(door('', true)).toContain('이어서 맞이하기');
    expect(door('큰짐승 고분에서는 환자를 맞이할 수 없어요.')).toMatch(/disabled=""[^>]*>환자 만나기<\/button><span>큰짐승 고분/);
  });

  it('ends with the road, after everything the hours left are good for (p.37)', () => {
    const page = html(createElement(LeavingStage, {
      hours: 3, status, receipt: ['콧물이 나았어요.'], told: [], places: [{ title: '카드를 뽑아 찾기', places: [{ id: 'card:Forest:current', label: '이곳, 숲 · 1시간' }] }],
      onGo: vi.fn(), sell, knit: { projects: [], onKnit: vi.fn() }, onLeave: vi.fn(), onOpenArchive: vi.fn()
    }));
    readsInOrder(page, ['콧물이 나았어요.', '남은 3시간으로', '카드를 뽑아 찾기', '쓰지 않을 물건 팔기', '길 떠나기']);
    expect(page).not.toContain('뜨개질하기');
  });

  it('shows selling and knitting only to whoever can', () => {
    expect(html(createElement(SellOddments, { ...sell, items: [] }))).toBe('');
    expect(html(createElement(SellOddments, sell))).toContain('팔 물건을 골라 주세요.');
    expect(html(createElement(KnitProjects, { projects: [], onKnit: vi.fn() }))).toBe('');
  });
});
