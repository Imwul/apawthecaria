import type { PrintedMovementRule } from './printedEffects';

export interface EncounterMovementNode {
  id: string;
  x: number;
  y: number;
  region: string;
  locationType: string;
  edges: ReadonlyArray<{ to: string; kind: string }>;
}

export type EncounterMovementGraph = Readonly<Record<string, EncounterMovementNode>>;

export interface EncounterMovementContext {
  graph: EncounterMovementGraph;
  currentId: string;
  /** Locations of the Move that led here, origin first. */
  route?: readonly string[];
}

const isSettlement = (node: EncounterMovementNode): boolean => (
  node.locationType === 'Settlement' || node.locationType === 'City'
);

const distancesFrom = (
  graph: EncounterMovementGraph,
  startId: string,
  canUse: (edge: { to: string; kind: string }) => boolean = () => true
): Map<string, number> => {
  const distances = new Map<string, number>(graph[startId] ? [[startId, 0]] : []);
  const queue = [...distances.keys()];
  for (let index = 0; index < queue.length; index += 1) {
    const id = queue[index];
    for (const edge of graph[id].edges) {
      if (distances.has(edge.to) || !graph[edge.to] || !canUse(edge)) continue;
      distances.set(edge.to, distances.get(id)! + 1);
      queue.push(edge.to);
    }
  }
  return distances;
};

const nearest = (
  distances: ReadonlyMap<string, number>,
  accept: (id: string) => boolean
): string[] => {
  let best = Infinity;
  let found: string[] = [];
  distances.forEach((distance, id) => {
    if (distance === 0 || !accept(id) || distance > best) return;
    found = distance < best ? [id] : [...found, id];
    best = distance;
  });
  return found;
};

const bearing = (from: EncounterMovementNode, to: EncounterMovementNode): number => (
  Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI
);

const angleBetween = (left: number, right: number): number => {
  const gap = Math.abs(left - right) % 360;
  return gap > 180 ? 360 - gap : gap;
};

/** How far either side of a ruled line still counts as "on" a Flightpath. */
const FLIGHT_TOLERANCE_DEGREES = 14;

const turnedFlight = (
  context: EncounterMovementContext,
  degrees: 45 | 180,
  reach: number
): string[] => {
  const { graph, route = [], currentId } = context;
  const origin = graph[route[0]];
  const target = graph[route.at(-1) || currentId];
  if (!origin || !target || origin.id === target.id) return [];
  const length = Math.hypot(target.x - origin.x, target.y - origin.y) * reach;
  const heading = bearing(origin, target);
  const headings = degrees === 180 ? [heading + 180] : [heading - 45, heading + 45];
  const rows = Object.values(graph)
    .filter(node => node.id !== origin.id)
    .map(node => ({
      id: node.id,
      distance: Math.hypot(node.x - origin.x, node.y - origin.y),
      gap: Math.min(...headings.map(value => angleBetween(value, bearing(origin, node))))
    }))
    .filter(row => row.distance <= length);
  const onPath = rows.filter(row => row.gap <= FLIGHT_TOLERANCE_DEGREES);
  // A printed map rarely has a dot exactly on the ruled line: fall back to the closest few.
  return (onPath.length > 0 ? onPath : [...rows].sort((left, right) => left.gap - right.gap).slice(0, 3))
    .sort((left, right) => right.distance - left.distance)
    .map(row => row.id);
};

