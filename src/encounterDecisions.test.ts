import { describe, expect, it } from 'vitest';
import { PRINTED_EFFECT_BY_OWNER, createManualEffectDraft, resolveManualEffectTransaction, type ManualEffectDraft } from './rules';
import { ENCOUNTERS } from './rules/data/encounters';
import { REAGENTS } from './rules/data/reagents';
import { TOOL_BY_ID } from './rules/data/tools';
import type { EngineInventoryItem } from './rules/gameplay';
import { encounterChoiceAvailability } from './rules/encounterEngine';
import { scopeManualEffectDraftForEncounterChoice, setManualEffectEncounterChoice, setManualEffectInput } from './manualEffectDraftState';
import { manualEffectDraftNeedsPlayerResolution } from './manualEffectQueue';
import { followUpCardPlan } from './followUpCards';
import { companionLabel, joiningCompanionId } from './rules/companionRoom';
import { isSpiderFollowing } from './rules/followingSpider';
import { missingAnswers, sceneQuestions, settledStory, settleDecisions, type DecisionContext } from './encounterDecisions';

const part = (name: string, id: string, quantity = 1): EngineInventoryItem => {
  const reagent = REAGENTS.find(row => row.canonicalName === name)!;
  const preparation = reagent.preparations[0];
  return { id, name, type: 'reagent', weight: Math.max(preparation.weight, 1), quantity, canonicalReagentId: reagent.id, preparationId: preparation.id };
};
const taggedPart = (tag: string, id: string): EngineInventoryItem => {
  const reagent = REAGENTS.find(row => row.preparations.some(preparation => preparation.tags.some(entry => entry.tag === tag)))!;
  const preparation = reagent.preparations.find(row => row.tags.some(entry => entry.tag === tag))!;
  return { id, name: reagent.canonicalName, type: 'reagent', weight: 1, quantity: 1, canonicalReagentId: reagent.id, preparationId: preparation.id };
};
const crossbow = TOOL_BY_ID.get('crossbow')!;
const fullBag: EngineInventoryItem[] = [
  part('Blackcurrant', 'currant', 3), taggedPart('FAIR', 'fair'), taggedPart('BREATH', 'breath'), taggedPart('BURN', 'burn'),
  part('Musk Scrapings', 'musk'), { id: 'bow', name: crossbow.canonicalName, type: 'tool', weight: 1, quantity: 1, canonicalToolId: 'crossbow' }
];
const places = [
  { id: 'here', name: '여기', region: 'Forest', kind: 'wild', hops: 0, x: 0, y: 0 },
  ...Array.from({ length: 30 }, (_, index) => ({ id: `p${index}`, name: `장소 ${index}`, region: 'Meadow', kind: 'wild', hops: index < 6 ? (index % 4) + 1 : undefined, x: index, y: 1 }))
];
const contextFor = (draft: ManualEffectDraft, inventory: EngineInventoryItem[], trinkets: number): DecisionContext => ({
  bag: inventory.map(item => ({ id: item.id, name: item.name, item })), trinkets, timers: [], places, here: places[0],
  landings: { ...Object.fromEntries(draft.actionTemplates.filter(action => action.movement).map(action => [action.id, ['p1', 'p2']])), 'toboggan-destination': ['p1', 'p2'] }
});
const start = (ownerId: string, choiceId: string, options: { cards?: Array<{ suit: string; value: number; mine?: boolean }>; bag?: EngineInventoryItem[]; trinkets?: number } = {}) => {
  const bag = options.bag || fullBag;
  return setManualEffectEncounterChoice(choiceId, 1)(createManualEffectDraft(PRINTED_EFFECT_BY_OWNER.get(ownerId)!, 'encounter', {
    season: 'Spring', locationId: 'here', encounterCards: options.cards || [],
    facts: { trinkets: options.trinkets ?? 9, reputation: 5, carry: 5, bagWeight: bag.reduce((sum, item) => sum + item.weight * (item.quantity || 1), 0), toolIds: [], hasPatient: false }
  } as never, 1));
};
/** Presses the first thing that can be pressed until nothing is missing. */
const playOut = (draft: ManualEffectDraft, bag: EngineInventoryItem[], trinkets: number): { draft: ManualEffectDraft; missing: string[] } => {
  const context = contextFor(draft, bag, trinkets);
  let current = settleDecisions(draft, context);
  for (let press = 0; press < 40; press += 1) {
    if (current.inputValues['bet-wager'] && !current.inputValues['bet-result']) current = setManualEffectInput('bet-result', '2nd — make the bet back')(current);
    const open = sceneQuestions(current, context).find(question => question.required && !question.answered);
    if (!open) break;
    const option = open.kind === 'text' ? '바람풀' : open.options.find(row => !row.disabled && !open.values?.includes(row.value))?.value;
    if (option === undefined) break;
    current = settleDecisions(open.answer(option)(current), context);
  }
  return { draft: current, missing: missingAnswers(sceneQuestions(current, context)) };
};

