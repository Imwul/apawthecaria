import { getRuleCardValue, type RuleCard } from './cards';
import { GUILD_SERVICE_BY_ID, type GuildServiceDefinition, type GuildServiceId } from './data/services';
import { REAGENTS, REAGENT_BY_ID } from './data/reagents';
import { TOOLS } from './data/tools';
import type { EngineInventoryItem, EngineJournalEvent, TravelGraphNode } from './gameplay';
import type { Region, Season } from './types';
import type { UnbuckledForageCache } from './travelEncounterRuntime';
import type { CanonicalToolState } from './toolEngine';

export interface ServiceMapMutation {
  id: string;
  serviceId: GuildServiceId;
  kind: 'add-path' | 'convert-waterway' | 'temporary-region' | 'remove-threat';
  nodeIds: string[];
  previousRegion?: Region;
  restoredAtSeason?: Season;
  active: boolean;
  transactionId: string;
}

export interface PendingGuildService {
  transactionId: string;
  serviceId: GuildServiceId;
  status: 'pending-choice' | 'pending-move' | 'pending-delivery' | 'completed' | 'cancelled';
  targetIds: string[];
  itemIds: string[];
  selectedReagentId?: string;
  selectedPreparationId?: string;
  requestedItem?: EngineInventoryItem;
  retrievedFrom?: { cacheId: string; itemId: string };
  requestedToolState?: CanonicalToolState;
  paidDrawCard?: RuleCard;
  journalNote: string;
  createdAtDay: number;
  sourcePage: number;
}

export interface ServiceMoveOutcome {
  nextState: ServiceRuntimeState;
  skipTravelEncounter: boolean;
  protectNegativeEncounter: boolean;
  consumedServiceId: GuildServiceId | null;
}

export interface ServiceRuntimeState {
  currentLocationId: string;
  currentLocationName: string;
  currentLocationType: TravelGraphNode['locationType'];
  currentRegion: Region;
  currentSeason: Season;
  calendarDays: number;
  trinkets: number;
  /** Trinkets taken off every price here (p.208 Shift Change). */
  discount?: number;
  /** Trinkets taken off Thickblood Services for good (p.108 Hunted). */
  thickbloodDiscount?: number;
  inventory: EngineInventoryItem[];
  retrievalCaches?: UnbuckledForageCache[];
  toolStates?: CanonicalToolState[];
  graph: Record<string, TravelGraphNode>;
  mapMutations: ServiceMapMutation[];
  pendingServices: PendingGuildService[];
  usedJourneyServiceIds: GuildServiceId[];
  weatherProtectionMoves: number;
  weatherProtectionActive: boolean;
  travelEncounterRerolls: number;
  missiveSettlementIds: string[];
  removedThreatIds: string[];
  availableThreatIds?: string[];
  appliedTransactionIds: string[];
  journalEvents: EngineJournalEvent[];
}

export interface GuildServiceInput {
  transactionId: string;
  state: ServiceRuntimeState;
  serviceId: GuildServiceId;
  targetIds?: string[];
  selectedItemIds?: string[];
  selectedReagentId?: string;
  selectedPreparationId?: string;
  selectedToolId?: string;
  requestedItem?: EngineInventoryItem;
  lostItem?: { cacheId: string; itemId: string };
  paidDrawTransactionId?: string;
  option?: 'small' | 'big';
  forecastPayment?: 1 | 2;
  card?: RuleCard;
  journalNote: string;
}

export interface GuildServiceOutcome {
  transactionId: string;
  service: GuildServiceDefinition;
  nextState: ServiceRuntimeState;
  pendingService: PendingGuildService | null;
  messages: string[];
}

export interface GuildServiceResolution {
  status: 'resolved' | 'manual' | 'invalid';
  value: GuildServiceOutcome | null;
  messages: string[];
}

export interface ServiceStateResolution {
  status: 'resolved' | 'invalid';
  value: ServiceRuntimeState | null;
  messages: string[];
}

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '');
const isSettlement = (type: TravelGraphNode['locationType']) => type === 'Settlement' || type === 'City';

const locationError = (definition: GuildServiceDefinition, state: ServiceRuntimeState): string | null => {
  const requirement = definition.locationRequirement;
  if (requirement.kind === 'any-settlement-or-city') return isSettlement(state.currentLocationType) ? null : 'This Service requires a Settlement or City.';
  if (requirement.kind === 'any-city') return state.currentLocationType === 'City' ? null : 'This Service requires a City.';
  if (requirement.kind === 'region-settlement') {
    if (requirement.orAnyCity && state.currentLocationType === 'City') return null;
    return state.currentLocationType === 'Settlement' && state.currentRegion === requirement.region
      ? null
      : `This Service requires a ${requirement.region} Settlement.`;
  }
  return normalize(state.currentLocationName) === normalize(requirement.location)
    ? null
    : `This Service is only available in ${requirement.location}.`;
};

