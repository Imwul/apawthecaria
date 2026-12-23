// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const appSource = readFileSync(fileURLToPath(new URL('./App.tsx', import.meta.url)), 'utf8');

describe('manual effect commit integrity', () => {
  it('re-scopes a reloaded draft after merging saved values so context owns the printed branch', () => {
    const start = appSource.indexOf('const refreshManualDraftFromRegistry');
    const end = appSource.indexOf('\n\nconst encounterChoiceSlug', start);
    const refreshSource = appSource.slice(start, end);

    expect(refreshSource).toContain('return scopeManualEffectDraftForEncounterChoice({');
    expect(refreshSource).toContain("inputValues: { ...canonical.inputValues, ...savedInputValues }");
    expect(refreshSource).toContain('}, draft.updatedAt);');
  });

  it('previews and commits through the same step, and resolves again against the latest state on commit', () => {
    const start = appSource.indexOf('const settleManualEffect = (');
    const settleSource = appSource.slice(start, appSource.indexOf('\n};\n', start));
    const prepareStart = appSource.indexOf('const prepareScene = (');
    const prepareSource = appSource.slice(prepareStart, appSource.indexOf('\n};\n', prepareStart));

    expect(settleSource).toContain('resolveManualEffectAgainstGameState(s, withSettledMovement(s, currentDraft), transaction, false)');
    expect(settleSource).toContain('if (!commit.resolution.value) return { next: s');
    // A result that was already written, here or in another tab, is never written twice.
    expect(settleSource).toContain('s.manualEffectRecords.some(record => record.effectId === currentDraft.effectId)');
    expect(settleSource).not.toMatch(/\bstate\./);
    expect(prepareSource).toContain('const { next, problem } = input.apply(base, draft');
    expect(prepareSource).toContain('input.save(s => input.apply(s, draft, note, story).next)');
  });

  it('keeps the player’s memory and what the app saw happen apart', () => {
    const start = appSource.indexOf('const withSceneRecord = (');
    const source = appSource.slice(start, appSource.indexOf('\n});\n', start));
    expect(source).toContain('journalNote: note,');
    expect(source).toContain("resultSummary: story.join('\\n')");
  });

  it('auto-opens only fresh manual drafts while leaving deferred drafts for explicit resume', () => {
    const enqueueStart = appSource.indexOf('const enqueueManualDrafts');
    const enqueueEnd = appSource.indexOf('\n\nconst appendEngineJournals', enqueueStart);
    const enqueueSource = appSource.slice(enqueueStart, enqueueEnd);
    const resolveStart = appSource.indexOf('const settleManualEffect = (');
    const resolveSource = appSource.slice(resolveStart, appSource.indexOf('\n};\n', resolveStart));

    expect(enqueueSource).toContain('open ? selectAutoOpenManualDraft(queue) : null');
    expect(enqueueSource).toContain('actionableManualEffectDrafts(state.manualEffectQueue)');
    expect(enqueueSource).toContain('manualEffectDraftNeedsPlayerResolution(state.pendingManualEffect)');
    expect(enqueueSource).not.toContain('open ? queue[0]');
    expect(resolveSource).toContain('selectAutoOpenManualDraft(queue)');
    expect(resolveSource).not.toContain('pendingManualEffect: queue[0]');
  });

  it('drops already-selected narrative-only Encounter drafts during save migration', () => {
    const migrationStart = appSource.indexOf('const migrateState');
    const migrationEnd = appSource.indexOf('\n\nconst migrateCampaignSave', migrationStart);
    const migrationSource = appSource.slice(migrationStart, migrationEnd);

    expect(migrationSource).toContain('const refreshedManualEffectQueue = actionableManualEffectDrafts(');
    expect(migrationSource).toContain('manualEffectDraftNeedsPlayerResolution(refreshedPendingManualEffect)');
    expect(migrationSource).toContain('manualEffectQueue: refreshedManualEffectQueue');
  });

  it('projects Bags and pending follow-ups from the state supplied at resolution time', () => {
    const start = appSource.indexOf('const resolveManualEffectAgainstGameState');
    const end = appSource.indexOf('\n\nconst toMobilityRuntime', start);
    const helperSource = appSource.slice(start, end);

    expect(helperSource).toContain('inventory: toEngineInventory(s.bag)');
    expect(helperSource).toContain('pendingFollowUps: s.pendingManualFollowUps');
    expect(helperSource).toContain('appliedTransactionIds: s.appliedTransactionIds');
    expect(helperSource).not.toContain('inventory: toEngineInventory(state.bag)');
  });

  it('commits a follow-up against the latest Bags and Companion state before marking it resolved', () => {
    const start = appSource.indexOf('const handleCompleteManualFollowUp');
    const end = appSource.indexOf('\n\n  const finishForageEncounter', start);
    const followUpSource = appSource.slice(start, end);
    const updaterStart = followUpSource.indexOf('updateState(s => {');
    const updaterSource = followUpSource.slice(updaterStart);

    expect(followUpSource).toContain('resolveManualFollowUpTransaction({');
    expect(updaterSource).toContain('inventory: toEngineInventory(s.bag)');
    expect(updaterSource).toContain('companions: s.companionStates');
    expect(updaterSource).toContain('pendingFollowUps: s.pendingManualFollowUps');
    expect(updaterSource).toContain('bag: fromEngineInventory(outcome.value.nextState.inventory, s.bag)');
    expect(updaterSource).toContain('companionStates: outcome.value.nextState.companions');
    expect(updaterSource).not.toContain("status: 'resolved' as const");
  });

  it('requires the printed Cocoon hatch condition and carries it through preview and commit', () => {
    const start = appSource.indexOf('const handleCompleteManualFollowUp');
    const end = appSource.indexOf('\n\n  const finishForageEncounter', start);
    const followUpSource = appSource.slice(start, end);

    expect(followUpSource).toContain("followUp.kind === 'cocoon-hatch'");
    expect(followUpSource).toContain("'travelled-10-paths'");
    expect(followUpSource).toContain("'journey-ended'");
    expect(followUpSource.match(/eligibilityEvidence,/g)).toHaveLength(2);
  });
});