const oldFriend = { instanceId: 'old', companionId: 'beetle', pathsTravelled: 3, seasonsTravelled: 0, usedThisJourney: false, pendingForage: null, pendingForageDraws: 0 };
const resolveWith = (draft: ManualEffectDraft, inventory: EngineInventoryItem[], companions: Array<typeof oldFriend>) => resolveManualEffectTransaction({
  draft, transactionId: 't', state: {
    reputation: 5, trinkets: 9, calendarDays: 1, calendarMaxDays: 9, foragingPoints: 0, inventory, patient: null,
    conditions: [], pendingFollowUps: [], appliedTransactionIds: [], companions, companionCapacity: 1
  }
});

/** p.76: putting things down to walk lighter is the traveller's own choice, so it needs something to put down. */
const NEEDS_SOMETHING_CARRIED = ['travel-bog-9-10-winter/abandon-your-things'];
const lightBag: EngineInventoryItem[] = [part('Blackcurrant', 'currant'), { ...part('Musk Scrapings', 'musk'), weight: 1 / 3 }];

describe('the nearest Settlement after an Ailment was not cured (pp.107-113)', () => {
  const asked = (nearest: string[]) => {
    const draft = scopeManualEffectDraftForEncounterChoice(createManualEffectDraft(PRINTED_EFFECT_BY_OWNER.get('ailment-snail-ails')!, 'treatment-failure', { locationId: 'here', continuation: 'ailment-close' }, 1));
    const context = { ...contextFor(draft, fullBag, 9), landings: { 'ailment-world-settlement': nearest } };
    const settled = settleDecisions(draft, context);
    return { settled, questions: sceneQuestions(settled, context) };
  };
  it('is not asked about when there is only one', () => {
    const { settled, questions } = asked(['p1']);
    expect(settled.mapTargetIds?.['ailment-world-settlement']).toBe('p1');
    expect(questions.some(question => question.kind === 'pick')).toBe(false);
  });
  it('is the player\'s to name among those equally near, and only those', () => {
    const question = asked(['p1', 'p2']).questions.find(row => row.kind === 'pick')!;
    expect(question.options.map(option => option.value)).toEqual(['p1', 'p2']);
    expect(question.farther).toBeUndefined();
  });
});

