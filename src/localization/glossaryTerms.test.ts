import { describe, expect, it } from 'vitest';

import { ailmentDisplayRecord } from '../ailmentPresentation';
import { formatReagentName } from '../foragingInventoryPresentation';
import { AILMENTS } from '../rules/data/ailments';
import { ENCOUNTERS } from '../rules/data/encounters';
import { REAGENTS } from '../rules/data/reagents';
import { localizeEncounterDisplayText, localizeEncounterTitle, localizeManualEffectOption } from './manualEffectKo';

// TERMS.md, "쓰지 않을 말". '검은 짐승' is the name of one ailment, not a resident of the wood.
const RETIRED = /야수|맹수|거수|베헤모스|배낭|질병|병증|길드 명예|Guild Reputation|부산물|(?<!큰|검은 )짐승/;

describe('glossary (TERMS.md)', () => {
  it('shows no retired word in any encounter, ailment or ingredient name', () => {
    const shown = [
      ...ENCOUNTERS.flatMap(encounter => [
        localizeEncounterTitle(encounter.title, encounter.id),
        localizeEncounterDisplayText(encounter.title, encounter.prompt, encounter.id),
        ...encounter.choices.map(choice => localizeManualEffectOption(choice.label, encounter.id, choice.id))
      ]),
      ...AILMENTS.flatMap(row => Object.values(ailmentDisplayRecord(row)).map(String)),
      ...REAGENTS.map(formatReagentName)
    ].filter(text => /[가-힣]/.test(text));

    expect(shown.filter(text => RETIRED.test(text))).toEqual([]);
  });
});
