// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as ts from 'typescript';
import { partOf } from './appFunctionTestkit';

const appSource = readFileSync(fileURLToPath(new URL('./App.tsx', import.meta.url)), 'utf8');
const migrationSource = readFileSync(fileURLToPath(new URL('./rules/migrations.ts', import.meta.url)), 'utf8');
const barterSource = readFileSync(fileURLToPath(new URL('./rules/barterEngine.ts', import.meta.url)), 'utf8');

/** Runs a function as the app defines it, with everything it reaches for handed in. */
const appFunction = <T>(name: string, bindings: Record<string, unknown>): T => {
  const syntax = ts.createSourceFile('App.tsx', appSource, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let initializer: ts.Expression | undefined;
  const find = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name) initializer = node.initializer;
    else ts.forEachChild(node, find);
  };
  find(syntax);
  if (!initializer) throw new Error(`${name} was not found in the app`);
  const javascript = ts.transpileModule(`const result = ${initializer.getText(syntax)};`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None }
  }).outputText;
  return new Function(...Object.keys(bindings), `${javascript}\nreturn result;`)(...Object.values(bindings)) as T;
};

describe('Encounter persistent-condition shell wiring', () => {
  it('applies and consumes permanent Howl losses exactly at manual commit', () => {
    expect(appSource).toContain('consumePermanentEncounterStatDeltas(outcome.nextState.conditions)');
    expect(appSource).toContain('manualConditions: permanentEncounterStats.conditions');
    expect(appSource).toContain('speed: Math.max(0, s.bio.speed + permanentEncounterStats.delta.speed)');
    expect(appSource).toContain('carry: Math.max(0, s.bio.carry + permanentEncounterStats.delta.carry)');
  });

  it('enforces location restrictions and clears move-duration conditions', () => {
    expect(appSource).toContain('consumeEncounterConditionsOnMove(');
    const forageHere = appFunction<(state: object) => string>('forageHereBlockReason', {
      resolveCurrentMapLocationKey: () => 'forest-1',
      isDuchyOfDeerLocationBlocked: (conditions: string[], here: string) => conditions.includes(`deer:${here}`),
      isCurrentLocationForageBlocked: (conditions: string[]) => conditions.includes('blocked'),
      isTravelEncounterLocationBlocked: () => false
    });
    const wilds = { currentLocationType: 'Wilds' };
    expect(forageHere({ ...wilds, manualConditions: [] })).toBe('');
    for (const condition of ['deer:forest-1', 'blocked', 'gas-leak-rush:forest-1']) {
      expect(forageHere({ ...wilds, manualConditions: [condition] }), condition).not.toBe('');
    }
    expect(forageHere({ ...wilds, manualConditions: ['deer:elsewhere', 'gas-leak-rush:elsewhere'] })).toBe('');
    expect(forageHere({ currentLocationType: 'City', manualConditions: [] })).not.toBe('');
    expect(appSource).toContain('consumeNextForageRangeCondition(');
    const exclusion = appFunction<(state: object, relation: string) => (reagentId: string) => boolean>('forageExclusionOf', {
      ailmentForageExclusion: () => () => false, resolveCurrentMapLocationKey: () => 'loch-1',
      areFishUnavailableUntilMove: () => true, isBigOrSmallFishReagent: (id: string) => id === 'fish'
    });
    expect(exclusion({}, 'current')('fish')).toBe(true);
    expect(exclusion({}, 'current')('nettles')).toBe(false);
    expect(exclusion({}, 'adjacent')('fish')).toBe(false);
  });

  it('applies active Lodge/Titan FP rewards when an Encounter completes', () => {
    expect(appSource.match(/applyEncounterCompletionForagingPoints\(/g)?.length).toBe(3);
    expect(appSource).toContain('encounterCompletionForagingPointBonus(s.manualConditions || [], locationId)');
    expect(appSource).toContain('newlyActivatedEncounterBonus');
    expect(appSource).toContain('encounterCompletionForagingPointBonus(outcome.nextState.conditions, encounterLocationId)');
  });

  it('consumes the optional Titan redraw and Lodge one-Barter exception in their actual workflows', () => {
    expect(appSource).toContain("consumeTitanEncounterRedraw(state.manualConditions || [], currentLocationId)");
    expect(appSource).toContain("{ value: 'redraw', label: '카드 새로 뽑기");
    expect(appSource).toContain('consumeLodgeBarterStepTwoSkip(');
    expect(appSource).toContain('resolveBarterSkipSocialEncounter({');
    expect(barterSource).toContain("status: 'awaiting-second-card'");
    // The invitation is used up by this very trade, and the player is told why no one was met on the street.
    expect(partOf('startBarter')).toMatch(/lodgeTrade\.active[\s\S]*manualConditions: consumeLodgeBarterStepTwoSkip\([\s\S]*barter\.street\(transactionId, '비버가 초대해 준 덕에/);
    expect(migrationSource).toContain('const socialStepSkipped = value.socialStepSkipped === true;');
    expect(migrationSource).toContain("status === 'awaiting-second-card' && !socialStepSkipped");
  });

  it('moves Tobogganing to the validated map node without starting a normal Move', () => {
    expect(appSource).toContain("draft.ownerId !== 'travel-mountain-j-winter'");
    expect(appSource).toContain('validateTobogganMovement(');
    // Every printed movement now lands through one checked path.
    expect(appSource).toContain('currentMapLocationId: movement.targetId');
    expect(appSource).toContain("draft.actionTemplates.filter(action => action.kind === 'record-movement').forEach(action => {");
  });

  it('round-trips printed Barter value and expires Fresh Clams on every Mark Day path', () => {
    expect(appSource).toContain('barterValue: item.barterValue');
    expect(appSource).toContain('applyCalendarAdvanceWithEncounterExpiry');
    expect(appSource).toContain('spoilFreshClamsOnMarkedDay(');
    expect(appSource).not.toMatch(/\.\.\.applyCalendarAdvance\(/);
  });
});
