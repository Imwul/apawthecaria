import { describe, expect, it } from 'vitest';
import { collectMoveCosts, resolveTravelEngine } from './rules/travelEngine';
import type { TravelGraphNode } from './rules/gameplay';
import { chaseAfterMove, groupStops, legWords, roadPreviews, roadStops, routeCost, secondCard, soarStops, travelStory, walkOn, withLegs, type RoadGraph, type RoadRules } from './roadAhead';

type Leg = [string, string, 'path' | 'river' | 'waterway'];
const node = (id: string, region: TravelGraphNode['region'] = 'Forest', locationType: TravelGraphNode['locationType'] = 'Wilds'): TravelGraphNode => ({ id, name: id, region, locationType, edges: [] });
const mapOf = (nodes: TravelGraphNode[], legs: Leg[]): RoadGraph => {
  const graph = Object.fromEntries(nodes.map(row => [row.id, { ...row, edges: [...row.edges] }]));
  legs.forEach(([a, b, kind]) => { graph[a].edges.push({ to: b, kind }); graph[b].edges.push({ to: a, kind }); });
  return graph;
};
const rules = (more: Partial<RoadRules> = {}): RoadRules => ({
  speed: 3, waterwaySpan: 1, freePaths: [], canStopInLoch: false, soaks: [], closed: () => null, closedLeg: () => false, ...more
});
// home - wood - town - far - goal, and a short swim home ~ loch ~ town
const graph = mapOf(
  [node('home'), node('wood'), node('town', 'Meadow', 'Settlement'), node('far'), node('goal', 'Forest', 'City'), node('loch', 'Loch')],
  [['home', 'wood', 'path'], ['wood', 'town', 'path'], ['town', 'far', 'path'], ['far', 'goal', 'path'], ['home', 'loch', 'waterway'], ['loch', 'town', 'river']]
);

describe('today\'s road', () => {
  it('offers every place within Speed, once, and only passes over open water', () => {
    const { stops, passing, here } = roadStops(graph, 'home', rules(), 'goal');
    expect(stops.map(stop => stop.id).sort()).toEqual(['far', 'town', 'wood']);
    expect(passing).toEqual(['loch']);
    expect(here).toBe(4);
    expect(stops.find(stop => stop.id === 'far')?.toGoal).toBe(1);
    expect(roadStops(graph, 'home', rules({ canStopInLoch: true }), 'goal').passing).toEqual([]);
  });

  it('keeps to dry land when something would be ruined and the way is short enough', () => {
    const wet = rules({ soaks: ['꿀풀'] });
    expect(roadStops(graph, 'home', wet, 'goal').stops.find(stop => stop.id === 'town')).toMatchObject({ route: ['home', 'wood', 'town'], soaks: false });
    const onlySwim = roadStops(graph, 'home', { ...wet, closed: id => id === 'wood' ? '격리' : null }, 'goal').stops;
    expect(onlySwim.find(stop => stop.id === 'town')).toMatchObject({ route: ['home', 'loch', 'town'], soaks: true });
  });

  it('neither ends at nor passes through a closed place or a lost road', () => {
    const shut = roadStops(graph, 'home', rules({ closed: id => id === 'town' ? '격리' : null }), 'goal');
    expect(shut.stops.map(stop => stop.id)).toEqual(['wood']);
    expect(shut.here).toBeNull();
    expect(roadStops(graph, 'home', rules({ closedLeg: (a, b) => [a, b].sort().join() === 'home,wood' }), 'goal').stops.find(stop => stop.id === 'town')?.route).toEqual(['home', 'loch', 'town']);
  });

  it('lists nothing the rules engine would turn down', () => {
    for (const more of [{}, { waterwaySpan: 3 }, { freePaths: ['town'] }, { speed: 1 }, { canStopInLoch: true }] as Partial<RoadRules>[]) {
      const mine = rules(more);
      for (const stop of roadStops(graph, 'home', mine, 'goal').stops) {
        const result = resolveTravelEngine({
          transactionId: 't', graph, destinationId: stop.id, destinationRegion: stop.region, destinationType: stop.locationType, route: stop.route,
          mode: 'move', card: { suit: '♥', value: 5 }, season: 'Spring', mustUseFullSpeed: false, canStopInLoch: mine.canStopInLoch,
          waterwaySpan: mine.waterwaySpan, freePathLocationIds: [...mine.freePaths],
          state: { currentLocationId: 'home', currentLocationName: 'home', currentRegion: 'Forest', currentLocationType: 'Wilds', baseSpeed: mine.speed, carry: 3,
            inventory: [], calendarDays: 0, visitedLocationIds: [], needsLocalHelp: false, canSoar: false, ridingWagon: false, experimentalContraption: false }
        });
        expect(result.messages.filter(line => /exceeds|connected|Loch/.test(line))).toEqual([]);
        expect(result.value?.movementCost ?? stop.cost).toBe(stop.cost);
      }
    }
  });

  it('counts a road exactly as the engine does', () => {
    for (const [waterwaySpan, freePaths] of [[1, []], [3, []], [2, ['loch']]] as Array<[number, string[]]>) {
      for (const [id, row] of collectMoveCosts(graph, 'home', waterwaySpan, 9, freePaths)) expect([id, routeCost(graph, row.route, { waterwaySpan, freePaths })]).toEqual([id, row.cost]);
    }
  });

  it('puts the places nearest the Destination first and repeats none', () => {
    const { stops, here } = roadStops(graph, 'town', rules({ speed: 2 }), 'goal');
    const groups = groupStops(stops, here, 'goal');
    expect(groups.ahead.map(stop => stop.id)).toEqual(['goal', 'far']);
    const all = [...groups.ahead, ...groups.towns, ...groups.others].map(stop => stop.id);
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBe(stops.length);
  });

  it('lets a ride end only where it goes', () => {
    expect(roadStops(graph, 'home', rules({ speed: 5, onlyRegion: 'Meadow' }), 'goal').stops.map(stop => stop.id)).toEqual(['town']);
  });

  it('marks on the map exactly the places it lists', () => {
    const previews = roadPreviews(graph, 'home', rules({ onlyRegion: 'Meadow' }));
    expect(Object.values(previews).filter(row => row.reason === 'legal').map(row => row.id)).toEqual(['town']);
    expect(previews.loch.reason).toBe('loch-locked');
  });
});