/** Every Location a printed movement result may end at, best match first. */
export const encounterMovementCandidates = (
  rule: PrintedMovementRule,
  context: EncounterMovementContext
): string[] => {
  const { graph, currentId } = context;
  if (!graph[currentId]) return [];
  const route = (context.route || []).filter(id => Boolean(graph[id]));
  if (rule.mode === 'paths') {
    const distances = distancesFrom(
      graph,
      currentId,
      rule.waterwayOnly ? edge => edge.kind !== 'path' : undefined
    );
    const inRange = [...distances].filter(([, distance]) => distance >= rule.min && distance <= rule.max);
    // A dead end cannot satisfy the exact length; go as far as the map allows.
    const furthest = Math.max(0, ...[...distances].map(([, distance]) => Math.min(distance, rule.max)));
    const rows = inRange.length > 0 ? inRange : [...distances].filter(([, distance]) => distance === furthest && distance > 0);
    return rows.sort((left, right) => right[1] - left[1]).map(([id]) => id);
  }
  if (rule.mode === 'nearest') {
    const accept = rule.place === 'settlement'
      ? (id: string) => isSettlement(graph[id])
      : (id: string) => graph[id].region !== 'Loch';
    return accept(currentId) ? [currentId] : nearest(distancesFrom(graph, currentId), accept);
  }
  if (rule.mode === 'nearby') {
    return nearest(distancesFrom(graph, currentId), id => graph[id].region !== 'Mountain');
  }
  if (rule.mode === 'back') {
    const previous = route.at(-1) === currentId ? route.at(-1 - rule.paths) || route[0] : undefined;
    return previous && previous !== currentId
      ? [previous]
      : graph[currentId].edges.map(edge => edge.to).filter(id => Boolean(graph[id]));
  }
  if (rule.mode === 'replan') {
    const origin = route[0] || currentId;
    const pathKey = (from: string, to: string) => [from, to].sort().join('|');
    const closed = new Set(route
      .map((id, index) => (index > 0 ? pathKey(route[index - 1], id) : ''))
      .filter(Boolean)
      .slice(-rule.avoidLast));
    const length = Math.max(1, route.length - 1);
    const open: EncounterMovementGraph = Object.fromEntries(Object.values(graph).map(node => [node.id, {
      ...node,
      edges: node.edges.filter(edge => !closed.has(pathKey(node.id, edge.to)))
    }]));
    const rows = [...distancesFrom(open, origin)].filter(([id, distance]) => distance > 0 && distance <= length && id !== currentId);
    // Nowhere else to go: the Move ends where it began.
    return rows.length > 0 ? rows.sort((left, right) => right[1] - left[1]).map(([id]) => id) : [origin];
  }
  if (rule.mode === 'flight') {
    if (rule.part === 'near') {
      const near = new Set(route);
      route.forEach(id => graph[id].edges.forEach(edge => { if (graph[edge.to]) near.add(edge.to); }));
      return [...near];
    }
    if (rule.part === 'any') return [...route].reverse();
    const flown = flightLine(graph, route);
    if (rule.part === 'halfway') {
      const ranked = [...flown].sort((left, right) => Math.abs(left.progress - 0.5) - Math.abs(right.progress - 0.5));
      return ranked.slice(0, 1).map(row => row.id);
    }
    return flown.filter(row => row.progress <= 0.5).reverse().map(row => row.id);
  }
  return turnedFlight({ ...context, route }, rule.degrees, rule.reach);
};

/** Places under the straight Flightpath, with how far along it they lie (0 origin, 1 destination). */
function flightLine(graph: EncounterMovementGraph, route: readonly string[]): Array<{ id: string; progress: number }> {
  const origin = graph[route[0]];
  const target = graph[route.at(-1) || ''];
  if (!origin || !target || origin.id === target.id) return route.map(id => ({ id, progress: 0 }));
  if (route.length > 2) return route.map((id, index) => ({ id, progress: index / (route.length - 1) }));
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const length = Math.hypot(dx, dy);
  return Object.values(graph).flatMap(node => {
    const progress = ((node.x - origin.x) * dx + (node.y - origin.y) * dy) / (length * length);
    const offset = Math.abs((node.x - origin.x) * dy - (node.y - origin.y) * dx) / length;
    return progress >= 0 && progress <= 1 && offset <= Math.max(length * 0.12, 1)
      ? [{ id: node.id, progress }]
      : [];
  }).sort((left, right) => left.progress - right.progress);
}
