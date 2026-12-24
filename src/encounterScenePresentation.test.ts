import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from './rules/data/encounters';
import { encounterChoiceAvailability } from './rules/encounterEngine';
import { localizeManualEffectOption } from './localization/manualEffectKo';
import { followUpCardPlan } from './followUpCards';
import { conditionDecidedChoice, contestVerdict, describeChanges, matchBranch, nameCards, splitChoiceText, untoldTwice, type SceneSnapshot } from './encounterScenePresentation';

const encounterOf = (id: string) => ENCOUNTERS.find(row => row.id === id)!;
const choiceText = (id: string, choiceId: string) => {
  const encounter = encounterOf(id);
  return splitChoiceText(localizeManualEffectOption(encounter.choices.find(row => row.id === choiceId)!.label, id, choiceId));
};
const base: SceneSnapshot = {
  daysUsed: 1, daysTotal: 7, reputation: 3, trinkets: 5, foragingPoints: 2, items: [{ key: 'a', name: '블랙커런트', quantity: 2 }],
  timers: [{ id: 't', patient: '모리', ailment: '기침', current: 6, active: true }], patients: [], place: '오도악', companions: [],
  marks: [], paths: [], promises: [], lasting: [], remembered: [], ruins: [], traits: { speed: 2, carry: 5 }, journeyActive: true, endingToCome: false, season: '봄'
};

describe('encounter scene wording', () => {
  it('leaves the end of the Journey to the scene that says why, when one is about to open', () => {
    expect(describeChanges(base, { ...base, journeyActive: false })).toEqual(['여정이 여기서 끝났어요.']);
    expect(describeChanges(base, { ...base, journeyActive: false, endingToCome: true })).toEqual([]);
  });

  it('tells which place became a Titan Ruin, before the roads that lead to it', () => {
    expect(describeChanges(base, { ...base, ruins: ['모스모트'], paths: [{ id: 'a>b', from: '모스모트', to: '오도악' }] })).toEqual([
      '‘모스모트’가 티탄 유적으로 지도에 남았어요.', '지도에 모스모트에서 오도악까지 새 길을 그렸어요.'
    ]);
  });

  it('splits a reviewed choice into the action, what it does, and one line per result', () => {
    const race = choiceText('travel-loch-j-spring', 'race');
    expect(race.action).toBe('경주하기');
    expect(race.detail).toContain('물새 몫으로 카드 2장');
    expect(race.branches.map(row => row.when)).toEqual(['승리', '패배']);
    // A closing sentence after the results belongs to the whole choice.
    const falling = choiceText('travel-soar-5-6', 'too-important-to-stop');
    expect(falling.branches).toHaveLength(3);
    expect(falling.detail).toContain('희귀도 10');
  });

  it('points at the one printed result the card means, for every value and suit', () => {
    const branches = choiceText('travel-bog-5-6', 'draw-and-pass-the-branches').branches;
    const read = (value: number, suit = '♥') => matchBranch(branches, [{ suit, value }], null)?.when;
    expect([read(1), read(4), read(5), read(9), read(10), read(13)]).toEqual(['5 미만', '5 미만', '5-9', '5-9', '10 이상', '10 이상']);
    const tracks = choiceText('travel-forest-j-winter', 'hurry-forwards').branches;
    const step = (suit: string, bagWeight: number) => matchBranch(tracks, [{ suit, value: 3 }], null, { bagWeight })?.then.slice(0, 2);
    expect([step('♥', 9), step('♦', 4), step('♦', 5), step('♣', 1)]).toEqual(['들키', '들키', '큰짐', '큰짐']);
  });

  it('covers every card the printed travel and social results name', () => {
    const open: string[] = [];
    for (const encounter of ENCOUNTERS.filter(row => row.encounterType !== 'foraging')) for (const choice of encounter.choices) {
      const plan = followUpCardPlan({ encounter, choiceId: choice.id, cards: [], toolIds: [] });
      const { branches } = choiceText(encounter.id, choice.id);
      if (!plan || branches.length < 2 || branches.some(row => /승리|카드가|기한/u.test(row.when))) continue;
      for (const suit of ['♥', '♦', '♣', '♠']) for (let value = 1; value <= 13; value += 1) {
        if (!matchBranch(branches, [{ suit, value }], null, { bagWeight: 2 })) open.push(`${encounter.id}/${choice.id} ${suit}${value}`);
      }
    }
    expect(open).toEqual([]);
  });

  it('names whose card is whose and says who won in one sentence', () => {
    const encounter = encounterOf('travel-loch-j-spring');
    const cards = [{ suit: '♥', value: 13 }, { suit: '♠', value: 7 }, { suit: '♦', value: 9 }];
    const plan = followUpCardPlan({ encounter, choiceId: 'race', cards, toolIds: [] })!;
    const named = nameCards(cards, plan, encounter.id);
    expect(named.map(card => card.owner)).toEqual(['나', '물새', '물새']);
    const verdict = contestVerdict(plan, named)!;
    expect(verdict.sentence).toBe('내가 이겼어요 (가장 높은 카드 나 K · 물새 9).');
    expect(matchBranch(choiceText(encounter.id, 'race').branches, cards, verdict.gap)?.when).toBe('승리');
  });

  it('says a level round was drawn again', () => {
    const encounter = encounterOf('travel-loch-5-6');
    const cards = [{ suit: '♥', value: 7 }, { suit: '♠', value: 7 }, { suit: '♦', value: 2 }, { suit: '♦', value: 9 }];
    const plan = followUpCardPlan({ encounter, choiceId: 'grabby-paws', cards, toolIds: [] })!;
    expect(contestVerdict(plan, nameCards(cards, plan, encounter.id))?.sentence).toBe('비겨서 다시 뽑았어요. 물고기가 이겼어요 (나 2 · 물고기 9).');
  });

  it('settles choices that only sort travellers by reputation or wagon', () => {
    const cookout = encounterOf('travel-forest-j-summer');
    const decide = (reputation: number) => conditionDecidedChoice(cookout.choices,
      choice => encounterChoiceAvailability(choice, { reputation, trinkets: 0 }).available, { reputation });
    expect(decide(17)).toEqual({ id: 'recognised-by-the-guild', reason: '지금 길드 명성은 17이에요.' });
    expect(decide(3)?.id).toBe('unknown-to-the-guild');
    // Having to pay is a decision, not a condition.
    const tea = encounterOf('travel-forest-m-winter');
    expect(conditionDecidedChoice(tea.choices, choice => choice.id === 'cold-shoulder', { reputation: 3 })).toBeNull();
  });

  it('tells what changed as sentences with the reason to look at the numbers', () => {
    expect(describeChanges(base, base)).toEqual([]);
    expect(describeChanges(base, {
      ...base, daysUsed: 2, reputation: 4, trinkets: 2, items: [{ key: 'b', name: '진주', quantity: 1 }, { key: 'a', name: '블랙커런트', quantity: 1 }],
      timers: [{ ...base.timers[0], current: 5 }], companions: ['꿀벌']
    })).toEqual([
      '하루가 지났어요. 남은 날은 5일이에요.',
      '길드 명성이 1 올랐어요 (3 → 4).',
      '장신구 3개를 내놓았어요 (5개 → 2개).',
      '‘블랙커런트’가 가방에서 빠졌어요.',
      '‘진주’를 가방에 넣었어요.',
      '모리의 기침 타이머가 1 줄어 5 남았어요.',
      '‘꿀벌’이 새 동행이 되었어요.'
    ]);
    // Past the deadline there are no days left to count.
    expect(describeChanges(base, { ...base, daysUsed: base.daysTotal + 2 })[0]).toContain('기한을 2일 넘겼어요.');
  });
});

