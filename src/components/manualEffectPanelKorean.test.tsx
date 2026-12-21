import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../rules/data/encounters';
import { PRINTED_EFFECT_REGISTRY, createManualEffectDraft, type ManualEffectDraft } from '../rules';
import type { EncounterOutcomeCard } from '../rules/almanackEngine';
import { setManualEffectEncounterChoice, setManualEffectInput } from '../manualEffectDraftState';
import ManualEffectPanel from './ManualEffectPanel';

const CARDS: EncounterOutcomeCard[][] = (['♥', '♦', '♣', '♠'] as const).flatMap(suit => [2, 7, 12].map(value => [
  { suit, value }, { suit, value: 5 }, { suit, value: 9 }, { suit: '♥', value: 3 }
]));
const FACTS = { trinkets: 9, reputation: 12, carry: 5, bagWeight: 2, toolIds: ['basic-tools'], hasPatient: true };

/** Everything the player reads on a sheet, without the folded English original. */
const visibleText = (draft: ManualEffectDraft): string => renderToStaticMarkup(<ManualEffectPanel
  draft={draft}
  onChange={() => undefined}
  onDefer={() => undefined}
  onResolve={() => undefined}
/>)
  .replace(/<details><summary>(?:영문 원문|저장 당시 문구) 보기<\/summary>[\s\S]*?<\/details>/g, '')
  .replace(/(?:placeholder|aria-label)="([^"]*)"/g, '>$1<')
  .replace(/<[^>]+>/g, '\n');

/** Two ordinary lower-case English words in a row only happen in an untranslated sentence. */
const untranslated = (text: string): string[] => text.split('\n')
  .map(line => line.trim())
  .filter(line => /\b[A-Za-z][a-z']+ (?:[a-z][a-z']+ )+[a-z']+/.test(line));

const withEveryOption = (draft: ManualEffectDraft): ManualEffectDraft[] => [draft, ...draft.inputFields
  .filter(field => field.type === 'choice' && (field.options || []).length <= 8)
  .flatMap(field => (field.options || []).map(option => setManualEffectInput(field.id, option)(draft)))];

describe('result sheets speak Korean', () => {
  it('never shows an untranslated sentence for any encounter, choice, or card', () => {
    const leaks = new Map<string, string>();
    ENCOUNTERS.forEach(encounter => {
      const row = PRINTED_EFFECT_REGISTRY.find(effect => effect.ownerId === encounter.id);
      // Scenes the app settles on its own never open a sheet.
      if (!row || !(row.manualResolutionByTrigger.encounter || row.manualResolution)) return;
      const seen = new Set<string>();
      (encounter.choices.length ? encounter.choices.map(choice => choice.id) : [null]).forEach(choiceId => CARDS.forEach(cards => {
        const base = createManualEffectDraft(row, 'encounter', {
          encounterTransactionId: `t:${encounter.id}`, continuation: 'none', locationId: 'here', facts: FACTS, encounterCards: cards
        }, 1);
        withEveryOption(choiceId ? setManualEffectEncounterChoice(choiceId)(base) : base).forEach(draft => {
          const text = visibleText(draft);
          if (seen.has(text)) return;
          seen.add(text);
          untranslated(text).forEach(line => {
            if (!leaks.has(line)) leaks.set(line, `${encounter.id}/${choiceId}`);
          });
        });
      }));
    });
    expect([...leaks].map(([line, where]) => `${where}: ${line}`)).toEqual([]);
  }, 60_000);

  it('never shows an untranslated sentence for an ailment, companion, or service result', () => {
    const leaks = new Map<string, string>();
    PRINTED_EFFECT_REGISTRY.filter(effect => effect.ownerType !== 'encounter').forEach(row => {
      row.supportedTriggers.filter(trigger => row.manualResolutionByTrigger[trigger] || row.manualResolution).forEach(trigger => {
        const base = createManualEffectDraft(row, trigger, { continuation: 'none' }, 1);
        withEveryOption(base).forEach(draft => untranslated(visibleText(draft)).forEach(line => {
          if (!leaks.has(line)) leaks.set(line, `${row.ownerId}/${trigger}`);
        }));
      });
    });
    expect([...leaks].map(([line, where]) => `${where}: ${line}`)).toEqual([]);
  });
});
