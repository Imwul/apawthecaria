import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PRINTED_EFFECT_REGISTRY, createManualEffectDraft, type ManualEffectDraft } from '../rules';
import { encounterChoiceAvailability } from '../rules/encounterEngine';
import { ENCOUNTERS } from '../rules/data/encounters';
import { followUpCardPlan } from '../followUpCards';
import { localizeManualEffectText } from '../localization/manualEffectKo';
import { settledStory, sceneQuestions, settleDecisions, type DecisionContext } from '../encounterDecisions';
import { BEETLE_CHOICE_ID, sceneAsk, sceneText, type SceneFacts } from '../encounterSceneAsk';
import { setManualEffectEncounterChoice, setManualEffectInput } from '../manualEffectDraftState';
import type { SecondaryDrawCard } from '../secondaryCardHistory';
import EncounterScene, { SceneStatusLine, type EncounterSceneProps } from './EncounterScene';
import { SceneQuestions } from './SceneQuestions';

const facts = (change: Partial<SceneFacts> & { wagon?: boolean } = {}): SceneFacts => {
  const row = { reputation: 5, trinkets: 5, toolIds: [], beetleReady: false, ...change };
  return {
    ...row,
    availability: choice => encounterChoiceAvailability(choice, {
      reputation: row.reputation, trinkets: row.trinkets, conditions: [], availableToolIds: [...row.toolIds],
      travellingWithWagon: Boolean(change.wagon), inventory: [], hasWatercraft: false
    })
  };
};
const encounterOf = (id: string) => ENCOUNTERS.find(row => row.id === id)!;
const render = (id: string, change: Partial<SceneFacts> & { wagon?: boolean } = {}, props: Partial<EncounterSceneProps> = {}, protection?: 'negative' | 'all') => {
  const encounter = encounterOf(id);
  return renderToStaticMarkup(<EncounterScene
    kind="여정 조우"
    {...sceneText(encounter)}
    {...sceneAsk(facts(change), encounter, protection)}
    card={{ suit: '♥', value: 7 }}
    cardImage={(suit, value) => `/${suit}${value}.webp`}
    status={{ days: '남은 날 4일', goal: '여정 목표 2/6', timer: { text: '모리 타이머 2', urgent: true } }}
    bagWeight={2}
    initial={{ cards: [], note: '' }}
    planFor={(choiceId, cards) => followUpCardPlan({ encounter, choiceId, cards, toolIds: [] })}
    drawCard={() => ({ suit: '♥', value: 1 })}
    onCards={() => {}}
    prepare={async () => null}
    prompt={null}
    onPrompt={() => {}}
    onNote={() => {}}
    onLeave={() => {}}
    {...props}
  />);
};
const buttons = (html: string) => [...html.matchAll(/<button[^>]*class="[^"]*choice-list__option[^"]*"[^>]*>[\s\S]*?<\/button>/g)].map(match => match[0]);
const plain = (html: string) => html.replace(/<[^>]+>/g, ' ');

