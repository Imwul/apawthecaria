import { describe, expect, it } from 'vitest';
import { appFunction, appSource, partOf } from './appFunctionTestkit';

describe('player prose persistence boundaries', () => {
  it('keeps encounter, treatment, Journey, and manual Journal prose raw after nonblank validation', () => {
    // Travel, social and foraging scenes, and a familiar's trip, all keep the words exactly as written.
    expect(appSource.match(/text: note\.trim\(\) \? note : outcome/g)!.length).toBeGreaterThanOrEqual(4);
    expect(appSource).not.toContain('text: note.trim(),');
    // The words left with a Remedy wait as written, blank ones stay the app's own.
    const kept = (text: string) => {
      let state = { pendingTreatmentReward: { journalText: '', journalAuthorship: 'system' } };
      appFunction<(note: string) => void>('keepRemedyNote', { updateState: (recipe: (s: typeof state) => typeof state) => { state = recipe(state); } })(text);
      return state.pendingTreatmentReward;
    };
    expect(kept('  고마워.\n\n또 봐  ')).toEqual({ journalText: '  고마워.\n\n또 봐  ', journalAuthorship: 'player' });
    expect(kept('   ').journalAuthorship).toBe('system');
    expect(partOf('settleTreatment')).toContain('text: note.trim() ? [note,');
    expect(appSource).toContain('text: journeyReason,');
    expect(appSource).toContain('playerMemory: journeyReason,');
    expect(appSource).toContain('text: journeyStartReflection,');
    expect(appSource).toContain('text: memoir,');
    expect(appSource).toContain('title: newTitle,');
    expect(appSource).toContain('text: newText,');
    expect(appSource).toContain('semantic: createPlayerMemorySemantic(newText),');

    expect(appSource).not.toContain('const resolvedJournalNote = note.trim();');
    expect(appSource).not.toContain('text: memoir.trim(),');
    expect(appSource).not.toContain('title: newTitle.trim(),');
    expect(appSource).not.toContain('semantic: createPlayerMemorySemantic(newText.trim()),');
  });

  it('keeps Character and Patient narrative fields raw in canonical state', () => {
    expect(appSource).toContain('originJournal: draft.originJournal,');
    expect(appSource).toContain('familiarJournal: draft.familiarJournal,');
    expect(appSource).toContain('relationshipJournal: draft.relationshipJournal,');
    expect(appSource).toContain('mementoNote: draft.mementoNote');
    expect(partOf('welcomePatient')).toContain('initialRememberedNote: draft.initialNote,');
    expect(partOf('finishArrival')).not.toMatch(/patientInitialNoteDraft\.trim/);
    expect(appSource).toContain('clearCharacterJournalSource(s.bio, id)');
    expect(appSource).toContain('mergeCharacterJournals(remainingJournals, bio)');
  });
});
