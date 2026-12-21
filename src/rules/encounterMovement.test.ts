import { describe, expect, it } from 'vitest';
import { encounterMovementCandidates, type EncounterMovementGraph } from './encounterMovement';

const node = (id: string, x: number, y: number, edges: string[], extra: { region?: string; locationType?: string; kind?: string } = {}) => ({
  id, x, y, region: extra.region || 'Forest', locationType: extra.locationType || 'Wild',
  edges: edges.map(to => ({ to, kind: extra.kind || 'path' }))
});

// a — b — c — d(settlement), with a mountain spur off b.
const graph: EncounterMovementGraph = {
  a: node('a', 0, 0, ['b']),
  b: node('b', 10, 0, ['a', 'c', 'peak'], { region: 'Loch' }),
  c: node('c', 20, 0, ['b', 'd'], { region: 'Loch' }),
  d: node('d', 30, 0, ['c'], { locationType: 'Settlement' }),
  peak: node('peak', 10, 10, ['b'], { region: 'Mountain' })
};

describe('encounter movement candidates', () => {
  it('counts exact paths and goes as far as a dead end allows', () => {
    expect(encounterMovementCandidates({ mode: 'paths', min: 2, max: 2 }, { graph, currentId: 'b' })).toEqual(['d']);
    expect(encounterMovementCandidates({ mode: 'paths', min: 2, max: 2 }, { graph, currentId: 'a' }).sort()).toEqual(['c', 'peak']);
    expect(encounterMovementCandidates({ mode: 'paths', min: 5, max: 5 }, { graph, currentId: 'a' })).toEqual(['d']);
  });

  it('turns back along the route just travelled, not to any neighbour', () => {
    expect(encounterMovementCandidates({ mode: 'back', paths: 1 }, { graph, currentId: 'c', route: ['a', 'b', 'c'] })).toEqual(['b']);
    expect(encounterMovementCandidates({ mode: 'back', paths: 1 }, { graph, currentId: 'c' }).sort()).toEqual(['b', 'd']);
  });

  it('finds the nearest Settlement and the nearest dry land', () => {
    expect(encounterMovementCandidates({ mode: 'nearest', place: 'settlement' }, { graph, currentId: 'b' })).toEqual(['d']);
    expect(encounterMovementCandidates({ mode: 'nearest', place: 'settlement' }, { graph, currentId: 'd' })).toEqual(['d']);
    expect(encounterMovementCandidates({ mode: 'nearest', place: 'land' }, { graph, currentId: 'b' }).sort()).toEqual(['a', 'peak']);
  });

  it('re-plans a Move without the last two Paths it used', () => {
    // a—b—c was travelled: both Paths are closed, so nothing but the start is left.
    expect(encounterMovementCandidates({ mode: 'replan', avoidLast: 2 }, { graph, currentId: 'c', route: ['a', 'b', 'c'] })).toEqual(['a']);
    // Only c—d and b—c are closed for the longer Move; the mountain spur is still open.
    expect(encounterMovementCandidates({ mode: 'replan', avoidLast: 2 }, { graph, currentId: 'd', route: ['a', 'b', 'c', 'd'] })).toEqual(['peak', 'b']);
  });

  it('drops a wounded flyer at the middle of a straight Flightpath', () => {
    expect(['b', 'c']).toContain(encounterMovementCandidates({ mode: 'flight', part: 'halfway' }, { graph, currentId: 'd', route: ['a', 'd'] })[0]);
  });
});