describe('one Encounter is one window read from top to bottom', () => {
  it('puts the facts first, then the scene, the choices, and the only button last', () => {
    const html = render('travel-loch-j-spring');
    const order = ['남은 날 4일', '<h2>', 'encounter-scene__text', '어떻게 할까요?', 'choice-list__option', '>다음</button>'].map(text => html.indexOf(text));
    expect(order.every(index => index >= 0)).toBe(true);
    expect([...order].sort((left, right) => left - right)).toEqual(order);
    expect(html.match(/role="dialog"/g)).toHaveLength(1);
    expect(html.match(/btn-cozy-primary/g)).toHaveLength(1);
  });

  it('keeps the button asleep and says what is missing until something is chosen', () => {
    const html = render('travel-loch-j-spring');
    expect(html).toMatch(/<button[^>]*encounter-dialog__primary"[^>]*disabled=""/);
    expect(html).toContain('위에서 하나를 골라 주세요.');
  });

  it('never asks for paper cards, confirmations or a second round', () => {
    for (const encounter of ENCOUNTERS.filter(row => row.encounterType !== 'foraging')) {
      const text = plain(render(encounter.id));
      expect(text).not.toMatch(/실물|직접 고를|판정하고|선택 확정|선택한 결과 적용|원문과 다르게|카드 추가|한 장 더|나중에 마무리/);
    }
  });

  it('draws every remedy effect as a tag, also in a condition and in the reason a choice is closed', () => {
    const bare = ENCOUNTERS.flatMap(encounter => plain(render(encounter.id)).match(/[^.]{0,20}\[[A-Z][^\]]*\]/g)?.map(text => `${encounter.id}: ${text}`) || []);
    expect(bare).toEqual([]);
  });

  it('dims what cannot be chosen and says why on the button itself', () => {
    const encounter = ENCOUNTERS.find(row => row.encounterType !== 'foraging' && row.choices.length > 1
      && row.choices.some(choice => choice.requirements?.minTrinkets) && row.choices.some(choice => !choice.requirements))!;
    const blocked = buttons(render(encounter.id, { trinkets: 0 })).filter(button => button.includes('disabled=""'));
    expect(blocked.length).toBeGreaterThan(0);
    expect(plain(blocked[0])).toContain('현재 0개');
  });

  it('shows no choice list when there is nothing to choose', () => {
    const encounter = ENCOUNTERS.find(row => row.encounterType === 'travel' && row.choices.length === 1
      && !row.choices[0].requirements && !followUpCardPlan({ encounter: row, choiceId: row.choices[0].id, cards: [], toolIds: [] }))!;
    const html = render(encounter.id);
    expect(html).not.toContain('어떻게 할까요?');
    expect(html).toContain('남기고 싶은 기억');
  });

  it('settles what reputation or a wagon already decided, and says so instead of asking', () => {
    const settled = ENCOUNTERS.filter(row => row.encounterType !== 'foraging').flatMap(encounter => {
      const ask = sceneAsk(facts({ reputation: 16 }), encounter);
      return ask.auto?.reason ? [{ encounter, ask }] : [];
    });
    expect(settled.length).toBeGreaterThan(0);
    for (const { encounter, ask } of settled) {
      expect(ask.choices).toEqual([]);
      const html = render(encounter.id, { reputation: 16 });
      expect(html).not.toContain('어떻게 할까요?');
      expect(plain(html)).toContain(ask.auto!.reason);
    }
  });

  it('lets a companion that blocks everything end the scene without a choice (p.66)', () => {
    const html = render('travel-loch-j-spring', {}, {}, 'all');
    expect(html).not.toContain('어떻게 할까요?');
    expect(plain(html)).toContain('아무 일 없이 지나가요');
    // Partial protection still leaves the choice to the player.
    expect(buttons(render('travel-loch-j-spring', {}, {}, 'negative')).length).toBeGreaterThan(1);
  });

  it('offers the once-per-Journey Beetle as one more choice (p.70)', () => {
    const ask = sceneAsk(facts({ beetleReady: true }), encounterOf('travel-loch-j-spring'));
    expect(ask.choices.at(-1)).toMatchObject({ id: BEETLE_CHOICE_ID });
    expect(sceneAsk(facts(), encounterOf('travel-loch-j-spring')).choices.some(choice => choice.id === BEETLE_CHOICE_ID)).toBe(false);
  });
});

describe('cards on the table', () => {
  const hand: SecondaryDrawCard[] = [{ suit: '♠', value: 9 }, { suit: '♣', value: 4 }, { suit: '♦', value: 5 }];

  it('reopens an interrupted scene with its cards, whose they are, and who won', () => {
    const html = render('travel-loch-j-spring', {}, { initial: { choiceId: 'race', cards: hand, note: '물보라' } });
    expect(html).toContain('encounter-scene__cards');
    expect(html.match(/<li[^>]*><img/g)).toHaveLength(3);
    expect(html).toContain('<span>나</span>');
    expect(html).toContain('물보라');
    expect(html).toContain('encounter-scene__verdict');
    // A drawn card cannot be taken back, and its choice is not asked again.
    expect(html).not.toContain('되돌리기');
    expect(html).not.toContain('어떻게 할까요?');
  });
});

const CARDS = (['♥', '♦', '♣', '♠'] as const).flatMap(suit => [2, 7, 12].map(value => [
  { suit, value }, { suit, value: 5 }, { suit, value: 9 }, { suit: '♥', value: 3 }
]));
const FACTS = { trinkets: 9, reputation: 12, carry: 5, bagWeight: 2, toolIds: ['basic-tools'], hasPatient: true };
const context: DecisionContext = { bag: [], trinkets: 9, timers: [], places: [{ id: 'here', name: '여기' }], landings: {}, here: { id: 'here', name: '여기' } };

