import { appFunction } from '../appFunctionTestkit';
import { describe, expect, it } from 'vitest';
import { MARKER_NODES } from './markerGraph';
import { isWholeRoadMap, roadBetween, roadLines } from './roadMap';

const nodes = { a: { neighbors: ['b'] }, b: { neighbors: ['a', 'c'] }, c: { neighbors: ['b', 'gone'] }, alone: { neighbors: [] } };

describe('the roads of a campaign', () => {
  it('takes a map with a road for most places as the whole map, and a few drawn lines as additions', () => {
    expect(isWholeRoadMap([])).toBe(false);
    expect(isWholeRoadMap(Array(12).fill(0))).toBe(false);
    expect(isWholeRoadMap(Array(Math.ceil(MARKER_NODES.length / 2)).fill(0))).toBe(true);
  });

  it('draws each road once and only between places that exist', () => {
    expect(roadLines(nodes)).toEqual([{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }]);
  });

  it('finds the way along the roads and none where no road leads', () => {
    expect(roadBetween(nodes, 'a', 'c')).toEqual(['a', 'b', 'c']);
    expect(roadBetween(nodes, 'a', 'a')).toEqual(['a']);
    expect(roadBetween(nodes, 'a', 'alone')).toEqual([]);
  });

  it('walks only the drawn lines once the campaign carries the whole map, and the printed roads until then', () => {
    type Node = { label: string; x: number; y: number; neighbors: string[] };
    const printed: Record<string, Node> = {
      a: { label: 'A', x: 1, y: 1, neighbors: ['b', 'c'] }, b: { label: 'B', x: 2, y: 2, neighbors: ['a'] }, c: { label: 'C', x: 3, y: 3, neighbors: ['a'] }
    };
    const build = (whole: boolean) => appFunction<(locations: unknown[], edges: unknown[]) => Record<string, Node>>('buildMapGraphNodes', {
      MAP_GRAPH_NODES: printed, MARKER_BY_ID: new Map(), loadPlayerMarkers: () => [], REVIEWED_MAP_LOCATION_BY_ID: new Map(),
      mapLabelOrPlaceholder: (_id: string, label: string) => label, isWholeRoadMap: () => whole
    })([{ id: 'd', label: 'D', x: 4, y: 4, neighbors: ['a'] }], [{ id: 'e', from: 'b', to: 'c' }]);
    // The line read off the print from A to C, and the stale neighbour D kept, are not on the whole map.
    expect(roadLines(build(true))).toEqual([{ from: 'b', to: 'c' }]);
    expect(roadLines(build(false))).toEqual([{ from: 'a', to: 'b' }, { from: 'a', to: 'c' }, { from: 'a', to: 'd' }, { from: 'b', to: 'c' }]);
  });
});
