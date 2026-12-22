import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../rules/data/encounters';
import {
  ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO,
  ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO
} from './encounterReviewTravelKo';

const travelEncounters = ENCOUNTERS.filter(encounter => encounter.encounterType === 'travel');
const travelEncounterIds = travelEncounters.map(encounter => encounter.id).sort();
const reviewedChoiceIds = Object.entries(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO)
  .flatMap(([encounterId, choices]) => Object.keys(choices).map(choiceId => `${encounterId}:${choiceId}`))
  .sort();
const canonicalChoiceIds = travelEncounters
  .flatMap(encounter => encounter.choices
    .filter(choice => choice.id !== 'continue')
    .map(choice => `${encounter.id}:${choice.id}`))
  .sort();

describe('ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO', () => {
  it('covers all 103 canonical travel encounters without stale ids', () => {
    expect(travelEncounterIds).toHaveLength(103);
    expect(Object.keys(ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO).sort()).toEqual(travelEncounterIds);
  });

  it('keeps every reviewed scene complete and free of extraction residue', () => {
    Object.entries(ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO).forEach(([id, text]) => {
      expect(text, id).toBe(text.trim());
      expect(text, id).not.toBe('');
      expect(text, id).toMatch(/[.!?…]$/);
      expect(text, id).not.toMatch(/\b(?:Bog|Forest|Loch|Meadow|Mountain|Soar|Titan) travel encounters\b/i);
      expect(text, id).not.toMatch(/\b(?:Draw a|Mark \d|Gain \d|Lose \d|Continue your|Travel Encounter|Foraging Points?)\b/);
      expect(text, id).not.toMatch(/명성를|채집를|환자에서|당신가|당신와|느지|마크\s*\d|\bPage\s*\d|\b(?:74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\s*$/);
    });
  });

  it('removes verified adjacent-column spills and restores omitted source scenes', () => {
    expect(ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO['travel-bog-3-4']).not.toContain('브리슬리 숲의 늪지');
    expect(ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO['travel-mountain-5-6']).not.toContain('네 모퉁이');
    expect(ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO['travel-forest-a-2']).toContain('길가에 무언가가 자라고');
    expect(ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO['travel-meadow-a-2']).toContain('나무가 쓰러져 앞길을 막은');
    expect(ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO['travel-mountain-9-10-winter']).not.toContain('경고하기');
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-mountain-9-10-winter'].warning).toContain('길드 명성 4');
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-soar-9-10-summer'].continue).toContain('[WOUND 3] [INFECTION 2] [PAIN 2]');
  });
});

describe('ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO', () => {
  it('reviews every canonical non-continue choice without stale ids', () => {
    expect(canonicalChoiceIds).toHaveLength(133);
    expect(reviewedChoiceIds.filter(id => !/continue$/.test(id))).toEqual(canonicalChoiceIds);
    // A lone `continue` that carries the whole printed result needs reviewed copy too.
    ['travel-soar-3-4', 'travel-soar-9-10-summer', 'travel-soar-9-10-autumn', 'travel-soar-9-10-winter']
      .forEach(id => expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO[id].continue, id).toMatch(/[가-힣]/));
  });

  it('keeps choice copy readable and free of known machine-translation residue', () => {
    Object.entries(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO).forEach(([encounterId, choices]) => {
      const encounter = travelEncounters.find(row => row.id === encounterId);
      expect(encounter, encounterId).toBeDefined();
      Object.entries(choices).forEach(([choiceId, text]) => {
        expect(encounter?.choices.some(choice => choice.id === choiceId), `${encounterId}:${choiceId}`).toBe(true);
        expect(text, `${encounterId}:${choiceId}`).toBe(text.trim());
        expect(text, `${encounterId}:${choiceId}`).toContain('—');
        expect(text, `${encounterId}:${choiceId}`).not.toMatch(/\b(?:Draw a|Mark \d|Gain \d|Lose \d|Continue your|Travel Encounter|Foraging Points?)\b/);
        expect(text, `${encounterId}:${choiceId}`).not.toMatch(/명성를|채집를|환자에서|당신가|당신와|느지|마크\s*\d|럭키 브레이크|그래비 발|도움말:|비즈니스에 주의|\bPage\s*\d|\b(?:74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\s*$/);
      });
    });
  });

  it('preserves representative deterministic and conditional rules', () => {
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-bog-a-2']['follow-the-trail']).toContain('♣ 또는 ♠');
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-loch-a-2']['washed-away']).toContain('♥ — 북쪽·위');
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-meadow-9-10-autumn']['push-on']).toContain('[TEMPERATURE 1]');
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-mountain-j-spring'].quest).toContain('중요함(9일)');
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-mountain-j-spring'].quest).toContain('경로 24개');
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-soar-9-10-spring'].outmanoeuvre).toContain('[WOUND 3] [INFECTION 2] [PAIN 2]');
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-titan-7-8']['duty-calls']).toContain('[HIDE 2] [POISON 1]');
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-meadow-9-10-winter']['challenge-accepted']).toContain('장신구로 취급');
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-loch-7-8'].continue).toContain('경로 2개');
    expect(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-loch-7-8'].continue).toContain('경로 1개');
    expect(Object.values(ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO).join('\n')).not.toContain('육로');
    expect(Object.values(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO).flatMap(choices => Object.values(choices)).join('\n')).not.toContain('육로');
  });

  it('keeps the Highway Robbery choices natural instead of translating the wordplay literally', () => {
    const choices = ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-meadow-9-10-spring'];
    expect(choices['pay-with-your-pockets']).toBe('장신구로 내기 — 장신구 1개를 잃습니다. 갑자기 전리품을 얻은 들쥐 아이는 어떤 반응을 보이나요?');
    expect(choices['pay-with-your-life']).toBe('결투로 대신하기 — 달력에 1일을 표시합니다. 들쥐 아이와 모의 결투를 벌이고, 둘 중 누가 누구를 ‘쓰러뜨렸는지’ 일지에 기록하세요.');
    expect(choices['pay-with-your-patience']).toBe('그냥 지나치기 — 아이를 성급히 지나쳐 여정을 계속합니다. 길드 명성 1을 잃습니다.');
  });

  it('keeps canonical English item and ingredient names with Korean glosses', () => {
    const reviewed = Object.values(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO).flatMap(choices => Object.values(choices)).join('\n');
    expect(reviewed).toContain('Box of Treats(간식 상자');
    expect(reviewed).toContain('Hornweed(마름풀)');
    expect(reviewed).toContain('Honeybees(꿀벌)의 Pollen(꽃가루)');
    expect(reviewed).toContain('Cranky Contraption(성질 고약한 기계장치)');
    expect(reviewed).toContain('Sketch(소묘, 무게 1/3)');
  });
});

describe('travel scenes and choices read in play order', () => {
  const scene = (id: string) => ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO[id];
  const choice = (id: string, choiceId: string) => ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO[id][choiceId];

  it('keeps the result out of the scene until the player acts', () => {
    [
      'travel-bog-5-6', 'travel-bog-9-10-summer', 'travel-loch-3-4', 'travel-loch-7-8',
      'travel-forest-a-2', 'travel-forest-j-autumn', 'travel-meadow-a-2', 'travel-soar-3-4', 'travel-titan-7-8'
    ].forEach(id => {
      expect(scene(id), id).not.toMatch(/달력에|얻습니다|잃습니다|경로 \d개|♥|♦|♣|♠|이면|미만/);
    });
    expect(scene('travel-bog-5-6')).toMatch(/어떻게 기운을 북돋우나요\?$/);
    expect(choice('travel-bog-5-6', 'draw-and-pass-the-branches')).toMatch(/카드를 한 장 뽑으세요[\s\S]*5 미만[\s\S]*1일[\s\S]*5-9[\s\S]*10 이상/);
    expect(choice('travel-bog-9-10-summer', 'continue')).toContain('Leech(거머리) 영약재');
    expect(choice('travel-forest-j-autumn', 'mark-a-day')).toContain('1일');
    expect(choice('travel-forest-j-autumn', 'lose-bag-item')).toMatch(/영약재 또는 도구 하나/);
    expect(choice('travel-meadow-a-2', 'stuck-in-traffic')).toContain('1일');
    expect(choice('travel-soar-3-4', 'continue')).toContain('날짜를 표시하지 않습니다');
    expect(choice('travel-titan-7-8', 'hostile-environment')).toMatch(/1일[\s\S]*다른 입구/);
  });

  it('says in the scene that a card is drawn when the only way on is a draw', () => {
    ['travel-forest-a-2', 'travel-loch-3-4'].forEach(id => {
      expect(scene(id), id).toContain('카드를 한 장 뽑아');
      expect(choice(id, 'continue'), id).toMatch(/^[^—]*뽑기|캐기 — 카드를 한 장 뽑/);
    });
    expect(choice('travel-forest-a-2', 'continue')).toMatch(/기본 희귀도가 카드 값과 같은/);
    expect(choice('travel-loch-3-4', 'continue')).toMatch(/J 또는 M[\s\S]*A-10/);
  });

  it('adds a usable day for Add 1 Day and never marks one', () => {
    const hearts = choice('travel-bog-a-2', 'follow-the-trail').split('\n').find(line => line.startsWith('♥'));
    expect(hearts).toContain('쓸 수 있는 날이 1일 늘어납니다');
    expect(hearts).not.toContain('표시');
    [
      ['travel-forest-9-10-autumn', 'friendly-natter'], ['travel-meadow-m-winter', 'amateur-astronomy'],
      ['travel-mountain-9-10-summer', 'a-helpful-lift'], ['travel-mountain-j-winter', 'sled']
    ].forEach(([id, choiceId]) => expect(choice(id, choiceId), id).toContain('쓸 수 있는 날이 1일 늘어납니다'));
  });

  it('names in the scene the thing each choice refers to', () => {
    // p.78: the choice is to draw the relic; the two later uses stay in the same choice.
    expect(scene('travel-forest-7-8')).toContain('유물');
    expect(choice('travel-forest-7-8', 'the-gift-of-knowledge')).toMatch(/^유물을 그림으로 남기기 — /);
    expect(choice('travel-forest-7-8', 'the-gift-of-knowledge')).toMatch(/장신구 5개 또는 원하는 도구 하나/);
    expect(choice('travel-forest-7-8', 'leave-without-sketch')).toMatch(/^그냥 지나가기 — /);
    // p.77: the traveller has seen the fugitive, so help and hinder are about where to point.
    ['travel-bog-m-autumn', 'travel-bog-m-winter'].forEach(id => {
      expect(scene(id), id).toMatch(/본 적이 있습니다\.$/);
      expect(choice(id, 'help'), id).toMatch(/지도[\s\S]*길드 명성 1을 얻습니다/);
      expect(choice(id, 'hinder'), id).toMatch(/엉뚱한 곳[\s\S]*길드 명성 1을 잃습니다/);
    });
    // p.85: the guards describe the last beast met; Vigilante is a later meeting, not this choice.
    expect(scene('travel-loch-m-autumn')).toContain('마지막으로 만난');
    expect(choice('travel-loch-m-autumn', 'keep-quiet')).toMatch(/\n나중에 다시 만나면 — /);
    // p.86: it is a parcel that fell, and every choice is about that parcel.
    expect(scene('travel-meadow-7-8')).toMatch(/소포 하나가 떨어집니다[\s\S]*누가 보낸 소포인가요\?$/);
    Object.values(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO['travel-meadow-7-8']).forEach(text => expect(text).toContain('소포'));
    // p.91: the Quest states its goal.
    expect(choice('travel-mountain-j-spring', 'quest')).toContain('큰짐승을 쓰러뜨리는 것');
    // p.84: failing the pirates' Remedy leads to Taken Prisoner, spelled out in both choices.
    ['parley', 'ship-to-ship-combat'].forEach(choiceId =>
      expect(choice('travel-loch-j-summer', choiceId), choiceId).toMatch(/포로가 되면 여정은 여기서 끝납니다[\s\S]*이번 계절이 끝날 때까지/));
    // p.99: the magpie's box keeps its journaling questions.
    expect(choice('travel-titan-m', 'fixer-upper')).toMatch(/무엇을 하는 물건일까요\?[\s\S]*어떤 동물들이 옮겨 와/);
  });

  it('reads as Korean prose without stand-in pronouns or retired terms', () => {
    const all = [
      ...Object.values(ENCOUNTER_REVIEW_TRAVEL_CONTEXT_KO),
      ...Object.values(ENCOUNTER_REVIEW_TRAVEL_CHOICE_KO).flatMap(choices => Object.values(choices))
    ].join('\n');
    expect(all).not.toMatch(/그들|당신|그것은|흥정|야수|맹수|거수|배낭|질병|부산물|을\(를\)|\(으\)로/);
  });
});
