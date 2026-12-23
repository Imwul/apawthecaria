import type { TravelGraphNode } from './rules/gameplay';
import type { TravelRegion } from './rules/types';
import { collectMoveCosts, previewMoveStops, type MoveStopPreview } from './rules/travelEngine';

export type RoadGraph = Record<string, TravelGraphNode>;
type LegKind = TravelGraphNode['edges'][number]['kind'];

/** Everything about the traveller and the season that decides how far today's road goes. */
export interface RoadRules {
  speed: number;
  waterwaySpan: number;
  freePaths: readonly string[];
  canStopInLoch: boolean;
  /** What swimming would ruin; empty when the Bag stays dry. */
  soaks: readonly string[];
  /** Why this place may be neither entered nor passed. */
  closed: (id: string) => string | null;
  closedLeg: (from: string, to: string) => boolean;
  /** The only Region a ride goes to. */
  onlyRegion?: TravelRegion;
  /** The one place a ride was bought for. */
  onlyPlace?: string;
}

export interface RoadStop {
  id: string;
  name: string;
  region: TravelRegion;
  locationType: TravelGraphNode['locationType'];
  cost: number;
  route: string[];
  /** Whether the Bag gets wet on the way. */
  soaks: boolean;
  toGoal: number | null;
}

export const isTown = (node: Pick<TravelGraphNode, 'locationType'>) => node.locationType === 'Settlement' || node.locationType === 'City';
const offRoute = (node: TravelGraphNode, rules: RoadRules) =>
  Boolean((rules.onlyRegion && node.region !== rules.onlyRegion) || (rules.onlyPlace && node.id !== rules.onlyPlace));
const cannotRest = (node: TravelGraphNode, rules: RoadRules) => node.region === 'Loch' && !isTown(node) && !rules.canStopInLoch;

/** The map without places and roads that are shut; the place the player stands on always stays. */
export const openRoads = (graph: RoadGraph, originId: string, rules: Pick<RoadRules, 'closed' | 'closedLeg'>): RoadGraph => {
  const shut = new Set(Object.keys(graph).filter(id => id !== originId && rules.closed(id)));
  return Object.fromEntries(Object.entries(graph).filter(([id]) => !shut.has(id)).map(([id, node]) => [id, {
    ...node, edges: node.edges.filter(edge => !shut.has(edge.to) && !rules.closedLeg(id, edge.to))
  }]));
};

export const legKind = (graph: RoadGraph, from: string, to: string): LegKind =>
  graph[from]?.edges.find(edge => edge.to === to)?.kind || 'path';

export const crossesWater = (graph: RoadGraph, route: readonly string[]) =>
  route.slice(1).some((id, index) => legKind(graph, route[index], id) !== 'path');

/** "육로 2, 물길 1": what the road is made of, in the order it is walked. */
export const legWords = (graph: RoadGraph, route: readonly string[]): string => {
  const words: Array<{ word: string; count: number }> = [];
  route.slice(1).forEach((id, index) => {
    const kind = legKind(graph, route[index], id);
    const word = kind === 'waterway' ? '물길' : kind === 'river' ? '강' : '육로';
    const last = words.at(-1);
    if (last?.word === word) last.count += 1;
    else words.push({ word, count: 1 });
  });
  return words.map(row => `${row.word} ${row.count}`).join(', ');
};

/** How many Paths each place is from the Destination, over roads that are open. */
export const distancesToGoal = (open: RoadGraph, goalId: string | null, waterwaySpan: number): Map<string, number> =>
  new Map(goalId ? [...collectMoveCosts(open, goalId, waterwaySpan, Object.keys(open).length)].map(([id, row]) => [id, row.cost]) : []);

/**
 * Every place where today's walk may end. Unused Speed is worth nothing, so a dry road is taken
 * whenever one is short enough and there is something to keep dry.
 */
export const roadStops = (graph: RoadGraph, originId: string, rules: RoadRules, goalId: string | null) => {
  const open = openRoads(graph, originId, rules);
  const reach = (roads: RoadGraph) => collectMoveCosts(roads, originId, rules.waterwaySpan, rules.speed, rules.freePaths);
  const any = reach(open);
  const dry = rules.soaks.length > 0
    ? reach(Object.fromEntries(Object.entries(open).map(([id, node]) => [id, { ...node, edges: node.edges.filter(edge => edge.kind === 'path') }])))
    : any;
  const toGoal = distancesToGoal(open, goalId, rules.waterwaySpan);
  const passing: string[] = [];
  const stops: RoadStop[] = [];
  for (const [id, wet] of any) {
    const node = open[id];
    if (id === originId || !node) continue;
    if (cannotRest(node, rules)) { passing.push(id); continue; }
    if (offRoute(node, rules)) continue;
    const way = dry.get(id) || wet;
    stops.push({
      id, name: node.name, region: node.region, locationType: node.locationType, cost: way.cost, route: way.route,
      soaks: rules.soaks.length > 0 && crossesWater(open, way.route), toGoal: toGoal.get(id) ?? null
    });
  }
  return { open, stops, passing, here: toGoal.get(originId) ?? null };
};

