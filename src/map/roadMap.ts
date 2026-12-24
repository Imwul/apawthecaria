import { MARKER_NODES } from './markerGraph';

/**
 * A campaign whose map draws a road for most of its places carries the whole map: its lines are
 * the roads, and a road read off the print that is not among them cannot be walked. A campaign
 * with only a few lines of its own still stands on the printed roads.
 */
export const isWholeRoadMap = (edges: ReadonlyArray<unknown>): boolean => edges.length * 2 >= MARKER_NODES.length;

type Joined = { neighbors?: readonly string[] };

/** Every road once, read from the same neighbours a Move is counted on. */
export const roadLines = (nodes: Readonly<Record<string, Joined>>): Array<{ from: string; to: string }> => {
  const lines: Array<{ from: string; to: string }> = [];
  for (const [from, node] of Object.entries(nodes)) {
    for (const to of node.neighbors || []) if (from < to && nodes[to]) lines.push({ from, to });
  }
  return lines;
};

/** The shortest way along the roads, both ends included; empty when no road joins them. */
export const roadBetween = (nodes: Readonly<Record<string, Joined>>, from: string, to: string): string[] => {
  if (!nodes[from] || !nodes[to]) return [];
  const cameFrom = new Map<string, string | null>([[from, null]]);
  const queue = [from];
  for (let index = 0; index < queue.length && !cameFrom.has(to); index++) {
    for (const next of nodes[queue[index]].neighbors || []) {
      if (!nodes[next] || cameFrom.has(next)) continue;
      cameFrom.set(next, queue[index]);
      queue.push(next);
    }
  }
  if (!cameFrom.has(to)) return [];
  const path: string[] = [];
  for (let at: string | null = to; at !== null; at = cameFrom.get(at) ?? null) path.unshift(at);
  return path;
};