describe('decisions left inside an encounter scene', () => {
  it.each([['a full bag', fullBag, 9], ['a light bag', lightBag, 9], ['an empty bag', [], 0]] as const)('every travel and social result can be finished with %s', (_name, carried, trinkets) => {
    const bag = [...carried];
    const stuck: string[] = [];
    for (const encounter of ENCOUNTERS.filter(row => row.encounterType !== 'foraging')) {
      const effect = PRINTED_EFFECT_BY_OWNER.get(encounter.id);
      if (!effect?.manualResolution) continue;
      for (const choice of encounter.choices) {
        const open = encounterChoiceAvailability(choice, { reputation: 5, trinkets, inventory: bag, conditions: [], locationId: 'here' } as never).available;
        if (!open) continue;
        const plan = followUpCardPlan({ encounter, choiceId: choice.id, cards: [], toolIds: [] });
        const first = plan ? ['♥', '♦', '♣', '♠'].flatMap(suit => [1, 4, 7, 11, 12].map(value => ({ suit, value }))) : [null];
        for (const card of first) {
          const cards = card ? Array.from({ length: plan!.count }, (_, index) => ({ ...(index ? { suit: '♦', value: 6 } : card), mine: index === 0 })) : [];
          const draft = start(encounter.id, choice.id, { cards, bag, trinkets });
          if (!manualEffectDraftNeedsPlayerResolution(draft)) continue;
          const done = playOut(draft, bag, trinkets);
          const result = resolveManualEffectTransaction({
            draft: done.draft, transactionId: 't', state: {
              reputation: 5, trinkets, calendarDays: 1, calendarMaxDays: 9, foragingPoints: 0, inventory: bag, patient: null,
              conditions: [], pendingFollowUps: [], appliedTransactionIds: [], companions: [], companionCapacity: 1
            }
          });
          if (done.missing.length || !result.value) stuck.push(`${encounter.id}/${choice.id} ${card ? `${card.suit}${card.value}` : ''}: ${[...done.missing, ...result.messages].join(' | ')}`);
        }
      }
    }
    expect(stuck.filter(row => carried === fullBag || !NEEDS_SOMETHING_CARRIED.some(key => row.startsWith(key)))).toEqual([]);
  });

  it('lets a new Companion take the place of the old one in every scene that brings one (p.70)', () => {
    const met: string[] = [];
    for (const encounter of ENCOUNTERS) {
      const effect = PRINTED_EFFECT_BY_OWNER.get(encounter.id);
      if (!effect?.manualResolution) continue;
      for (const choice of encounter.choices) {
        const insect = part(REAGENTS.find(row => row.type === 'INSECT')!.canonicalName, 'gift');
        const bag = [insect, ...fullBag];
        const begun = playOut(start(encounter.id, choice.id, { bag }), bag, 9).draft;
        const newcomer = joiningCompanionId(begun);
        if (!newcomer) continue;
        met.push(`${encounter.id}/${newcomer}`);
        const context = { ...contextFor(begun, bag, 9), companions: [{ id: 'old', label: '딱정벌레' }], companionSlots: 1 };
        expect(resolveWith(begun, bag, [oldFriend]).status, `${encounter.id} without an answer`).toBe('invalid');
        const question = sceneQuestions(begun, context).find(row => row.id === 'companion-place')!;
        expect(question.options.map(row => row.value)).toEqual(['old', 'newcomer']);
        const after = (answer: string) => {
          const draft = settleDecisions(question.answer(answer)(begun), context);
          expect(missingAnswers(sceneQuestions(draft, context))).toEqual([]);
          return { names: resolveWith(draft, bag, [oldFriend]).value?.nextState.companions?.map(row => row.companionId), story: settledStory(draft, context).join(' ') };
        };
        expect(after('old').names, encounter.id).toEqual([newcomer]);
        expect(after('newcomer').names, encounter.id).toEqual(['beetle']);
        expect(after('newcomer').story).toContain('숲으로 돌아갔어요');
        expect(after('old').story).not.toContain('숲으로 돌아갔어요');
        const twin = { ...context, companions: [{ id: 'old', label: `${companionLabel({ companionId: newcomer })} · 3경로를 함께 걸었어요` }] };
        expect(settledStory(settleDecisions(question.answer('old')(begun), twin), twin).join(' ')).toMatch(/함께 걷던 .+ 새 .+ 따라나섰어요/);
      }
    }
    expect(met).toEqual(expect.arrayContaining(['foraging-bog-10-summer/spider', 'foraging-meadow-j-summer/honeybee', 'foraging-bog-j-spring/butterfly', 'social-meadow-spring-♣/queen-bee', 'travel-loch-j-autumn/wasp']));
  });

  it('offers only addresses exactly four paths away for the parcel (p.86)', () => {
    const draft = start('travel-meadow-7-8', 'deliver-the-parcel');
    const context = contextFor(draft, fullBag, 9);
    const [question] = sceneQuestions(settleDecisions(draft, context), context);
    expect(question.options.map(row => row.value)).toEqual(places.filter(place => place.hops === 4).map(place => place.id));
    expect(question.farther).toBeUndefined();
    expect(missingAnswers([question])[0]).toContain('주소');
  });

  it('asks how to pay for the pearl and greys out what cannot be paid (p.202)', () => {
    const berry = [part('Blackcurrant', 'berry')];
    const draft = start('social-loch-spring-♣', 'a-clammy-deal', { bag: berry, trinkets: 1 });
    const [question] = sceneQuestions(settleDecisions(draft, contextFor(draft, berry, 1)), contextFor(draft, berry, 1));
    expect(question.options.map(row => Boolean(row.disabled))).toEqual([true, false, false]);
    expect(question.options[0].disabledReason).toContain('지금은 1개');
    // An older save may already hold the price the traveller cannot pay.
    const [saved] = sceneQuestions(question.answer(question.options[0].value)(draft), contextFor(draft, berry, 1));
    expect(saved).toMatchObject({ value: '', answered: false });
  });

  describe('a question with one possible answer is not asked', () => {
    const settle = (ownerId: string, choiceId: string, bag: EngineInventoryItem[], trinkets: number, before?: (draft: ManualEffectDraft) => ManualEffectDraft) => {
      const fresh = start(ownerId, choiceId, { bag, trinkets });
      const draft = before ? before(fresh) : fresh;
      const context = contextFor(draft, bag, trinkets);
      const settled = settleDecisions(draft, context);
      return { settled, questions: sceneQuestions(settled, context), story: settledStory(settled, context).join(' ') };
    };
    const kinds = (draft: ManualEffectDraft) => draft.actionTemplates.filter(action => draft.selectedActionIds.includes(action.id)).map(action => action.kind);

    it('carries the dazed bee to safety when there is nothing to nurse it with (p.175)', () => {
      const { settled, questions, story } = settle('foraging-meadow-j-summer', 'help-the-bee', [], 0);
      expect(questions).toEqual([]);
      expect(kinds(settled)).toEqual(['modify-timer', 'record-condition']);
      expect(story).toContain('꿀');
      expect(story).toContain('없어서');
    });
    it('nurses it with the one FAIR Part there is, and only asks which when there are two', () => {
      const fair = taggedPart('FAIR', 'fair');
      const one = settle('foraging-meadow-j-summer', 'help-the-bee', [fair], 0);
      expect(one.questions).toEqual([]);
      expect(kinds(one.settled)).toEqual(['remove-inventory', 'record-condition']);
      expect(Object.values(one.settled.actionTargets)).toContain('fair');
      expect(one.story).not.toContain('없어서');
      const two = settle('foraging-meadow-j-summer', 'help-the-bee', [fair, { ...fair, id: 'other' }], 0);
      expect(two.questions.map(question => question.label)).toEqual(['무엇으로 벌을 보살필까요?']);
      expect(two.questions[0].options.map(option => option.value)).toEqual(['fair', 'other']);
    });
    it.each([
      ['travel-meadow-j-spring', 'bargain', 9, '장신구가 10개'],
      ['social-loch-settlement-♦', 'projects-wide', 4, '장신구가 5개'],
      ['social-mountain-spoolkeep-♥', 'offcuts', 0, '장신구가 5개'],
      ['social-loch-spring-♣', 'a-clammy-deal', 2, '진주']
    ] as const)('%s / %s passes by with too little to give, and says so', (ownerId, choiceId, trinkets, words) => {
      const { settled, questions, story } = settle(ownerId, choiceId, [], trinkets);
      expect(questions).toEqual([]);
      expect(kinds(settled)).toEqual([]);
      expect(story).toContain(words);
    });
    it('dances with the spider and keeps it following until the next Move, whatever the Bags hold (p.157)', () => {
      const empty = settle('foraging-bog-10-summer', 'dance', [], 9);
      expect(empty.questions).toEqual([]);
      expect(empty.story).toContain('곤충');
      const insect = part(REAGENTS.find(row => row.type === 'INSECT')!.canonicalName, 'gift');
      const carrying = settle('foraging-bog-10-summer', 'dance', [insect], 9);
      const later = carrying.questions[0].options[1].value;
      for (const settled of [empty.settled, settleDecisions(carrying.questions[0].answer(later)(carrying.settled), contextFor(carrying.settled, [insect], 9))]) {
        const done = resolveWith(settled, [insect], []);
        expect(isSpiderFollowing(done.value?.nextState.conditions)).toBe(true);
        expect(done.value?.nextState.inventory).toEqual([insect]);
      }
      const befriended = playOut(start('foraging-bog-10-summer', 'dance', { bag: [insect] }), [insect], 9);
      const done = resolveWith(befriended.draft, [insect], []);
      expect(done.value?.nextState.companions?.map(row => row.companionId)).toEqual(['spider']);
      expect(isSpiderFollowing(done.value?.nextState.conditions)).toBe(false);
    });
    it('still asks as soon as there is something to give', () => {
      for (const [ownerId, choiceId, trinkets] of [['travel-meadow-j-spring', 'bargain', 10], ['social-loch-settlement-♦', 'projects-wide', 5], ['social-loch-spring-♣', 'a-clammy-deal', 3]] as const) {
        const { questions, story } = settle(ownerId, choiceId, [], trinkets);
        expect(questions).toHaveLength(1);
        expect(questions[0].value).toBe('');
        expect(story).toBe('');
      }
      const insect = REAGENTS.find(row => row.type === 'INSECT')!;
      expect(settle('foraging-bog-10-summer', 'dance', [part(insect.canonicalName, 'gift')], 0).questions).toHaveLength(1);
    });
    it('lets go of a price an older save can no longer pay', () => {
      const { settled, questions } = settle('social-loch-spring-♣', 'a-clammy-deal', [], 1, setManualEffectInput('clammy-payment', '장신구 3개 지불'));
      expect(questions).toEqual([]);
      expect(kinds(settled)).toEqual([]);
    });
  });

  describe('a printed loss heavier than the whole bag takes what there is (pp.81, 95)', () => {
    const settle = (ownerId: string, choiceId: string, suit: string, bag: EngineInventoryItem[]) => {
      const draft = start(ownerId, choiceId, { cards: [{ suit, value: 5 }], bag });
      const context = contextFor(draft, bag, 9);
      const settled = settleDecisions(draft, context);
      const result = resolveManualEffectTransaction({
        draft: settled, transactionId: 't', state: {
          reputation: 5, trinkets: 9, calendarDays: 1, calendarMaxDays: 9, foragingPoints: 0, inventory: bag, patient: null,
          conditions: [], pendingFollowUps: [], appliedTransactionIds: [], companions: [], companionCapacity: 1
        }
      });
      return { asked: sceneQuestions(settled, context), story: settledStory(settled, context), result };
    };
    it.each([
      ['p.81', 'travel-forest-j-winter', 'hurry-forwards', '♠', lightBag, '무게 3'],
      ['p.95', 'travel-soar-9-10-winter', 'continue', '♦', lightBag.slice(1), '무게 1']
    ] as const)('%s empties a light bag, asks nothing and says why', (_page, ownerId, choiceId, suit, carried, words) => {
      const done = settle(ownerId, choiceId, suit, [...carried]);
      expect(done.asked).toEqual([]);
      expect(done.result.value?.nextState.inventory).toEqual([]);
      expect(done.story.join()).toContain(words);
      expect(done.story.join()).toContain('전부');
    });
    it.each([
      ['p.81', 'travel-forest-j-winter', 'hurry-forwards', '♣'],
      ['p.95', 'travel-soar-9-10-spring', 'outmanoeuvre', '♦']
    ] as const)('%s lets an empty bag pass and says there was nothing to take', (_page, ownerId, choiceId, suit) => {
      const done = settle(ownerId, choiceId, suit, []);
      expect(done.asked).toEqual([]);
      expect(done.result).toMatchObject({ value: { nextState: { trinkets: 9, reputation: 5, calendarDays: 1 } } });
      expect(done.story).toHaveLength(1);
    });
    it('still asks which things to give when the bag is heavy enough', () => {
      const done = settle('travel-soar-9-10-spring', 'outmanoeuvre', '♦', fullBag);
      expect(done.asked).toHaveLength(1);
      expect(done.story).toEqual([]);
    });
  });

  it('lists only places by water once skating on is chosen (p.85)', () => {
    const draft = start('travel-loch-9-10-winter', 'skate');
    const context = { ...contextFor(draft, fullBag, 9), landings: {}, landingsFor: (current: ManualEffectDraft) => Object.fromEntries(current.actionTemplates.filter(action => action.movement).map(action => [action.id, ['p1', 'p2']])) };
    let current = settleDecisions(draft, context);
    const [ask] = sceneQuestions(current, context);
    current = settleDecisions(ask.answer(ask.options[0].value)(current), context);
    const question = sceneQuestions(current, context).at(-1)!;
    expect(question.options.map(row => row.value)).toEqual(['p1', 'p2']);
    expect(question.farther).toBeUndefined();
  });

  it('never asks what the cards or the choice already decided', () => {
    const draft = start('travel-loch-j-spring', 'race', { cards: [{ suit: '♥', value: 9, mine: true }, { suit: '♣', value: 4, mine: false }, { suit: '♠', value: 5, mine: false }] });
    expect(sceneQuestions(draft, contextFor(draft, fullBag, 9))).toEqual([]);
    const caravan = start('travel-meadow-m-spring', 'new-cultivar');
    const context = contextFor(caravan, fullBag, 9);
    // The mark goes on this very place, so only the plant is asked for.
    expect(sceneQuestions(settleDecisions(caravan, context), context).map(row => row.kind)).toEqual(['pick']);
  });

  it('lets several bag items be dropped with one list and says how much weight is still missing (p.81)', () => {
    const draft = start('travel-forest-j-winter', 'hurry-forwards', { cards: [{ suit: '♠', value: 5 }] });
    const context = contextFor(draft, fullBag, 9);
    let current = settleDecisions(draft, context);
    const ask = () => sceneQuestions(current, context)[0];
    expect(ask().kind).toBe('several');
    expect(ask().options.filter(row => row.value.startsWith('currant#'))).toHaveLength(3);
    for (const id of ['currant#0', 'currant#1']) current = ask().answer(id)(current);
    expect(ask()).toMatchObject({ values: ['currant#0', 'currant#1'], answered: false });
    current = ask().answer('bow#0')(current);
    expect(ask().answered).toBe(true);
    current = ask().answer('bow#0')(current);
    expect(ask().answered).toBe(false);
  });
});