/** Where wings may set down: anywhere open, but only known Titan Ruins and Barrows (p.23). */
export const soarStops = (graph: RoadGraph, originId: string, rules: Pick<RoadRules, 'closed'>, visited: ReadonlySet<string>, goalId: string | null, waterwaySpan: number): RoadStop[] => {
  const toGoal = distancesToGoal(openRoads(graph, originId, { closed: rules.closed, closedLeg: () => false }), goalId, waterwaySpan);
  return Object.values(graph)
    .filter(node => node.id !== originId && !rules.closed(node.id)
      && (!['Titan Ruin', 'Behemoth Barrow'].includes(node.locationType) || visited.has(node.id)))
    .map(node => ({
      id: node.id, name: node.name, region: node.region, locationType: node.locationType,
      cost: 0, route: [originId, node.id], soaks: false, toGoal: toGoal.get(node.id) ?? null
    }));
};

const AHEAD = 6;

/** Nearest the Destination first, then towns, then everywhere else. Each place appears once. */
export const groupStops = (stops: readonly RoadStop[], here: number | null, goalId: string | null) => {
  const nearest = (left: RoadStop, right: RoadStop) =>
    (left.toGoal ?? Infinity) - (right.toGoal ?? Infinity) || Number(left.soaks) - Number(right.soaks) || left.cost - right.cost || left.name.localeCompare(right.name, 'ko', { numeric: true });
  const sorted = [...stops].sort(nearest);
  const ahead = sorted.filter(stop => stop.id === goalId || (stop.toGoal !== null && here !== null && stop.toGoal < here)).slice(0, AHEAD);
  const rest = sorted.filter(stop => !ahead.includes(stop));
  return { ahead, towns: rest.filter(isTown), others: rest.filter(stop => !isTown(stop)) };
};

/** One leg after another, picked by the player. */
export interface WalkSoFar { route: string[]; cost: number; next: Array<{ id: string; cost: number; kind: LegKind }>; stay: 'ready' | 'start' | 'loch' | 'region' }

export const walkOn = (graph: RoadGraph, originId: string, rules: RoadRules, steps: readonly string[]): WalkSoFar => {
  const open = openRoads(graph, originId, rules);
  const costOf = (route: string[]) => routeCost(open, route, rules);
  // Whatever an older save still holds is followed only as far as today's roads really go.
  let route = [originId];
  for (const id of steps) {
    if (!open[route.at(-1)!]?.edges.some(edge => edge.to === id) || costOf([...route, id]) > rules.speed) break;
    route = [...route, id];
  }
  const here = open[route.at(-1)!];
  return {
    route,
    cost: costOf(route),
    next: (here?.edges || [])
      .map(edge => ({ id: edge.to, cost: costOf([...route, edge.to]), kind: edge.kind }))
      .filter(row => open[row.id] && row.cost <= rules.speed),
    stay: route.length < 2 ? 'start' : cannotRest(here, rules) ? 'loch' : offRoute(here, rules) ? 'region' : 'ready'
  };
};

/** What a road costs, counted the way the rules engine counts it. */
export const routeCost = (graph: RoadGraph, route: readonly string[], rules: Pick<RoadRules, 'waterwaySpan' | 'freePaths'>): number => {
  let cost = 0;
  let swimming = 0;
  const ashore = () => { cost += Math.ceil(swimming / Math.max(1, rules.waterwaySpan)); swimming = 0; };
  route.slice(1).forEach((id, index) => {
    if (rules.freePaths.includes(id)) return;
    if (legKind(graph, route[index], id) === 'waterway') swimming += 1;
    else { ashore(); cost += 1; }
  });
  ashore();
  return cost;
};

/** Every road once, for whoever counts from a list of roads. */
export const roadEdges = (graph: RoadGraph): Array<{ from: string; to: string; kind: LegKind }> =>
  Object.values(graph).flatMap(node => node.edges.filter(edge => node.id < edge.to || !graph[edge.to]?.edges.some(back => back.to === node.id))
    .map(edge => ({ from: node.id, to: edge.to, kind: edge.kind })));