/** Two ordinary lower-case English words in a row only happen in an untranslated sentence. */
const untranslated = (html: string): string[] => html
  .replace(/(?:placeholder|aria-label|alt)="([^"]*)"/g, '>$1<').replace(/<[^>]+>/g, '\n').split('\n').map(line => line.trim())
  .filter(line => /\b[A-Za-z][a-z']+ (?:[a-z][a-z']+ )+[a-z']+/.test(line));
const questionsHtml = (draft: ManualEffectDraft) => renderToStaticMarkup(<SceneQuestions questions={sceneQuestions(settleDecisions(draft, context), context)} onAnswer={() => {}} />);
const withEveryOption = (draft: ManualEffectDraft): ManualEffectDraft[] => [draft, ...draft.inputFields
  .filter(field => field.type === 'choice' && (field.options || []).length <= 8)
  .flatMap(field => (field.options || []).map(option => setManualEffectInput(field.id, option)(draft)))];

describe('scenes speak Korean', () => {
  it('in every encounter, choice and card result', () => {
    const leaks = new Map<string, string>();
    const look = (html: string, where: string) => untranslated(html).forEach(line => { if (!leaks.has(line)) leaks.set(line, where); });
    ENCOUNTERS.forEach(encounter => {
      if (encounter.encounterType !== 'foraging') look(render(encounter.id, { reputation: 0, trinkets: 0 }), encounter.id);
      const row = PRINTED_EFFECT_REGISTRY.find(effect => effect.ownerId === encounter.id);
      if (!row || !(row.manualResolutionByTrigger.encounter || row.manualResolution)) return;
      (encounter.choices.length ? encounter.choices.map(choice => choice.id) : [null]).forEach(choiceId => CARDS.forEach(cards => {
        const base = createManualEffectDraft(row, 'encounter', { encounterTransactionId: `t:${encounter.id}`, continuation: 'none', locationId: 'here', facts: FACTS, encounterCards: cards }, 1);
        withEveryOption(choiceId ? setManualEffectEncounterChoice(choiceId)(base) : base).forEach(draft => look(questionsHtml(draft), `${encounter.id}/${choiceId}`));
      }));
    });
    expect([...leaks].map(([line, where]) => `${where}: ${line}`)).toEqual([]);
  }, 60_000);

  it('in every ailment, companion and service result', () => {
    const leaks = new Map<string, string>();
    PRINTED_EFFECT_REGISTRY.filter(effect => effect.ownerType !== 'encounter').forEach(row => {
      row.supportedTriggers.filter(trigger => row.manualResolutionByTrigger[trigger] || row.manualResolution).forEach(trigger => {
        const base = createManualEffectDraft(row, trigger, { continuation: 'none' }, 1);
        withEveryOption(base).forEach(draft => [
          ...untranslated(localizeManualEffectText(draft.summary, draft.printedText)), ...untranslated(questionsHtml(draft))
        ].forEach(line => { if (!leaks.has(line)) leaks.set(line, `${row.ownerId}/${trigger}`); }));
      });
    });
    expect([...leaks].map(([line, where]) => `${where}: ${line}`)).toEqual([]);
  });
});

it('asks for nothing when the bag cannot meet the printed loss, and tells what went instead (p.81)', () => {
  const row = PRINTED_EFFECT_REGISTRY.find(effect => effect.ownerId === 'travel-forest-j-winter')!;
  const draft = setManualEffectEncounterChoice('hurry-forwards')(createManualEffectDraft(row, 'encounter', { continuation: 'none', locationId: 'here', facts: FACTS, encounterCards: [{ suit: '♠', value: 7 }] }, 1));
  const pebble = { id: 'pebble', name: '조약돌', type: 'misc' as const, weight: 1, quantity: 1 };
  const light = { ...context, bag: [{ id: 'pebble', name: '조약돌', item: pebble as never }] };
  expect(sceneQuestions(draft, light)).toEqual([]);
  expect(settledStory(draft, light)).toEqual(['가방을 모두 합쳐도 무게 3이 안 돼서, 든 것을 전부 버리고 달아났어요.']);
});

it('marks an urgent Patient timer in the fixed line', () => {
  expect(renderToStaticMarkup(<SceneStatusLine status={{ days: '남은 날 1일', timer: { text: '모리 타이머 1', urgent: true } }} />)).toContain('class="is-urgent">모리 타이머 1');
});

describe('an Encounter met while foraging', () => {
  it('tells what the forage brought before the scene, and lets it be taken back until something is chosen', () => {
    const html = render('foraging-forest-3', {}, { lead: { lines: ['쐐기풀 잎을 가방에 넣었어요.'], onUndo: () => {} } });
    expect(html.indexOf('쐐기풀 잎을')).toBeGreaterThan(-1);
    expect(html.indexOf('쐐기풀 잎을')).toBeLessThan(html.indexOf('<h2>'));
    expect(html).toContain('되돌리기');
  });

  it('shows the turned card as a picture above the question it leads to', () => {
    const prompt = { title: '고향', message: '고향을 고르세요.', options: [{ value: 'a', label: '이끼골' }] };
    const props = { auto: { id: 'attend-to-the-remains', title: '유해 살피기', detail: '' } };
    const before = render('foraging-titan-7', {}, { ...props, prompt });
    const after = render('foraging-titan-7', {}, { ...props, prompt: { ...prompt, cards: [{ suit: '♦', value: 11, owner: '조사 카드' }] } });
    expect(before).not.toContain('/♦11.webp');
    expect(after.indexOf('/♦11.webp')).toBeGreaterThan(-1);
    expect(after.indexOf('/♦11.webp')).toBeLessThan(after.indexOf('고향을 고르세요.'));
  });
});