export const shortestPathDistance = (graph: Record<string, TravelGraphNode>, from: string, to: string): number | null => {
  if (!graph[from] || !graph[to]) return null;
  const queue: Array<[string, number]> = [[from, 0]];
  const seen = new Set([from]);
  while (queue.length > 0) {
    const [id, distance] = queue.shift()!;
    if (id === to) return distance;
    for (const edge of graph[id].edges) {
      if (!graph[edge.to] || seen.has(edge.to)) continue;
      seen.add(edge.to);
      queue.push([edge.to, distance + 1]);
    }
  }
  return null;
};

export const isNearbyMapLocation = (graph: Record<string, TravelGraphNode>, from: string, to: string): boolean => {
  const source = graph[from];
  const target = graph[to];
  if (!source || !target || from === to || source.x === undefined || source.y === undefined || target.x === undefined || target.y === undefined) return false;
  const distance = Math.hypot(target.x - source.x, target.y - source.y);
  const nearest = Object.values(graph)
    .filter(node => node.id !== from && node.x !== undefined && node.y !== undefined)
    .map(node => Math.hypot(node.x! - source.x!, node.y! - source.y!))
    .filter(value => value > 0)
    .sort((a, b) => a - b)[0];
  return nearest !== undefined && distance <= nearest * 1.75;
};

const cloneGraph = (graph: Record<string, TravelGraphNode>) => Object.fromEntries(Object.entries(graph).map(([id, node]) => [id, { ...node, edges: node.edges.map(edge => ({ ...edge })) }]));
const appendPath = (graph: Record<string, TravelGraphNode>, a: string, b: string, kind: 'path' | 'waterway' = 'path') => {
  const next = cloneGraph(graph);
  if (!next[a] || !next[b]) return null;
  next[a].edges = [...next[a].edges.filter(edge => edge.to !== b), { to: b, kind }];
  next[b].edges = [...next[b].edges.filter(edge => edge.to !== a), { to: a, kind }];
  return next;
};

export const THICKBLOODS = 'Guild of Thickbloods';

const printedServiceCost = (definition: GuildServiceDefinition, input: GuildServiceInput) => {
  if (!Array.isArray(definition.cost)) return definition.cost;
  if (definition.id === 'catch-of-the-day') return input.option === 'big' ? 2 : 1;
  if (definition.id === 'forecast') return input.forecastPayment === 2 ? 2 : 1;
  return definition.cost[0];
};

const serviceCost = (definition: GuildServiceDefinition, input: GuildServiceInput) => (
  Math.max(0, printedServiceCost(definition, input) - (input.state.discount || 0)
    - (definition.provider === THICKBLOODS ? input.state.thickbloodDiscount || 0 : 0))
);

const makeInventoryItem = (input: GuildServiceInput): EngineInventoryItem | null => {
  if (!input.selectedReagentId || !input.selectedPreparationId) return null;
  const reagent = REAGENT_BY_ID.get(input.selectedReagentId);
  const preparation = reagent?.preparations.find(row => row.id === input.selectedPreparationId);
  if (!reagent || !preparation) return null;
  return {
    id: `${input.transactionId}:item`,
    name: `${reagent.canonicalName} (${preparation.name})`,
    type: 'reagent',
    weight: preparation.weight,
    canonicalReagentId: reagent.id,
    preparationId: preparation.id,
    usesRemaining: preparation.uses
  };
};

const pending = (input: GuildServiceInput, definition: GuildServiceDefinition, status: PendingGuildService['status']): PendingGuildService => ({
  transactionId: input.transactionId,
  serviceId: definition.id,
  status,
  targetIds: [...(input.targetIds || [])],
  itemIds: [...(input.selectedItemIds || [])],
  selectedReagentId: input.selectedReagentId,
  selectedPreparationId: input.selectedPreparationId,
  requestedItem: input.requestedItem ? structuredClone(input.requestedItem) : undefined,
  journalNote: input.journalNote,
  createdAtDay: input.state.calendarDays,
  sourcePage: definition.sourcePage
});

