import { describe, expect, it } from 'vitest';

import { ENCOUNTERS, FORAGING_ENCOUNTERS } from '../rules/data/encounters';
import {
  ENCOUNTER_REVIEW_FORAGING_CHOICE_KO,
  ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO,
} from './encounterReviewForagingKo';

const encounterById = new Map(ENCOUNTERS.map(encounter => [encounter.id, encounter]));

const reviewedStrings = [
  ...Object.values(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO),
  ...Object.values(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO)
    .flatMap(choiceMap => Object.values(choiceMap)),
];

describe('human-reviewed Korean foraging encounters', () => {
  it('explicitly covers every runtime foraging encounter, including seasonal clones', () => {
    expect(FORAGING_ENCOUNTERS).toHaveLength(144);
    expect(Object.keys(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO).sort())
      .toEqual(FORAGING_ENCOUNTERS.map(encounter => encounter.id).sort());
  });

  it('uses only canonical foraging encounter and choice ids', () => {
    Object.keys(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO).forEach(encounterId => {
      const encounter = encounterById.get(encounterId);
      expect(encounter, encounterId).toBeDefined();
      expect(encounter?.encounterType, encounterId).toBe('foraging');
    });

    Object.entries(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO).forEach(([encounterId, choiceMap]) => {
      const encounter = encounterById.get(encounterId);
      expect(encounter, encounterId).toBeDefined();
      expect(encounter?.encounterType, encounterId).toBe('foraging');

      const canonicalChoiceIds = new Set(encounter?.choices.map(choice => choice.id));
      Object.keys(choiceMap).forEach(choiceId => {
        expect(canonicalChoiceIds.has(choiceId), `${encounterId}/${choiceId}`).toBe(true);
      });
    });
  });

  it('explicitly covers every canonical choice, not only choices with known defects', () => {
    const canonicalChoiceKeys = FORAGING_ENCOUNTERS
      .flatMap(encounter => encounter.choices.map(choice => `${encounter.id}/${choice.id}`))
      .sort();
    const reviewedChoiceKeys = Object.entries(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO)
      .flatMap(([encounterId, choiceMap]) => (
        Object.keys(choiceMap).map(choiceId => `${encounterId}/${choiceId}`)
      ))
      .sort();

    expect(canonicalChoiceKeys).toHaveLength(237);
    expect(reviewedChoiceKeys).toEqual(canonicalChoiceKeys);
  });

  it('contains no blank copy, PDF table residue, or known machine-Korean regressions', () => {
    const machineResidue = /부위을|당신는|채집를|다음 단계로|밋지|명성 \d+개|타이머 \d+개|하부|체이스 제공|스낵타임|워밍업|누군가\?\?|타이탄스|Titan라고|Crossbow|Animal Sheddings를|신작 공개|인터럽트|타이탄/;
    const tableResidue = /(?:Foraging Encounters|Bog Foraging|Forest Foraging|Loch Foraging|Meadow Foraging|Mountain Foraging|Titan Ruins Foraging)|(?:p\.?\s*)?\d{3}\s*$/i;

    reviewedStrings.forEach(text => {
      expect(text).toBe(text.trim());
      expect(text).not.toBe('');
      expect(text).toMatch(/[가-힣]/);
      expect(text).not.toMatch(machineResidue);
      expect(text).not.toMatch(tableResidue);
    });
  });

  it('repairs the contexts that previously belonged to another scene', () => {
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-forest-8'])
      .toContain('다른 약제사');
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-forest-8'])
      .not.toContain('수상한 흔적');

    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-bog-m-autumn'])
      .toContain('자신의 땅');
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-bog-m-autumn'])
      .not.toContain('안개');

    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-bog-10-winter'])
      .toContain('발의 감각');
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-forest-j-autumn'])
      .toContain('견과 찾기 대회');
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-forest-j-winter'])
      .toContain('문을 두드릴 건가요?');
  });

  it('keeps printed branches that the legacy table parser omitted', () => {
    // Farmer's Demands is a printed branch of its own, so its Foraging Point loss is applied.
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-meadow-j-spring'])
      .not.toContain('농부의 요구');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-meadow-j-spring']['farmers-demands'])
      .toContain('채집 포인트 2');

    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-mountain-10-autumn'])
      .not.toContain('몸 낮추기');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-mountain-10-autumn']['stay-low'])
      .toContain('모든 타이머를 2 줄입니다');

    // The draw and its two results are read after the scene, inside the one action.
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-loch-a'])
      .not.toMatch(/[♥♦♣♠]/);
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-loch-a']['deep-water'])
      .toMatch(/♥ 또는 ♦/);
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-loch-a']['deep-water'])
      .toMatch(/♣ 또는 ♠/);
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-loch-a']['deep-water'])
      .toContain('합계 5');
  });

  it('reads the second p.169 row numbered 10 as the missing J', () => {
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-loch-10-summer']).toContain('물에 발을 담그고');
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-loch-j-summer']).toContain('작은 배 위에서');
  });

  it('reads the doubled Club on p.160 Mushroom Pickers as Club or Spade', () => {
    const junior = ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-forest-4'].junior;
    expect(junior).toContain('♦, ♣ 또는 ♠');
  });

  it('reads the doubled Club on p.163 Stop Thief! as Club or Spade', () => {
    const giveChase = ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-forest-j-summer']['give-chase'];
    expect(giveChase).toContain('♣ 또는 ♠');
  });

  it('keeps Titan seasonal clones and their decisions equally reviewed', () => {
    (['spring', 'summer', 'autumn', 'winter'] as const).forEach(season => {
      expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO[`foraging-titan-10-${season}`])
        .toContain('어디를 살필지 고르세요');
      expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO[`foraging-titan-j-${season}`])
        .toContain('갇힌 동물');
      expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO[`foraging-titan-m-${season}`])
        .toContain('바카르');

      expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO[`foraging-titan-10-${season}`].stunned)
        .toContain('Beetles(딱정벌레)');
      expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO[`foraging-titan-j-${season}`].rescue)
        .toMatch(/♥ 또는 ♦/);
      expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO[`foraging-titan-m-${season}`]['resolve-bakar-visit'])
        .toContain('모든 티탄 유적');
    });
  });

  it('keeps canonical English ingredient names first and exact common Korean names second', () => {
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-loch-2']['catch-of-the-day'])
      .toContain('Small Fish(작은 물고기)');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-bog-9-autumn']['pounder-s-take'])
      .toContain('Iron Ore(철광석)');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-forest-6']['choose-bug-reagent'])
      .toMatch(/Beetles\(딱정벌레\).*Maggots\(구더기\).*Wasps\(말벌\)/);
    // The scene must not hand out the reward before the choice is read.
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-forest-6']).not.toContain('얻습니다');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-titan-8'].quick)
      .toContain('위험을 무릅쓰고');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-meadow-10-winter']['hot-toddy'])
      .toContain('텐트');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-titan-10-spring'].stunned)
      .toMatch(/Beetles\(딱정벌레\).*Honeybees\(꿀벌\).*Wasps\(말벌\)/);
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-titan-10-spring'].burrowed)
      .toMatch(/Maggots\(구더기\).*Slugs\(민달팽이\).*Spiders\(거미\)/);
  });

  it('uses direct player instructions for card-indexed inventory loss', () => {
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-forest-j-summer']['give-chase'])
      .toContain('마지막으로 센 물품 하나를 버리세요');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-bog-m-spring']['get-a-better-view'])
      .toContain('마지막으로 센 물품 하나를 버리세요');
    expect(reviewedStrings.join('\n')).not.toContain('마지막 물품을 버립니다');
  });

  it('states automatic results in the scene, not as a hidden part of one choice', () => {
    // p.177 Chill/Snotladen: Cold Timer 6, decreases only while Foraging, 2 Days at 0.
    const ache = ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-meadow-10-winter'];
    expect(ache).toContain('감기 타이머를 6');
    expect(ache).toContain('채집할 때만');
    expect(ache).toContain('달력에 2일');
    // p.176 Early Bird / Picked Clean depend on the Calendar, not on a choice.
    const pickers = ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-meadow-m-autumn'];
    expect(pickers).toContain('달력');
    expect(pickers).toContain('표시하지 않은 날이 표시한 날보다 많으면');
    expect(pickers).toContain('희귀도가 10');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-meadow-m-autumn'].beseech).not.toContain('달력');
    // p.178 Exhausted: the Timer cost is paid whichever way you rest.
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-mountain-4']).toContain('모든 타이머를 1 줄입니다');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-mountain-4']['rest-alone']).not.toContain('타이머');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-mountain-4']['fellow-hiker']).not.toContain('타이머');
  });

  it('opens condition-decided results with their condition', () => {
    const conditionFirst = /^길드 명성이 [^—]+이면 — /;
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-bog-j-summer']['helping-wing']).toMatch(conditionFirst);
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-bog-j-summer'].unknown).toMatch(conditionFirst);
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-forest-9-autumn']['guild-level-is-established-or-lower'])
      .toMatch(conditionFirst);
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-forest-9-autumn']['guild-level-is-upstanding-or-higher'])
      .toMatch(conditionFirst);
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-mountain-10-spring'].shunned).toMatch(conditionFirst);
    const purify = ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-mountain-10-spring']['secrets-of-the-craft'];
    expect(purify).toMatch(conditionFirst);
    // p.180 PURIFY: last Reagent gathered in a Mountain Location; removes all FOUL.
    expect(purify).toContain('산맥 위치');
    expect(purify).toContain('[FOUL]');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-meadow-8'].airlift).toContain('신뢰받음(35+)');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-meadow-8'].taxi).toContain('장신구 1개');
  });

  it('marks follow-up steps as coming after the step they depend on', () => {
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-meadow-m-winter'].transplant).toContain('‘떼어 가기’를 고른 뒤에');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-meadow-6']['going-for-broke'])
      .toContain('‘하나만 낚아채기’로 하나를 얻은 뒤에');
    // The follow-up named in Run & Hide must be the label the player will actually see.
    const knowledgeHeading = ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-meadow-j-autumn'].knowledge.split(' — ')[0];
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-meadow-j-autumn']['run-hide']).toContain(`‘${knowledgeHeading}’`);
  });

  it('names in the scene what the choices refer to', () => {
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-titan-6']).toContain('Titan Thingamabob(티탄 장치)');
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-meadow-8']).toContain('태워');
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-mountain-7']).toContain('양 떼');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-loch-m-winter'].trade).toContain('밧줄');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-forest-j-winter'].charity).toContain('문을 두드');
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-forest-j-winter'].sing).toContain('문을 두드');
    expect(ENCOUNTER_REVIEW_FORAGING_CONTEXT_KO['foraging-titan-7']).toContain('짐');
    (['spring', 'summer', 'autumn', 'winter'] as const).forEach(season => {
      const bakar = ENCOUNTER_REVIEW_FORAGING_CHOICE_KO[`foraging-titan-m-${season}`]['resolve-bakar-visit'];
      expect(bakar).toContain('첫 만남');
      expect(bakar).toContain('다른 티탄 유적에서 다시 만남');
      expect(bakar.match(/\?/g)?.length ?? 0).toBeGreaterThanOrEqual(6);
    });
    expect(ENCOUNTER_REVIEW_FORAGING_CHOICE_KO['foraging-titan-5']['flee-and-resolve']).toContain('어떻게 빠져나왔나요?');
  });

  it('keeps the glossary names and avoids translationese pronouns', () => {
    const all = reviewedStrings.join('\n');
    expect(all).not.toMatch(/당신|그들은|그들이|그들의/);
    expect(all).not.toMatch(/야수|맹수|거수|배낭|질병|부산물/);
    expect(all).toContain('Animal Sheddings(털갈이 뭉치)');
    expect(all).toContain('Behemoth Bits(큰짐승의 흔적)');
  });
});