/** Roads the map does not show yet: the printed map is the player's to read, so they may still be walked. */
export const withLegs = (graph: RoadGraph, route: readonly string[]): RoadGraph => {
  const next = { ...graph };
  route.slice(1).forEach((to, index) => {
    const from = route[index];
    if (!next[from] || !next[to]) return;
    if (!next[from].edges.some(edge => edge.to === to)) next[from] = { ...next[from], edges: [...next[from].edges, { to, kind: 'path' }] };
    if (!next[to].edges.some(edge => edge.to === from)) next[to] = { ...next[to], edges: [...next[to].edges, { to: from, kind: 'path' }] };
  });
  return next;
};

/** The same roads, for the map: which markers may be gone to, and why the others may not. */
export const roadPreviews = (graph: RoadGraph, originId: string, rules: RoadRules): Record<string, MoveStopPreview> => {
  const { open, stops } = roadStops(graph, originId, rules, null);
  const previews = previewMoveStops({
    graph: open, originId, speed: rules.speed, canStopInLoch: rules.canStopInLoch,
    waterwaySpan: rules.waterwaySpan, mustUseFullSpeed: false, freePathLocationIds: [...rules.freePaths]
  });
  const mine = new Map(stops.map(stop => [stop.id, stop]));
  return Object.fromEntries(Object.entries(previews).map(([id, preview]) => {
    const stop = mine.get(id);
    return [id, stop
      ? { ...preview, reason: 'legal' as const, cost: stop.cost, route: stop.route, usesWaterway: crossesWater(open, stop.route) }
      : { ...preview, reason: preview.reason === 'legal' ? 'disconnected' as const : preview.reason }];
  }));
};

const andThen = (names: readonly string[]) => names.join(', ');

/** The walk itself, told once it is over. */
export const travelStory = (trip: {
  from: string; to: string; through: readonly string[]; mode: 'move' | 'soar' | 'hitch' | 'taxi';
  cost: number; day: number; days: number; soaked: readonly string[];
}): string[] => [
  trip.mode === 'soar' ? `${trip.from}에서 날아올라 ${trip.to}에 내려앉았어요.`
    : trip.mode === 'taxi' ? `새의 등에 올라 ${trip.from}에서 ${trip.to}까지 날아왔어요.`
      : trip.mode === 'hitch' ? `농부의 마차를 얻어 타고 ${trip.from}에서 ${trip.to}까지 왔어요.`
        : `${trip.from}을(를) 떠나 ${trip.through.length > 0 ? `${andThen(trip.through)}을(를) 지나 ` : ''}${trip.to}에 닿았어요.${trip.cost > 0 ? ` 모두 ${trip.cost}경로예요.` : ''}`,
  `${trip.days === 1 ? '하루가' : `${trip.days}일이`} 지나 여정 ${trip.day}일째예요.`,
  ...(trip.soaked.length > 0 ? [`물을 건너느라 ${andThen(trip.soaked)}이(가) 젖어 못 쓰게 됐어요.`] : [])
];

export interface SecondCard { by: 'seasoned' | 'charted' | 'news' | 'pond-skimmer'; /** Always drawn; the others are asked first, because they are used up. */ must: boolean }

/** Who turns a second card for this trip. All of them speak of Travel Encounters; towns have Social ones (p.25). */
export const secondCard = (trip: {
  mode: 'move' | 'soar'; region: TravelRegion; town: boolean; ride: string | null;
  seasoned: boolean; charted: boolean; news: boolean; pondSkimmer: boolean;
}): SecondCard | null => {
  const walking = trip.mode === 'move';
  if (trip.ride === 'hitch-a-ride' || (walking && trip.town)) return null;
  if (trip.seasoned) return { by: 'seasoned', must: true };
  // The map (p.42) and the Pond Skimmer (p.71) know a Region, not the sky above it.
  if (walking && trip.charted) return { by: 'charted', must: true };
  if (trip.news) return { by: 'news', must: false };
  return walking && trip.region === 'Loch' && trip.pondSkimmer ? { by: 'pond-skimmer', must: false } : null;
};

/** p.118: Paths beyond the third add to the head start, and a City ends the chase. */
export const chaseAfterMove = (chase: { headStart: number } | null | undefined, trip: { mode: 'move' | 'soar'; paths: number; city: boolean }): { headStart: number } | null =>
  !chase || trip.city ? null : { ...chase, headStart: chase.headStart + (trip.mode === 'move' ? Math.max(0, trip.paths - 3) : 0) };
