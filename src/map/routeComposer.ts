import {
  MAP_GLYPH_KINDS,
  MAP_TERRAINS,
  type MapGlyphKind,
  type MapTerrain
} from './mapGlyphTypes';

export const ROUTE_EDGE_KINDS = ['path', 'river', 'waterway'] as const;
export type RouteEdgeKind = (typeof ROUTE_EDGE_KINDS)[number];

export const edgeTouchesLoch = (
  from: { terrain?: string | null } | null | undefined,
  to: { terrain?: string | null } | null | undefined
): boolean => from?.terrain === 'Loch' || to?.terrain === 'Loch';

export const canChooseRouteEdgeKind = (
  kind: RouteEdgeKind,
  from: { terrain?: string | null } | null | undefined,
  to: { terrain?: string | null } | null | undefined
): boolean => kind !== 'waterway' || edgeTouchesLoch(from, to);

export type RouteStop = {
  id: string;
  name: string;
  kind: MapGlyphKind;
  terrain: MapTerrain | null;
  hasClinic: boolean;
  x: number;
  y: number;
};

export type RouteDraft = {
  stops: RouteStop[];
  edgeKinds: RouteEdgeKind[];
};

export type ConfirmedRouteEdge = {
  from: string;
  to: string;
  kind?: RouteEdgeKind | string;
};

export type ConfirmedRouteSummary = {
  distance: number;
  nodeIds: string[];
  edgeKinds: RouteEdgeKind[];
  landCount: number;
  riverCount: number;
  waterwayCount: number;
};

const isTerrain = (value: string | null | undefined): value is MapTerrain =>
  Boolean(value && (MAP_TERRAINS as readonly string[]).includes(value));

export const terrainFromRegion = (region?: string | null): MapTerrain | null =>
  isTerrain(region) ? region : null;

export const glyphKindFromLocation = (input: {
  kind?: string | null;
  locationType?: string | null;
  hasClinic?: boolean;
}): MapGlyphKind => {
  if (input.hasClinic) return 'Clinic';
  const raw = `${input.kind || ''} ${input.locationType || ''}`.toLowerCase();
  if (raw.includes('clinic')) return 'Clinic';
  if (raw.includes('city')) return 'City';
  if (raw.includes('settlement')) return 'Settlement';
  if (raw.includes('barrow')) return 'Barrow';
  if (raw.includes('ruin') || raw.includes('titan')) return 'Ruin';
  return 'Wilds';
};

export const locationTypeFromGlyph = (kind: MapGlyphKind): string => {
  if (kind === 'City') return 'City';
  if (kind === 'Settlement' || kind === 'Clinic') return 'Settlement';
  if (kind === 'Ruin') return 'Ruin';
  if (kind === 'Barrow') return 'Barrow';
  return 'Wilds';
};

export const mapKindFromGlyph = (kind: MapGlyphKind): 'named' | 'wild' | 'settlement' | 'city' | 'ruin' | 'barrow' | 'clinic' => {
  if (kind === 'City') return 'city';
  if (kind === 'Settlement') return 'settlement';
  if (kind === 'Ruin') return 'ruin';
  if (kind === 'Barrow') return 'barrow';
  if (kind === 'Clinic') return 'clinic';
  return 'wild';
};

export const emptyRouteDraft = (): RouteDraft => ({ stops: [], edgeKinds: [] });

const finiteCoordinate = (value: unknown, fallback: number): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : fallback;
};

/**
 * Safely restores an in-progress route from a campaign save. Invalid stops are
 * discarded and connector data is rebuilt to exactly match the remaining
 * stop order, so a malformed/legacy draft cannot break the editor.
 */
export const normalizeRouteDraft = (value: unknown): RouteDraft => {
  if (!value || typeof value !== 'object') return emptyRouteDraft();
  const raw = value as { stops?: unknown; edgeKinds?: unknown };
  const parsedStops = Array.isArray(raw.stops)
    ? raw.stops.flatMap((entry, index): RouteStop[] => {
        if (!entry || typeof entry !== 'object') return [];
        const row = entry as Record<string, unknown>;
        const id = typeof row.id === 'string' ? row.id.trim() : '';
        if (!id) return [];
        const kind = typeof row.kind === 'string' && (MAP_GLYPH_KINDS as readonly string[]).includes(row.kind)
          ? row.kind as MapGlyphKind
          : 'Wilds';
        const terrain = typeof row.terrain === 'string' && (MAP_TERRAINS as readonly string[]).includes(row.terrain)
          ? row.terrain as MapTerrain
          : null;
        return [{
          id,
          name: typeof row.name === 'string' ? row.name : id,
          kind,
          terrain: glyphUsesTerrainForRoute(kind) ? terrain : null,
          hasClinic: kind === 'Clinic' || row.hasClinic === true,
          x: finiteCoordinate(row.x, 50 + index),
          y: finiteCoordinate(row.y, 50)
        }];
      })
    : [];
  const stops = collapseConsecutiveRouteStops(parsedStops);
  const rawEdges = Array.isArray(raw.edgeKinds) ? raw.edgeKinds : [];
  const parsedEdgeKinds: RouteEdgeKind[] = [];
  for (let index = 0; index < Math.max(0, parsedStops.length - 1); index += 1) {
    const candidate = ROUTE_EDGE_KINDS.includes(rawEdges[index] as RouteEdgeKind)
      ? rawEdges[index] as RouteEdgeKind
      : 'path';
    parsedEdgeKinds.push(canChooseRouteEdgeKind(candidate, parsedStops[index], parsedStops[index + 1]) ? candidate : 'path');
  }
  const edgeKinds = stops.length === parsedStops.length
    ? parsedEdgeKinds
    : rebuildRouteEdgeKinds({ stops: parsedStops, edgeKinds: parsedEdgeKinds }, stops);
  return { stops, edgeKinds };
};