/** Pay and persist before exposing a card. Closing the picker never redraws it. */
export const beginPickOfTheDeep = (input: { transactionId: string; state: ServiceRuntimeState; card: RuleCard; journalNote: string }): GuildServiceResolution => {
  const definition = GUILD_SERVICE_BY_ID.get('pick-of-the-deep')!;
  if (!input.transactionId || input.state.appliedTransactionIds.includes(input.transactionId)
    || input.state.pendingServices.some(row => row.serviceId === definition.id && row.status === 'pending-choice')) {
    return { status: 'invalid', value: null, messages: ['이미 지불한 잠수 결과가 있습니다. 남은 부위 선택을 먼저 마쳐 주세요.'] };
  }
  const atError = locationError(definition, input.state);
  if (atError) return { status: 'invalid', value: null, messages: [atError] };
  const cost = Math.max(0, 2 - (input.state.discount || 0));
  if (input.state.trinkets < cost) return { status: 'invalid', value: null, messages: [`잠수 비용 장신구 ${cost}개가 필요합니다.`] };
  const value = getRuleCardValue(input.card, 'table');
  if (!REAGENTS.some(row => row.type === 'TITAN' && row.baseRarity <= value)) {
    return resolveGuildService({ ...input, serviceId: definition.id, journalNote: input.journalNote || '잠수꾼에게 수확을 의뢰했다.' });
  }
  const pendingService: PendingGuildService = {
    ...pending({ ...input, serviceId: definition.id }, definition, 'pending-choice'),
    paidDrawCard: structuredClone(input.card)
  };
  const nextState = {
    ...input.state, trinkets: input.state.trinkets - cost,
    pendingServices: [...input.state.pendingServices, pendingService],
    appliedTransactionIds: [...input.state.appliedTransactionIds, input.transactionId],
    journalEvents: [...input.state.journalEvents, { id: `${input.transactionId}:journal`, type: 'downtime' as const, title: '깊은 곳의 수확 · 선택 대기', text: `장신구 ${cost}개 지불. 카드 값 ${value} 이하의 티탄 부위를 고릅니다.`, authorship: 'system' as const }]
  };
  return { status: 'manual', value: { transactionId: input.transactionId, service: definition, nextState, pendingService, messages: [] }, messages: [] };
};

const validRetrievalItem = (item: EngineInventoryItem | undefined): boolean => Boolean(item
  && item.name.trim() && ['item', 'tool'].includes(item.type)
  && !item.canonicalReagentId && !item.customReagent
  && Number.isFinite(item.weight) && item.weight >= 0
  && (item.quantity === undefined || (Number.isInteger(item.quantity) && item.quantity > 0))
  && (item.type !== 'tool' || TOOLS.some(tool => tool.id === item.canonicalToolId && tool.weight === item.weight && !['teeth', 'paws', 'basic-tools-replacement'].includes(tool.id))));

/** p.61: only the non-Titan Reagent option creates a new item. The other
 * option transfers an actual item left behind (p.94), with its original ID.
 * Consumed/sold/discarded prose is not evidence of a recoverable possession. */
export const guildRetrievalTargets = (state: Pick<ServiceRuntimeState, 'retrievalCaches'>) => (
  (state.retrievalCaches || []).filter(cache => cache.status === 'available')
    .flatMap(cache => cache.items.filter(item => item.id && item.name.trim()
      && ['reagent', 'tool', 'item', 'trinket'].includes(item.type)
      && Number.isFinite(item.weight) && item.weight >= 0
      && (item.quantity === undefined || (Number.isInteger(item.quantity) && item.quantity > 0))
      && !['teeth', 'paws', 'basic-tools-replacement'].includes(item.canonicalToolId || ''))
      .map(item => ({ cacheId: cache.id, itemId: item.id, locationId: cache.locationId, item })))
);

