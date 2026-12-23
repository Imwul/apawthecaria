// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { appFunction, partOf } from './appFunctionTestkit';

const appSource = readFileSync(fileURLToPath(new URL('./App.tsx', import.meta.url)), 'utf8');
const migrationSource = readFileSync(fileURLToPath(new URL('./rules/migrations.ts', import.meta.url)), 'utf8');
const travelP0ResolverSource = appSource.slice(
  appSource.indexOf('const resolveTravelP0Patch = async'),
  appSource.indexOf('const prepareTravelEncounter = async')
);

describe('high-risk Travel encounter application wiring', () => {
  it('routes all six printed encounters through their typed resolvers', () => {
    expect(travelP0ResolverSource).toContain("encounter.id === 'travel-loch-a-2'");
    expect(travelP0ResolverSource).toContain('resolveWashedAway({');
    expect(travelP0ResolverSource).toContain("encounter.id === 'travel-loch-m-spring'");
    expect(travelP0ResolverSource).toContain('resolveChoppyWaters({');
    expect(travelP0ResolverSource).toContain("encounter.id === 'travel-loch-j-summer'");
    expect(travelP0ResolverSource).toContain('resolvePirateCombat({');
    expect(travelP0ResolverSource).toContain("encounter.id === 'travel-loch-m-summer'");
    expect(travelP0ResolverSource).toContain('resolveViciousMurk({');
    expect(travelP0ResolverSource).toContain("encounter.id === 'travel-soar-5-6'");
    expect(travelP0ResolverSource).toContain('resolveUnbuckled({');
    expect(travelP0ResolverSource).toContain("encounter.id === 'travel-titan-m'");
    expect(travelP0ResolverSource).toContain('resolveElectricianRepair({');
    expect(appSource).toContain('await resolveTravelP0Patch({ encounter, choiceId: selectedChoiceId, pending, secondaryCards })');
  });

  it('uses exact Move context for backtracking/flight and preserves the printed Crossbow card count', () => {
    expect(appSource).toContain('pending.moveRouteLocationIds?.at(-2) || pending.originLocationId');
    expect(appSource).toContain('const route = (pending.moveRouteLocationIds || []).filter');
    expect(appSource).toContain('toolIds: encounterOutcomeFactsFor(state).toolIds');
    expect(appSource).toContain("encounter.id !== 'travel-loch-j-summer'");
  });

  it('persists world effects and enforces them in Move, Forage, and season transitions', () => {
    const closed = appFunction<(s: unknown, id: string) => string | null>('placeClosedReason', {
      isDuchyOfDeerLocationBlocked: () => false, isSettlementQuarantined: () => false, isLocationBanned: () => false, isLocationRemoved: () => false,
      isTravelEncounterLocationBlocked: (world: string[], id: string, _season: string, use: string) => use === 'move-through' && world.includes(id)
    });
    expect(closed({ travelEncounterWorld: ['mire'] }, 'mire')).toContain('녹조');
    expect(closed({ travelEncounterWorld: ['mire'] }, 'wood')).toBeNull();
    // The page leaves such places out, and the Move itself refuses them too.
    expect(partOf('roadRulesOf')).toContain('closed: id => placeClosedReason(s, id)');
    expect(partOf('executeCanonicalTravelMoveTransaction')).toContain('route.slice(1).some(id => rules.closed(id))');
    expect(appSource).toContain("isTravelEncounterLocationBlocked(s.travelEncounterWorld, here, s.currentSeason, 'forage')");
    expect(appSource).toContain('settleTravelEncounterSeason(s.travelEncounterWorld, nextSeason)');
    expect(appSource).toContain('travelEncounterWorld: normalizeTravelEncounterWorldState(s.travelEncounterWorld)');
    expect(migrationSource).toContain('travelEncounterWorld: normalizeTravelEncounterWorldState(withMetadata.travelEncounterWorld)');
  });

  it('continues Pi-rats Parley as a persisted Patient and handles Taken Prisoner through the season ledger', () => {
    expect(appSource).toContain("rewardMode: 'reputation-as-trinkets'");
    expect(appSource).toContain("failureOutcome: 'taken-prisoner'");
    expect(appSource).toContain('applyTravelEncounterForcedSeasonRest(');
    expect(appSource).toContain('resolveSeason({');
  });

  it('recovers Unbuckled goods atomically and resumes the original Encounter/Timer checkpoint', () => {
    const search = appSource.slice(appSource.indexOf('const executeForageDraw = async'), appSource.indexOf('const handleScroungeForage'));
    expect(search).toContain("cache.status !== 'available' || cache.locationId !== currentLocationId");
    expect(search).toContain('const recovered = recoverUnbuckledCache({');
    // One write puts the goods in the Bag, empties the cache and leaves the Encounter waiting.
    const write = search.slice(search.indexOf('updateState((s: GameState) => s.travelEncounterWorld.unbuckledCaches.some('));
    expect(write).toMatch(/^[\s\S]*?bag: fromEngineInventory\([\s\S]*?chosen\.recovered\.cache[\s\S]*?phase: 'encounter'[\s\S]*?kind: 'unbuckled-cache'[\s\S]*?: s\);/);
    // After a reload the window tells it again from the save.
    expect(appSource).toContain('pending.specialAcquisition ? [pending.specialAcquisition.label]');
  });

  it('honours encounter protection without deleting neutral player choices', () => {
    expect(appSource).toContain("result.value.branch !== 'desired-direction'");
    expect(travelP0ResolverSource.match(/negativeProtection/g)!.length).toBeGreaterThan(6);
    expect(travelP0ResolverSource).toContain('protectedResult()');
  });
});