describe('what the story already told is not told again', () => {
  const told = ['성질 고약한 기계장치가 큰짐승을 막아서다 망가졌어요. 그 틈에 달아났어요.'];
  it('leaves out the parting from a Companion that was just lost in the story', () => {
    expect(untoldTwice([...told, '하루가 지났어요. 남은 날은 7일이에요.', '‘성질 고약한 기계장치’와 헤어졌어요.'])).toEqual([...told, '하루가 지났어요. 남은 날은 7일이에요.']);
  });
  it('leaves out the blanket that was worn through', () => {
    const blanket = '그 순간 뜨개 담요가 기적처럼 목숨을 지켜 냈어요. 담요는 해졌지만 여정은 끝나지 않고 이어져요.';
    expect(untoldTwice([blanket, '‘뜨개 담요’가 가방에서 빠졌어요.'])).toEqual([blanket]);
  });
  it('still tells what the story did not', () => {
    for (const lines of [
      ['석궁을 쏘아 큰짐승을 물리치고 달아났어요.', '‘볼트’가 가방에서 빠졌어요.'],
      [...told, '‘거미’와 헤어졌어요.'],
      [...told, '‘성질 고약한 기계장치’, ‘거미’와 헤어졌어요.'],
      ['꿀을 찾았어요.', '‘꿀’이 가방에서 빠졌어요.'],
      ['‘거미’와 헤어졌어요.']
    ]) expect(untoldTwice(lines)).toEqual(lines);
  });
});