export const resolveGuildService = (input: GuildServiceInput): GuildServiceResolution => {
  const definition = GUILD_SERVICE_BY_ID.get(input.serviceId);
  if (!definition) return { status: 'invalid', value: null, messages: ['Unknown Guild Service.'] };
  if (!input.transactionId || input.state.appliedTransactionIds.includes(input.transactionId)) {
    return { status: 'invalid', value: null, messages: ['Service transaction is missing or already applied.'] };
  }
  const atError = locationError(definition, input.state);
  if (atError) return { status: 'invalid', value: null, messages: [atError] };
  if (!input.journalNote.trim()) return { status: 'invalid', value: null, messages: ['Guild Services require a journal note.'] };
  const paidDraw = definition.id === 'pick-of-the-deep'
    ? input.state.pendingServices.find(row => row.serviceId === definition.id && row.status === 'pending-choice' && row.paidDrawCard)
    : undefined;
  if (input.paidDrawTransactionId && paidDraw?.transactionId !== input.paidDrawTransactionId) {
    return { status: 'invalid', value: null, messages: ['이 잠수 결과는 이미 받았거나 더 이상 선택 대기 중이 아닙니다.'] };
  }
  const cost = paidDraw ? 0 : serviceCost(definition, input);
  if (input.state.trinkets < cost) return { status: 'invalid', value: null, messages: [`${definition.name} costs ${cost} Trinkets.`] };
  if (definition.duration === 'once-per-journey' && input.state.usedJourneyServiceIds.includes(definition.id)) {
    return { status: 'invalid', value: null, messages: ['This once-per-Journey Service has already been used.'] };
  }

  let next: ServiceRuntimeState = { ...input.state, trinkets: input.state.trinkets - cost };
  let pendingService: PendingGuildService | null = null;
  const messages: string[] = [];

  if (definition.id === 'forecast') next = { ...next, weatherProtectionMoves: 3 };
  else if (definition.id === 'news-from-the-trail') next = { ...next, travelEncounterRerolls: 1 };
  else if (definition.id === 'send-a-missive') {
    const targets = [...new Set(input.targetIds || [])];
    if (targets.length < 1 || targets.length > 3 || targets.some(id => next.graph[id]?.locationType !== 'Settlement')) {
      return { status: 'invalid', value: null, messages: ['Send a Missive requires one to three real Settlement targets.'] };
    }
    next = { ...next, missiveSettlementIds: [...new Set([...next.missiveSettlementIds, ...targets])] };
  } else if (definition.id === 'retrieval') {
    const target = input.targetIds?.[0];
    const distance = target ? shortestPathDistance(next.graph, next.currentLocationId, target) : null;
    if (!target || next.graph[target]?.locationType !== 'Settlement' || distance === null || distance < 5) {
      return { status: 'invalid', value: null, messages: ['Retrieval requires a Settlement at least 5 Paths away.'] };
    }
    if (input.selectedReagentId && REAGENT_BY_ID.get(input.selectedReagentId)?.type === 'TITAN') {
      return { status: 'invalid', value: null, messages: ['Retrieval cannot request a Titan Reagent.'] };
    }
    const lost = input.lostItem && guildRetrievalTargets(next).find(row =>
      row.cacheId === input.lostItem!.cacheId && row.itemId === input.lostItem!.itemId);
    if (input.requestedItem || (input.lostItem && (!lost || input.selectedReagentId || input.selectedPreparationId))) {
      return { status: 'invalid', value: null, messages: ['실제로 두고 온 짐 기록에서 회수할 물품을 선택해 주세요. 소지 중인 물품이나 임의의 새 물품은 의뢰할 수 없습니다.'] };
    }
    if (!lost && !makeInventoryItem(input)) {
      return { status: 'invalid', value: null, messages: ['회수할 영약재 부위 또는 분실물을 먼저 정해 주세요.'] };
    }
    pendingService = pending(input, definition, 'pending-delivery');
    if (lost) {
      const cache = next.retrievalCaches!.find(row => row.id === lost.cacheId)!;
      const toolState = cache.toolStates?.find(row => row.instanceId === lost.itemId)
        || next.toolStates?.find(row => row.instanceId === lost.itemId);
      pendingService = { ...pendingService, requestedItem: structuredClone(lost.item),
        retrievedFrom: { cacheId: lost.cacheId, itemId: lost.itemId },
        requestedToolState: toolState ? structuredClone(toolState) : undefined };
      // Reserve atomically with payment. Walking back to the cache cannot
      // award a second copy while the Freelancer is carrying this item.
      next = { ...next, retrievalCaches: next.retrievalCaches!.map(row => {
        if (row.id !== lost.cacheId) return row;
        const items = row.items.filter(item => item.id !== lost.itemId);
        return { ...row, items, status: items.length ? 'available' : 'recovered' };
      }) };
    }
    next = { ...next, pendingServices: [...next.pendingServices, pendingService] };
    messages.push(`${next.graph[target].name}에 회수 의뢰를 맡겼습니다. 그 정착지에 도착하면 ${lost?.item.name || makeInventoryItem(input)!.name}을(를) 받습니다. 지금 가방에 추가되지는 않습니다.`);
  } else if (definition.id === 'send-package') {
    const selected = next.inventory.filter(item => (input.selectedItemIds || []).includes(item.id));
    const weight = selected.reduce((sum, item) => sum + item.weight * Math.max(1, item.quantity || 1), 0);
    if (selected.length === 0 || weight > 5) return { status: 'invalid', value: null, messages: ['Send Package requires selected items totalling no more than 5 Weight.'] };
    pendingService = pending(input, definition, 'pending-delivery');
    next = { ...next, inventory: next.inventory.filter(item => !selected.some(row => row.id === item.id)), pendingServices: [...next.pendingServices, pendingService] };
  } else if (definition.id === 'shortcut') {
    const target = input.targetIds?.[0];
    const node = target ? next.graph[target] : null;
    if (!target || !node || !isNearbyMapLocation(next.graph, next.currentLocationId, target)) {
      return { status: 'invalid', value: null, messages: ['Shortcut requires one nearby map Location other than the current Location.'] };
    }
    next = {
      ...next,
      currentLocationId: target,
      currentLocationName: node.name,
      currentLocationType: node.locationType,
      currentRegion: node.region as Region
    };
  } else if (definition.id === 'survey-paths') {
    const targets = input.targetIds || [];
    if (targets.length === 2) {
      const [a, b] = targets;
      const graph = a && b ? appendPath(next.graph, a, b) : null;
      if (!graph || a === b || !isNearbyMapLocation(next.graph, a, b)) return { status: 'invalid', value: null, messages: ['Survey Paths requires two distinct nearby map Locations.'] };
      const mutation: ServiceMapMutation = { id: `${input.transactionId}:map`, serviceId: definition.id, kind: 'add-path', nodeIds: [a, b], active: true, transactionId: input.transactionId };
      next = { ...next, graph, mapMutations: [...next.mapMutations, mutation] };
    } else {
      const [location, a, b] = targets;
      const existingPath = Boolean(location && a && b && location !== a && location !== b && a !== b
        && next.graph[a]?.edges.some(edge => edge.to === b));
      const first = existingPath ? appendPath(next.graph, location, a) : null;
      const graph = first ? appendPath(first, location, b) : null;
      if (!graph) return { status: 'invalid', value: null, messages: ['Survey Paths can join one Location only to a real existing Path.'] };
      const mutation: ServiceMapMutation = { id: `${input.transactionId}:map`, serviceId: definition.id, kind: 'add-path', nodeIds: [location, a, b], active: true, transactionId: input.transactionId };
      next = { ...next, graph, mapMutations: [...next.mapMutations, mutation] };
    }
  } else if (definition.id === 'build-a-bridge') {
    const [loch, a, b] = input.targetIds || [];
    const valid = a !== b && Boolean(next.graph[a] && next.graph[b]) && next.graph[loch]?.region === 'Loch'
      && next.graph[a]?.region !== 'Loch'
      && next.graph[b]?.region !== 'Loch'
      && next.graph[loch].edges.some(edge => edge.to === a && edge.kind === 'waterway')
      && next.graph[loch].edges.some(edge => edge.to === b && edge.kind === 'waterway');
    if (!valid) return { status: 'invalid', value: null, messages: ['Build a Bridge requires one Loch joined by Waterways to two non-Loch Locations.'] };
    const first = appendPath(next.graph, loch, a);
    const graph = first ? appendPath(first, loch, b) : null;
    const mutation: ServiceMapMutation = { id: `${input.transactionId}:map`, serviceId: definition.id, kind: 'convert-waterway', nodeIds: [loch, a, b], active: true, transactionId: input.transactionId };
    next = { ...next, graph: graph!, mapMutations: [...next.mapMutations, mutation] };
  } else if (definition.id === 'floodplain') {
    const target = input.targetIds?.[0];
    const node = target ? next.graph[target] : null;
    if (!target || !node || node.locationType !== 'Wilds' || node.region === 'Loch') return { status: 'invalid', value: null, messages: ['Floodplain requires one non-Loch Wild Location.'] };
    const graph = cloneGraph(next.graph);
    graph[target] = { ...graph[target], region: 'Loch' };
    const mutation: ServiceMapMutation = { id: `${input.transactionId}:map`, serviceId: definition.id, kind: 'temporary-region', nodeIds: [target], previousRegion: node.region as Region, restoredAtSeason: 'Spring', active: true, transactionId: input.transactionId };
    next = { ...next, graph, mapMutations: [...next.mapMutations, mutation] };
  } else if (definition.id === 'scare-tactics') {
    const target = input.targetIds?.[0];
    if (!target) return { status: 'invalid', value: null, messages: ['Scare Tactics requires one Behemoth-related map target.'] };
    if (!next.availableThreatIds?.includes(target)) {
      return { status: 'invalid', value: null, messages: ['이미 제거했거나 현재 지도에 없는 큰짐승 위협입니다.'] };
    }
    const mutation: ServiceMapMutation = { id: `${input.transactionId}:map`, serviceId: definition.id, kind: 'remove-threat', nodeIds: [target], active: true, transactionId: input.transactionId };
    next = { ...next, availableThreatIds: next.availableThreatIds?.filter(id => id !== target), removedThreatIds: [...new Set([...next.removedThreatIds, target])], mapMutations: [...next.mapMutations, mutation] };
  } else if (['hitch-a-ride', 'taxi-service', 'smithing'].includes(definition.id)) {
    pendingService = pending(input, definition, definition.id === 'smithing' ? 'pending-choice' : 'pending-move');
    next = { ...next, pendingServices: [...next.pendingServices, pendingService] };
  } else {
    const item = makeInventoryItem(input);
    const deepCard = paidDraw?.paidDrawCard || input.card;
    const deepValue = definition.id === 'pick-of-the-deep' && deepCard ? getRuleCardValue(deepCard, 'table') : null;
    const emptyDeepDraw = deepValue !== null && !REAGENTS.some(row => row.type === 'TITAN' && row.baseRarity <= deepValue);
    if (['rug-of-wonders', 'catch-of-the-day', 'take-clippings', 'pick-of-the-deep'].includes(definition.id)) {
      // p.61: a low draw still pays the diver; nothing usable is recovered.
      if (emptyDeepDraw && !input.selectedReagentId && !input.selectedPreparationId) {
        messages.push('쓸 만한 티탄 영약재를 건지지 못했습니다. 잠수 비용 장신구 2개는 지불합니다.');
      } else {
        if (!item) return { status: 'invalid', value: null, messages: ['Select a canonical Reagent and Preparation.'] };
        const reagent = REAGENT_BY_ID.get(item.canonicalReagentId!);
        if (definition.id === 'rug-of-wonders' && reagent!.baseRarity > 9) return { status: 'invalid', value: null, messages: ['Rug of Wonders is limited to Reagents with Base Rarity 9 or lower.'] };
        if (definition.id === 'catch-of-the-day' && reagent!.canonicalName !== (input.option === 'big' ? 'Big Fish' : 'Small Fish')) {
          return { status: 'invalid', value: null, messages: ['Catch of the Day must match the selected fish size and price.'] };
        }
        if (definition.id === 'take-clippings' && reagent!.type !== 'PLANT') return { status: 'invalid', value: null, messages: ['Take Clippings requires a Plant Reagent.'] };
        if (definition.id === 'pick-of-the-deep') {
          if (deepValue === null || reagent!.type !== 'TITAN' || reagent!.baseRarity > deepValue) return { status: 'invalid', value: null, messages: ['Pick of the Deep requires a Titan Reagent no rarer than the drawn card.'] };
        }
        next = { ...next, inventory: [...next.inventory, item] };
      }
    }
  }

  if (paidDraw) next = { ...next, pendingServices: next.pendingServices.map(row => row.transactionId === paidDraw.transactionId ? { ...row, status: 'completed' } : row) };

  if (definition.duration === 'once-per-journey') next = { ...next, usedJourneyServiceIds: [...next.usedJourneyServiceIds, definition.id] };
  const event: EngineJournalEvent = { id: `${input.transactionId}:journal`, type: 'downtime', title: definition.name, text: [input.journalNote, ...messages].join('\n'), authorship: 'player', playerMemory: input.journalNote };
  next = { ...next, journalEvents: [...next.journalEvents, event], appliedTransactionIds: [...next.appliedTransactionIds, input.transactionId] };
  return { status: pendingService ? 'manual' : 'resolved', value: { transactionId: input.transactionId, service: definition, nextState: next, pendingService, messages }, messages };
};