const glyphUsesTerrainForRoute = (kind: MapGlyphKind): boolean =>
  kind === 'Wilds' || kind === 'Settlement' || kind === 'City' || kind === 'Clinic';

export type ResolveRouteEdgeKind = (from: RouteStop, to: RouteStop) => RouteEdgeKind;

const routePairKey = (fromId: string, toId: string): string =>
  fromId < toId ? `${fromId}|${toId}` : `${toId}|${fromId}`;

const collapseConsecutiveRouteStops = (stops: RouteStop[]): RouteStop[] =>
  stops.filter((stop, index) => index === 0 || stops[index - 1].id !== stop.id);

const rebuildRouteEdgeKinds = (
  previous: RouteDraft,
  stops: RouteStop[],
  resolveEdgeKind?: ResolveRouteEdgeKind
): RouteEdgeKind[] => {
  const previousKindsByPair = new Map<string, RouteEdgeKind[]>();
  previous.edgeKinds.forEach((kind, index) => {
    const from = previous.stops[index];
    const to = previous.stops[index + 1];
    if (!from || !to) return;
    const key = routePairKey(from.id, to.id);
    previousKindsByPair.set(key, [...(previousKindsByPair.get(key) || []), kind]);
  });

  return stops.slice(0, -1).map((from, index) => {
    const to = stops[index + 1];
    const previousKinds = previousKindsByPair.get(routePairKey(from.id, to.id));
    const candidate = previousKinds?.shift() || resolveEdgeKind?.(from, to) || 'path';
    return canChooseRouteEdgeKind(candidate, from, to) ? candidate : 'path';
  });
};

const confirmedEdgeKind = (kind: string | null | undefined): RouteEdgeKind =>
  kind === 'river' || kind === 'waterway' ? kind : 'path';

/**
 * Builds one deterministic shortest route to every node reachable through
 * player-saved connections. Edge kinds are kept with the route so the UI can
 * report whether that minimum uses land, river, or marked waterway segments.
 */
export const confirmedRouteSummariesFrom = (
  edges: readonly ConfirmedRouteEdge[],
  fromId: string | null | undefined
): Map<string, ConfirmedRouteSummary> => {
  const summaries = new Map<string, ConfirmedRouteSummary>();
  if (!fromId) return summaries;
  const neighbors = new Map<string, Array<{ to: string; kind: RouteEdgeKind }>>();
  edges.forEach(edge => {
    if (!edge.from || !edge.to || edge.from === edge.to) return;
    const kind = confirmedEdgeKind(edge.kind);
    const forward = neighbors.get(edge.from) || [];
    forward.push({ to: edge.to, kind });
    neighbors.set(edge.from, forward);
    const reverse = neighbors.get(edge.to) || [];
    reverse.push({ to: edge.from, kind });
    neighbors.set(edge.to, reverse);
  });
  summaries.set(fromId, {
    distance: 0,
    nodeIds: [fromId],
    edgeKinds: [],
    landCount: 0,
    riverCount: 0,
    waterwayCount: 0
  });
  const queue = [fromId];
  for (let index = 0; index < queue.length; index += 1) {
    const currentId = queue[index];
    const current = summaries.get(currentId)!;
    for (const edge of neighbors.get(currentId) || []) {
      if (summaries.has(edge.to)) continue;
      summaries.set(edge.to, {
        distance: current.distance + 1,
        nodeIds: [...current.nodeIds, edge.to],
        edgeKinds: [...current.edgeKinds, edge.kind],
        landCount: current.landCount + (edge.kind === 'path' ? 1 : 0),
        riverCount: current.riverCount + (edge.kind === 'river' ? 1 : 0),
        waterwayCount: current.waterwayCount + (edge.kind === 'waterway' ? 1 : 0)
      });
      queue.push(edge.to);
    }
  }
  return summaries;
};

export const nearestTerrain = (
  x: number,
  y: number,
  candidates: ReadonlyArray<{ x: number; y: number; terrain?: MapTerrain | null; region?: string | null }>
): MapTerrain | null => {
  let best: MapTerrain | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  candidates.forEach(candidate => {
    const terrain = candidate.terrain || terrainFromRegion(candidate.region);
    if (!terrain) return;
    const distance = Math.hypot(candidate.x - x, candidate.y - y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = terrain;
    }
  });
  return best;
};

export const stopFromPlace = (place: {
  id: string;
  name: string;
  x: number;
  y: number;
  region?: string | null;
  kind?: string | null;
  locationType?: string | null;
  hasClinic?: boolean;
}): RouteStop => ({
  id: place.id,
  name: place.name,
  kind: glyphKindFromLocation(place),
  terrain: terrainFromRegion(place.region),
  hasClinic: Boolean(place.hasClinic),
  x: place.x,
  y: place.y
});