describe('one leg after another', () => {
  it('shows only steps that still fit, and why the walk cannot end here', () => {
    const start = walkOn(graph, 'home', rules({ speed: 2 }), []);
    expect(start.stay).toBe('start');
    expect(start.next.map(row => row.id)).toEqual(['wood', 'loch']);
    const swimming = walkOn(graph, 'home', rules({ speed: 2 }), ['loch']);
    expect(swimming.stay).toBe('loch');
    expect(walkOn(graph, 'home', rules({ speed: 2 }), ['loch', 'town'])).toMatchObject({ stay: 'ready', next: [], cost: 2 });
  });

  it('follows an older route only as far as the roads and Speed go', () => {
    expect(walkOn(graph, 'home', rules({ speed: 1 }), ['wood', 'town', 'goal']).route).toEqual(['home', 'wood']);
    expect(walkOn(graph, 'home', rules(), ['goal']).route).toEqual(['home']);
  });

  it('can add a road the map does not show', () => {
    const lone = { ...graph, isle: node('isle') };
    expect(walkOn(withLegs(lone, ['home', 'isle']), 'home', rules(), ['isle'])).toMatchObject({ route: ['home', 'isle'], stay: 'ready', cost: 1 });
    expect(lone.isle.edges).toEqual([]);
  });
});

it('flies anywhere open except to unknown ruins and barrows', () => {
  const sky = { ...graph, ruin: node('ruin', 'Titan', 'Titan Ruin') };
  const ids = (visited: string[]) => soarStops(sky, 'home', { closed: id => id === 'far' ? '금지' : null }, new Set(visited), 'goal', 1).map(stop => stop.id);
  expect(ids([])).toEqual(['wood', 'town', 'goal', 'loch']);
  expect(ids(['ruin'])).toContain('ruin');
});

it('tells the walk in the order it happened', () => {
  expect(legWords(graph, ['home', 'loch', 'town', 'far'])).toBe('물길 1, 강 1, 육로 1');
  expect(travelStory({ from: '집', to: '마을', through: ['숲'], mode: 'move', cost: 2, day: 3, days: 1, soaked: ['꿀풀'] })).toEqual([
    '집을(를) 떠나 숲을(를) 지나 마을에 닿았어요. 모두 2경로예요.', '하루가 지나 여정 3일째예요.', '물을 건너느라 꿀풀이(가) 젖어 못 쓰게 됐어요.'
  ]);
});

describe('whose card is drawn twice (p.15, p.42, p.58, p.71)', () => {
  const trip = { mode: 'move' as const, region: 'Loch' as const, town: false, ride: null, seasoned: false, charted: false, news: false, pondSkimmer: false };

  it('gives a second card for Travel Encounters only', () => {
    expect(secondCard({ ...trip, seasoned: true })).toEqual({ by: 'seasoned', must: true });
    for (const help of ['seasoned', 'charted', 'news', 'pondSkimmer']) {
      expect(secondCard({ ...trip, [help]: true })).not.toBeNull();
      expect(secondCard({ ...trip, [help]: true, town: true })).toBeNull();
    }
  });

  it('draws in the sky for a Soar into a town, where Regions say nothing', () => {
    const soar = { ...trip, mode: 'soar' as const, town: true };
    expect(secondCard({ ...soar, seasoned: true })?.by).toBe('seasoned');
    expect(secondCard({ ...soar, news: true })?.by).toBe('news');
    expect(secondCard({ ...soar, charted: true })).toBeNull();
    expect(secondCard({ ...soar, pondSkimmer: true })).toBeNull();
  });

  it('has nothing to redraw in a farmer’s wagon', () => {
    expect(secondCard({ ...trip, ride: 'hitch-a-ride', seasoned: true, news: true })).toBeNull();
  });
});

describe('a Behemoth on the trail (p.118)', () => {
  const chase = { headStart: 2 };

  it('counts every Path beyond the third as head start', () => {
    expect(chaseAfterMove(chase, { mode: 'move', paths: 5, city: false })).toEqual({ headStart: 4 });
    expect(chaseAfterMove(chase, { mode: 'move', paths: 3, city: false })).toEqual(chase);
  });

  it('is over in a City', () => {
    expect(chaseAfterMove(chase, { mode: 'move', paths: 3, city: true })).toBeNull();
    expect(chaseAfterMove(null, { mode: 'move', paths: 5, city: false })).toBeNull();
  });

  it('leaves the head start alone on a shorter walk, which the book judges by itself', () => {
    expect(chaseAfterMove(chase, { mode: 'move', paths: 1, city: false })).toEqual(chase);
  });
});