export const consumeGuildServiceMove = (input: {
  transactionId: string;
  state: ServiceRuntimeState;
  destinationId: string;
  destinationRegion: Region | 'Soar';
  mode: 'move' | 'soar';
  pathCount: number;
}): { status: 'resolved' | 'invalid'; value: ServiceMoveOutcome | null; messages: string[] } => {
  if (!input.transactionId || input.state.appliedTransactionIds.includes(input.transactionId)) {
    return { status: 'invalid', value: null, messages: ['Service Move transaction is missing or already applied.'] };
  }
  const pendingMove = input.state.pendingServices.find(service =>
    service.status === 'pending-move' && ['hitch-a-ride', 'taxi-service'].includes(service.serviceId)
  );
  let skipTravelEncounter = false;
  let protectNegativeEncounter = false;
  if (pendingMove?.serviceId === 'hitch-a-ride') {
    const target = pendingMove.targetIds[0];
    if (target && target !== input.destinationId) return { status: 'invalid', value: null, messages: ['Hitch a Ride must end at its recorded destination.'] };
    if (input.mode !== 'move' || input.pathCount < 1 || input.pathCount > 5 || input.destinationRegion !== 'Meadow') {
      return { status: 'invalid', value: null, messages: ['Hitch a Ride travels up to 5 Paths and must end in a Meadow Location.'] };
    }
    skipTravelEncounter = true;
  }
  if (pendingMove?.serviceId === 'taxi-service') {
    if (input.mode !== 'soar') return { status: 'invalid', value: null, messages: ['Taxi Service must be consumed by a Soar Move.'] };
    protectNegativeEncounter = true;
  }
  const pendingServices = input.state.pendingServices.map(service => service.transactionId === pendingMove?.transactionId
    ? { ...service, status: 'completed' as const }
    : service);
  const weatherProtectionActive = input.state.weatherProtectionMoves > 0;
  const weatherProtectionMoves = Math.max(0, input.state.weatherProtectionMoves - 1);
  const pendingMoveName = pendingMove
    ? GUILD_SERVICE_BY_ID.get(pendingMove.serviceId)?.name || 'Guild Service'
    : null;
  // An ordinary Move, helped by no Guild, leaves nothing to tell.
  const events: EngineJournalEvent[] = pendingMoveName || weatherProtectionActive ? [{
    id: `${input.transactionId}:journal`, type: 'travel', authorship: 'system', title: `${pendingMoveName || 'Forecast'} consumed`,
    text: weatherProtectionActive
      ? `${pendingMoveName ? `${pendingMoveName} completed. ` : ''}Forecast protection remaining: ${weatherProtectionMoves}.`
      : `${pendingMoveName} completed`
  }] : [];
  return {
    status: 'resolved',
    value: {
      nextState: {
        ...input.state,
        pendingServices,
        weatherProtectionMoves,
        weatherProtectionActive,
        appliedTransactionIds: [...input.state.appliedTransactionIds, input.transactionId],
        journalEvents: [...input.state.journalEvents, ...events]
      },
      skipTravelEncounter,
      protectNegativeEncounter,
      consumedServiceId: pendingMove?.serviceId || null
    },
    messages: []
  };
};

