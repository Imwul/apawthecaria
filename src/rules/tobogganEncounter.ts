export interface TobogganMapNode {
  id: string;
  region: string;
  neighbors: readonly string[];
}

export type TobogganMovementValidation =
  | { status: 'valid'; originId: string; targetId: string }
  | { status: 'invalid'; reason: string };

/**
 * p.93 Tobogganing: "Travel to a nearby non-Mountain Location." Next door whenever there is one;
 * deep in the mountains, the closest land below. Not a normal Move: it draws no Encounter and adds
 * no time beyond the day the branch already resolved.
 */
export const tobogganLandings = (graph: Readonly<Record<string, TobogganMapNode>>, originId: string): string[] => {
  const seen = new Set([originId]);
  let edge = graph[originId] ? [originId] : [];
  while (edge.length > 0) {
    edge = [...new Set(edge.flatMap(id => graph[id].neighbors))].filter(id => graph[id] && !seen.has(id));
    edge.forEach(id => seen.add(id));
    const land = edge.filter(id => graph[id].region.trim().toLowerCase() !== 'mountain');
    if (land.length > 0) return land;
  }
  return [];
};

export const validateTobogganMovement = (
  graph: Readonly<Record<string, TobogganMapNode>>,
  originId: string,
  targetId: string
): TobogganMovementValidation => {
  const origin = graph[originId];
  const target = graph[targetId];
  if (!origin) return { status: 'invalid', reason: '썰매를 출발할 현재 지도 위치를 찾지 못했습니다.' };
  if (!target) return { status: 'invalid', reason: '선택한 썰매 도착지를 지도에서 찾지 못했습니다.' };
  if (target.region.trim().toLowerCase() === 'mountain') {
    return { status: 'invalid', reason: '썰매는 산악이 아닌 장소로만 이동할 수 있습니다.' };
  }
  if (!tobogganLandings(graph, originId).includes(targetId)) {
    return { status: 'invalid', reason: '썰매 도착지는 현재 위치에서 가장 가까운 장소여야 합니다.' };
  }
  return { status: 'valid', originId, targetId };
};
