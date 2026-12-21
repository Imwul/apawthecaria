import { describe, expect, it } from 'vitest';
import { localizeEncounterChoiceText } from '../foragingInventoryPresentation';
import { localizeGameplayMessage } from '../localization/engineMessagesKo';
import { ENCOUNTER_REMEDIES } from './data/encounterRemedies';
import { REAGENTS } from './data/reagents';
import { reagentPartOptionLabel } from './reagentItemName';

const LABELS = REAGENTS.flatMap(reagent => reagent.preparations.map(row => reagentPartOptionLabel(reagent, row)));

describe('lists that offer a Reagent Part', () => {
  it('never shows two rows that read the same', () => {
    expect(new Set(LABELS).size).toBe(LABELS.length);
  });

  it('shows every preparation method in Korean', () => {
    const english = LABELS.map(localizeEncounterChoiceText).filter(label => /[A-Z]{4,}/.test(label.replace(/\[[^\]]+\]|FILTHY/g, '')));
    expect(english).toEqual([]);
    expect(localizeEncounterChoiceText('Musk Scrapings · FILTHY · USED')).not.toContain('불결한 물질');
  });
});

describe('fixed encounter remedies', () => {
  it('reports success and failure in Korean', () => {
    const lines = ENCOUNTER_REMEDIES.flatMap(row => [row.success?.description, row.failure?.description]).filter(Boolean) as string[];
    expect(lines.map(localizeGameplayMessage).filter(line => !/[가-힣]/.test(line))).toEqual([]);
  });
});