const commitServiceState = (
  transactionId: string,
  state: ServiceRuntimeState,
  title: string,
  text: string,
  update: Partial<ServiceRuntimeState>
): ServiceStateResolution => {
  if (!transactionId || state.appliedTransactionIds.includes(transactionId)) {
    return { status: 'invalid', value: null, messages: ['Service transaction is missing or already applied.'] };
  }
  return {
    status: 'resolved',
    value: {
      ...state,
      ...update,
      appliedTransactionIds: [...state.appliedTransactionIds, transactionId],
      journalEvents: [...state.journalEvents, { id: `${transactionId}:journal`, type: 'travel', title, text }]
    },
    messages: []
  };
};

/**
 * p.59: "You must end in a Meadow Location." With no Meadow left within 5 Paths the ride cannot be
 * taken at all, so what was paid for it comes back.
 */
export const refundHitchedRide = (input: { transactionId: string; state: ServiceRuntimeState; discount: number }): ServiceStateResolution => {
  const ride = input.state.pendingServices.find(row => row.serviceId === 'hitch-a-ride' && row.status === 'pending-move');
  if (!ride) return { status: 'invalid', value: null, messages: ['기다리는 마차가 없어요.'] };
  const paid = Math.max(0, (GUILD_SERVICE_BY_ID.get('hitch-a-ride')?.cost as number) - input.discount);
  return commitServiceState(
    input.transactionId, input.state, '농부의 마차',
    `갈 만한 초원이 없어 농부는 마차를 돌렸어요.${paid > 0 ? ` 치렀던 장신구 ${paid}개를 돌려받았어요.` : ''}`,
    { trinkets: input.state.trinkets + paid, pendingServices: input.state.pendingServices.map(row => row === ride ? { ...row, status: 'completed' as const } : row) }
  );
};

