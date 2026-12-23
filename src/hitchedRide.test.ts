import { describe, expect, it } from 'vitest';
import { appFunction, partOf } from './appFunctionTestkit';
import { roadStops, type RoadGraph, type RoadRules } from './roadAhead';
import { refundHitchedRide, type ServiceRuntimeState } from './rules/serviceEngine';

/** p.59: "For your next Move, travel up to 5 Paths. You must end in a Meadow Location." */
const node = (id: string, region: string, ...to: string[]): RoadGraph[string] => ({ id, name: id, region, locationType: 'Wilds', edges: to.map(at => ({ to: at, kind: 'path' })) } as unknown as RoadGraph[string]);
const graph: RoadGraph = { here: node('here', 'Forest', 'wood'), wood: node('wood', 'Forest', 'here', 'field'), field: node('field', 'Meadow', 'wood') };
const meadows = (rules: Partial<RoadRules> = {}) => appFunction<(s: object) => Array<{ id: string }>>('hitchMeadowsOf', {
  resolveCurrentMapLocationKey: () => 'here', roadGraphOf: () => graph, roadStops,
  roadRulesOf: () => ({ speed: 1, waterwaySpan: 1, freePaths: [], canStopInLoch: false, soaks: [], closed: () => null, closedLeg: () => false, ...rules })
})({}).map(row => row.id);

const riding = (targetIds: string[] = []) => ({
  trinkets: 3, pendingServices: [{ transactionId: 'ride', serviceId: 'hitch-a-ride', status: 'pending-move', targetIds }], appliedTransactionIds: ['ride'], journalEvents: []
}) as unknown as ServiceRuntimeState;

describe('p.59 Hitch a Ride with no Meadow in reach', () => {
  it('counts only Meadows today\'s roads really lead to, five Paths out whatever is carried', () => {
    expect(meadows()).toEqual(['field']);
    expect(meadows({ closed: (id: string) => id === 'wood' ? '막힌 곳' : null } as Partial<RoadRules>)).toEqual([]);
  });

  it('is refused before anything is paid', () => {
    expect(partOf('marketPage')).toMatch(/hitchMeadowsOf\(state\)\.length === 0 \? '5경로 안에 갈 수 있는 초원이 없어요'/);
  });

  it('gives back what was paid, once, and lets the player walk again', () => {
    const back = refundHitchedRide({ transactionId: 'back', state: riding(), discount: 0 });
    expect(back.value).toMatchObject({ trinkets: 5, pendingServices: [{ status: 'completed' }] });
    expect(back.value!.journalEvents[0].text).toContain('장신구 2개를 돌려');
    expect(refundHitchedRide({ transactionId: 'back', state: back.value!, discount: 0 }).value).toBeNull();
    expect(refundHitchedRide({ transactionId: 'again', state: back.value!, discount: 0 }).value).toBeNull();
    expect(refundHitchedRide({ transactionId: 'back', state: riding(), discount: 1 }).value).toMatchObject({ trinkets: 4 });
  });
});
