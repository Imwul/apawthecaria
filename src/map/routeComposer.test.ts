import { describe, expect, it } from 'vitest';
import {
  canChooseRouteEdgeKind,
  confirmedRouteSummariesFrom,
  glyphKindFromLocation,
  nearestTerrain,
  normalizeRouteDraft,
  stopFromPlace,
  terrainFromRegion,
  type RouteStop
} from './routeComposer';

const stop = (id: string, patch: Partial<RouteStop> = {}): RouteStop => ({
  id,
  name: id,
  kind: 'Wilds',
  terrain: 'Forest',
  hasClinic: false,
  x: 10,
  y: 10,
  ...patch
});

describe('a road kept in the save', () => {
  it('repairs malformed persisted drafts without inventing connector counts', () => {
    const restored = normalizeRouteDraft({
      stops: [
        stop('origin'),
        { ...stop('lake'), terrain: 'Loch', x: 500 },
        null,
        { name: 'missing id' }
      ],
      edgeKinds: ['waterway', 'bogus', 'river']
    });
    expect(restored.stops.map(row => row.id)).toEqual(['origin', 'lake']);
    expect(restored.stops[1].x).toBe(100);
    expect(restored.edgeKinds).toEqual(['waterway']);
  });

  it('repairs a persisted self-loop without dropping a later retrace', () => {
    const restored = normalizeRouteDraft({
      stops: [stop('a'), stop('b'), stop('b'), stop('c'), stop('b')],
      edgeKinds: ['path', 'river', 'path', 'river']
    });
    expect(restored.stops.map(row => row.id)).toEqual(['a', 'b', 'c', 'b']);
    expect(restored.edgeKinds).toEqual(['path', 'path', 'river']);
  });

  it('round-trips a 20-place mixed road including a legitimate retrace', () => {
    const stops = Array.from({ length: 20 }, (_, index) => stop(index === 19 ? 'n3' : `n${index}`, { terrain: index % 4 === 0 ? 'Loch' : 'Forest' }));
    const draft = { stops, edgeKinds: stops.slice(1).map((_, index) => (index + 1) % 3 === 0 ? 'river' as const : 'path' as const) };
    expect(normalizeRouteDraft(JSON.parse(JSON.stringify(draft)))).toEqual(draft);
  });
});

describe('player-confirmed route distances', () => {
  const edges = [
    { from: 'origin', to: 'a', kind: 'path' as const },
    { from: 'a', to: 'b', kind: 'river' as const },
    { from: 'b', to: 'target', kind: 'waterway' as const },
    { from: 'origin', to: 'detour' },
    { from: 'detour', to: 'long-1' },
    { from: 'long-1', to: 'long-2' },
    { from: 'long-2', to: 'target' }
  ];

  it('finds the bidirectional minimum using only saved connections', () => {
    expect(confirmedRouteSummariesFrom(edges, 'origin').get('target')?.distance).toBe(3);
    expect(confirmedRouteSummariesFrom(edges, 'target').get('origin')?.distance).toBe(3);
    expect(confirmedRouteSummariesFrom(edges, 'origin').has('missing')).toBe(false);
  });

  it('keeps land, river, and waterway counts on the minimum route', () => {
    expect(confirmedRouteSummariesFrom(edges, 'origin').get('target')).toEqual({
      distance: 3,
      nodeIds: ['origin', 'a', 'b', 'target'],
      edgeKinds: ['path', 'river', 'waterway'],
      landCount: 1,
      riverCount: 1,
      waterwayCount: 1
    });
    expect(confirmedRouteSummariesFrom(edges, 'target').get('origin')).toMatchObject({
      distance: 3,
      landCount: 1,
      riverCount: 1,
      waterwayCount: 1
    });
  });
});

describe('map-key appearance', () => {
  it('reads clinic, city, ruin, and the five terrain colours from place data', () => {
    expect(glyphKindFromLocation({ hasClinic: true, locationType: 'Settlement' })).toBe('Clinic');
    expect(glyphKindFromLocation({ kind: 'city' })).toBe('City');
    expect(glyphKindFromLocation({ locationType: 'Titan Ruin' })).toBe('Ruin');
    expect(terrainFromRegion('Bog')).toBe('Bog');
    expect(terrainFromRegion('Titan')).toBe(null);
    expect(nearestTerrain(10, 10, [
      { x: 80, y: 80, region: 'Mountain' },
      { x: 12, y: 11, region: 'Meadow' }
    ])).toBe('Meadow');
  });

  it('copies a clicked place into a stop the player can later edit', () => {
    expect(stopFromPlace({
      id: 'glasswall',
      name: 'Glasswall',
      x: 27,
      y: 69,
      region: 'Forest',
      kind: 'city',
      hasClinic: false
    })).toMatchObject({
      id: 'glasswall',
      kind: 'City',
      terrain: 'Forest'
    });
  });
});

it('lets the player draw a waterway only where a loch is touched', () => {
  expect(canChooseRouteEdgeKind('river', stop('a'), stop('b'))).toBe(true);
  expect(canChooseRouteEdgeKind('waterway', stop('a'), stop('b'))).toBe(false);
  expect(canChooseRouteEdgeKind('waterway', stop('a'), stop('lake', { terrain: 'Loch' }))).toBe(true);
});