export const consumeGuildServiceTravelReroll = (input: {
  transactionId: string;
  state: ServiceRuntimeState;
}): ServiceStateResolution => {
  if (input.state.travelEncounterRerolls < 1) {
    return { status: 'invalid', value: null, messages: ['No News From The Trail choice remains.'] };
  }
  return commitServiceState(
    input.transactionId,
    input.state,
    'News From The Trail used',
    'Selected one of two Travel Encounter cards before reaching the Journey destination.',
    { travelEncounterRerolls: input.state.travelEncounterRerolls - 1 }
  );
};

export const consumeGuildServiceMissive = (input: {
  transactionId: string;
  state: ServiceRuntimeState;
  settlementId: string;
}): ServiceStateResolution => {
  if (!input.state.missiveSettlementIds.includes(input.settlementId)) {
    return { status: 'invalid', value: null, messages: ['This Settlement has no pending Guild Missive.'] };
  }
  return commitServiceState(
    input.transactionId,
    input.state,
    'Send a Missive used',
    `Selected the Ailment at ${input.state.graph[input.settlementId]?.name || input.settlementId}.`,
    { missiveSettlementIds: input.state.missiveSettlementIds.filter(id => id !== input.settlementId) }
  );
};

export const resolveGuildServiceJourneyStart = (input: {
  transactionId: string;
  state: ServiceRuntimeState;
}): ServiceStateResolution => commitServiceState(
  input.transactionId,
  input.state,
  'Guild Services ready for Journey',
  'Reset once-per-Journey Service use while preserving purchased Move and Settlement effects.',
  { usedJourneyServiceIds: [] }
);

export const resolveGuildServiceJourneyEnd = (input: {
  transactionId: string;
  state: ServiceRuntimeState;
}): ServiceStateResolution => commitServiceState(
  input.transactionId,
  input.state,
  'Journey Guild Services closed',
  'Expired unused News From The Trail choices at the Journey destination.',
  { travelEncounterRerolls: 0, usedJourneyServiceIds: [] }
);

export const completeGuildServiceDelivery = (input: {
  transactionId: string;
  state: ServiceRuntimeState;
  serviceTransactionId: string;
  confirmExternalDelivery?: boolean;
}): GuildServiceResolution => {
  if (!input.transactionId || input.state.appliedTransactionIds.includes(input.transactionId)) {
    return { status: 'invalid', value: null, messages: ['Delivery transaction is missing or already applied.'] };
  }
  const delivery = input.state.pendingServices.find(service =>
    service.transactionId === input.serviceTransactionId && service.status === 'pending-delivery'
  );
  if (!delivery) return { status: 'invalid', value: null, messages: ['Pending Guild delivery was not found.'] };
  const definition = GUILD_SERVICE_BY_ID.get(delivery.serviceId);
  if (!definition) return { status: 'invalid', value: null, messages: ['Unknown Guild delivery.'] };
  let inventory = input.state.inventory;
  if (delivery.serviceId === 'retrieval') {
    if (input.state.currentLocationId !== delivery.targetIds[0]) {
      return { status: 'invalid', value: null, messages: ['Retrieval is collected only at the recorded Settlement.'] };
    }
    const item = delivery.retrievedFrom && delivery.requestedItem?.id === delivery.retrievedFrom.itemId
      ? structuredClone(delivery.requestedItem)
      : delivery.requestedItem && validRetrievalItem(delivery.requestedItem)
      // Honour already-paid commissions from older saves, but never allow
      // new arbitrary-item requests through resolveGuildService.
      ? { ...structuredClone(delivery.requestedItem), id: `${delivery.transactionId}:item` }
      : makeInventoryItem({
      transactionId: delivery.transactionId,
      state: input.state,
      serviceId: delivery.serviceId,
      selectedReagentId: delivery.selectedReagentId,
      selectedPreparationId: delivery.selectedPreparationId,
      journalNote: delivery.journalNote
    });
    if (!item) return { status: 'invalid', value: null, messages: ['Retrieval is missing its canonical Reagent and Preparation.'] };
    const existing = inventory.find(row => row.id === item.id);
    inventory = existing && delivery.retrievedFrom
      ? inventory.map(row => row.id === item.id ? { ...row, quantity: (row.quantity || 1) + (item.quantity || 1) } : row)
      : existing ? inventory : [...inventory, item];
  } else if (delivery.serviceId === 'send-package' && !input.confirmExternalDelivery) {
    return { status: 'invalid', value: null, messages: ['Confirm that the recipient entered a Settlement or City before completing Send Package.'] };
  }
  const pendingServices = input.state.pendingServices.map(service => service.transactionId === delivery.transactionId
    ? { ...service, status: 'completed' as const }
    : service);
  const event: EngineJournalEvent = {
    id: `${input.transactionId}:journal`, type: 'downtime', authorship: 'system', title: `${definition.name} completed`,
    text: delivery.serviceId === 'retrieval'
      ? `Collected the requested item at ${input.state.currentLocationName}.`
      : 'The recipient confirmed arrival at a Settlement or City and received the package.'
  };
  const nextState = {
    ...input.state,
    inventory,
    ...(delivery.requestedToolState ? { toolStates: [
      ...(input.state.toolStates || []).filter(row => row.instanceId !== delivery.requestedToolState!.instanceId),
      structuredClone(delivery.requestedToolState)
    ] } : {}),
    pendingServices,
    appliedTransactionIds: [...input.state.appliedTransactionIds, input.transactionId],
    journalEvents: [...input.state.journalEvents, event]
  };
  return { status: 'resolved', value: { transactionId: input.transactionId, service: definition, nextState, pendingService: null, messages: [] }, messages: [] };
};

/** Collect every commission at this stop, including after a save/reload. */
export const collectGuildRetrievalsAtLocation = (state: ServiceRuntimeState, transactionId: string): ServiceRuntimeState => {
  let next = state;
  for (const delivery of state.pendingServices.filter(row => row.serviceId === 'retrieval'
    && row.status === 'pending-delivery' && row.targetIds[0] === state.currentLocationId)) {
    const result = completeGuildServiceDelivery({
      transactionId: `${transactionId}:${delivery.transactionId}`,
      state: next,
      serviceTransactionId: delivery.transactionId
    });
    if (result.value) next = result.value.nextState;
  }
  return next;
};

export const restoreSeasonalServiceMutations = (state: ServiceRuntimeState, season: Season): ServiceRuntimeState => {
  if (season !== 'Spring') return state;
  const graph = cloneGraph(state.graph);
  const mapMutations = state.mapMutations.map(mutation => {
    if (!mutation.active || mutation.kind !== 'temporary-region' || mutation.restoredAtSeason !== 'Spring') return mutation;
    const nodeId = mutation.nodeIds[0];
    if (graph[nodeId] && mutation.previousRegion) graph[nodeId] = { ...graph[nodeId], region: mutation.previousRegion };
    return { ...mutation, active: false };
  });
  const restoredCurrentRegion = graph[state.currentLocationId]?.region;
  return {
    ...state,
    graph,
    mapMutations,
    currentRegion: restoredCurrentRegion && restoredCurrentRegion !== 'Soar' ? restoredCurrentRegion : state.currentRegion
  };
};
