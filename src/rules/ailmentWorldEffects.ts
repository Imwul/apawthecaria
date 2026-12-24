import type { Season } from './types';

/**
 * Persistent world changes that Ailment Outcomes and Consequences leave on the
 * map (pp.104-115). Each one is stored in `manualConditions` as an
 * `ailment-world:` token so the move, Forage and Barter guards can read it
 * without parsing translated prose. Seasonal tokens carry the number of
 * Season changes they survive and are retired by
 * `advanceAilmentWorldConditionsForSeason`.
 */

export const AILMENT_WORLD_OWNERS = {
  snailAils: 'ailment-snail-ails',
  groundhog: 'ailment-groundhog-syndrome',
  stingshock: 'ailment-stingshock',
  wingbreak: 'ailment-wingbreak',
  titanTouched: 'ailment-titan-touched',
  trowelTrouble: 'ailment-trowel-trouble',
  tickbitten: 'ailment-tickbitten-twice-shy',
  souredDough: 'ailment-soured-dough',
  mawfoam: 'ailment-mawfoam',
  lockjaw: 'ailment-lockjaw',
  longDrop: 'ailment-long-drop',
  pawRot: 'ailment-paw-rot',
  theRuns: 'ailment-the-runs',
  herbivorous: 'ailment-herbivorous-tendencies',
  hunted: 'ailment-hunted'
} as const;

export const AILMENT_WORLD_INPUTS = {
  settlement: 'ailment-world-settlement',
  ruin: 'ailment-world-ruin',
  ruinLinkA: 'ailment-world-ruin-link-1',
  ruinLinkB: 'ailment-world-ruin-link-2',
  pathEnd: 'ailment-world-path-end',
  potency: 'ailment-world-potency'
} as const;

export const TROWEL_POTENCY_OPTIONS = ['약효 3 영약재로 치료함 · 새 경로를 냄', '약효 3 영약재를 쓰지 않음'] as const;

/** p.99: no Foraging Points until this rash is cured. Followed by the id of the patient it was started under. */
export const TITAN_RASH_FORAGING_LOCK = 'encounter-remedy:titan-rash-foraging-lock';

/** The rash that was not cured yet, whether it is being treated now or was left for later. */
export const hasTitanRash = (conditions: readonly string[] | undefined): boolean =>
  (conditions || []).some(condition => condition.startsWith(`${TITAN_RASH_FORAGING_LOCK}:`));

const PREFIX = 'ailment-world:';

const AILMENT_WORLD_KINDS = [
  'snail-quarantine', 'groundhog-no-barter-social', 'groundhog-no-plant-insect',
  'stingshock-no-bee-hive', 'titan-rarity-plus-1', 'tickbitten-return-pair',
  'paw-rot-only', 'woeful-waters', 'regional-service-gone', 'thickblood-cheaper',
  'location-ban', 'path-closed', 'location-removed', 'air-taxi-gone', 'paw-rot-grateful-trinket'
] as const;
type AilmentWorldKind = typeof AILMENT_WORLD_KINDS[number];

/** Written while standing at the place itself: the "next visit" begins only after leaving it. */
const AFTER_LEAVING = 'after-leaving';

interface ParsedAilmentWorldCondition {
  kind: AilmentWorldKind;
  locationId: string | null;
  seasonsLeft: number | null;
  afterLeaving: boolean;
  raw: string;
}

const token = (kind: AilmentWorldKind, locationId: string | null, seasons: number | null, afterLeaving = false): string =>
  `${PREFIX}${kind}${afterLeaving ? `:${AFTER_LEAVING}` : ''}${locationId ? `:@${locationId}` : ''}${seasons !== null ? `:seasons:${seasons}` : ''}`;

export const ailmentWorldCondition = {
  /** p.113 Snail Ails: the nearest Settlement cannot be visited until the next Season. */
  snailQuarantine: (settlementId: string) => token('snail-quarantine', settlementId, 1),
  /** p.107 Groundhog (Spring/Summer): no Barter or social events here until the end of next Season. */
  groundhogNoBarterSocial: (locationId: string) => token('groundhog-no-barter-social', locationId, 2),
  /** p.107 Groundhog (Autumn/Winter): no Plant/Insect Forage within 2 Paths until the end of next Season. */
  groundhogNoPlantInsect: (centerId: string) => token('groundhog-no-plant-insect', centerId, 2),
  /** p.112 Stingshock: Bee and Hive Reagents are permanently Unavailable here. */
  stingshockNoBeeHive: (locationId: string) => token('stingshock-no-bee-hive', locationId, null),
  /** p.114 Titan Touched: every Titan Reagent's Rarity is +1 until the end of next Season. */
  titanRarityPlusOne: () => token('titan-rarity-plus-1', null, 2),
  /** p.113 Tickbitten: the next visit to this Settlement replaces the Ailment draw with two Tickbitten cases. */
  tickbittenReturnPair: (settlementId: string, here = false) => token('tickbitten-return-pair', settlementId, null, here),
  /** p.110 Paw Rot: the next visit here can only try to resolve Paw Rot. */
  pawRotOnly: (locationId: string, here = false) => token('paw-rot-only', locationId, null, here),
  /** p.113 The Runs: the next visit to this Settlement must resolve an Intermediate Ailment (Woeful Waters is never printed). */
  woefulWaters: (settlementId: string, here = false) => token('woeful-waters', settlementId, null, here),
  /** p.108 Herbivorous Tendencies: this Settlement has lost its regional Service for good. */
  regionalServiceGone: (settlementId: string) => token('regional-service-gone', settlementId, null),
  /** p.108 Hunted: Thickblood Services cost 1 less for good, once for every time it happens. */
  thickbloodCheaper: (time: number) => token('thickblood-cheaper', String(time), null),
  /** p.110 Paw Rot (PRESERVED Remedy): the next time you come through here, a grateful patient gives 1 Trinket. */
  pawRotGratefulTrinket: (locationId: string) => token('paw-rot-grateful-trinket', locationId, null),
  /** p.39 Tangible Effect: this character may not enter or move through the Location. */
  locationBan: (locationId: string) => token('location-ban', locationId, null),
  /** p.39 Tangible Effect: a Path removed from the map. */
  pathClosed: (from: string, to: string) => token('path-closed', [from, to].sort().join('|'), null),
  /** p.108 Lockjaw, p.109 Mawfoam: a Location taken off the map for good. */
  locationRemoved: (locationId: string) => token('location-removed', locationId, null),
  /** p.109 Long Drop: the Air Taxi never flies again. */
  airTaxiGone: () => token('air-taxi-gone', null, null),
  /** p.115 Wingbreak: Barter Rarity +2 for the rest of this Season (consumed by barterEngine). */
  wingbreak: (season: Season) => `wingbreak:barter-rarity-plus-2:${season}`,
  /** p.112 Soured Dough: when no case was cured the next Remedy earns 0 Trinkets. */
  souredDough: () => SOURED_DOUGH_CONDITION
};

export const SOURED_DOUGH_CONDITION = 'soured-dough:next-remedy-trinkets-zero';

export const parseAilmentWorldCondition = (condition: string): ParsedAilmentWorldCondition | null => {
  // Manual resolutions may prefix the token with `manual:<owner>:`.
  const start = condition.indexOf(PREFIX);
  if (start < 0) return null;
  const body = condition.slice(start + PREFIX.length).split(':');
  const kind = body[0] as AilmentWorldKind;
  if (!AILMENT_WORLD_KINDS.includes(kind)) return null;
  let locationId: string | null = null;
  let seasonsLeft: number | null = null;
  for (let index = 1; index < body.length; index += 1) {
    const part = body[index];
    if (part === 'seasons') {
      const value = Number(body[index + 1]);
      seasonsLeft = Number.isFinite(value) ? value : null;
      index += 1;
    } else if (part.startsWith('@')) {
      // Location ids may themselves contain ':'; rejoin until the season marker.
      const rest = [part.slice(1)];
      while (index + 1 < body.length && body[index + 1] !== 'seasons') {
        index += 1;
        rest.push(body[index]);
      }
      locationId = rest.join(':');
    }
  }
  return { kind, locationId, seasonsLeft, afterLeaving: body[1] === AFTER_LEAVING, raw: condition };
};

const active = (conditions: readonly string[] | undefined) =>
  (conditions || []).map(parseAilmentWorldCondition).filter((row): row is ParsedAilmentWorldCondition => Boolean(row));

export const isSettlementQuarantined = (conditions: readonly string[] | undefined, locationId: string): boolean =>
  active(conditions).some(row => row.kind === 'snail-quarantine' && row.locationId === locationId);

export const isLocationBanned = (conditions: readonly string[] | undefined, locationId: string): boolean =>
  active(conditions).some(row => row.kind === 'location-ban' && row.locationId === locationId);

export const isLocationRemoved = (conditions: readonly string[] | undefined, locationId: string): boolean =>
  active(conditions).some(row => row.kind === 'location-removed' && row.locationId === locationId);

export const isAirTaxiGone = (conditions: readonly string[] | undefined): boolean =>
  active(conditions).some(row => row.kind === 'air-taxi-gone');

export const isPathClosed = (conditions: readonly string[] | undefined, from: string, to: string): boolean => {
  const pair = [from, to].sort().join('|');
  return active(conditions).some(row => row.kind === 'path-closed' && row.locationId === pair);
};

export const isBarterSocialBanned = (conditions: readonly string[] | undefined, locationId: string): boolean =>
  active(conditions).some(row => row.kind === 'groundhog-no-barter-social' && row.locationId === locationId);

export const isBeeHiveUnavailableAt = (conditions: readonly string[] | undefined, locationId: string): boolean =>
  active(conditions).some(row => row.kind === 'stingshock-no-bee-hive' && row.locationId === locationId);

export const titanRarityAilmentModifier = (conditions: readonly string[] | undefined): number =>
  active(conditions).some(row => row.kind === 'titan-rarity-plus-1') ? 1 : 0;

/** What the next patient at a place already has, so the cards are not asked. */
export type NextVisitRule =
  | { kind: 'paw-rot-only' | 'tickbitten-return-pair'; ailmentId: string; copies: number }
  | { kind: 'woeful-waters'; severity: 'intermediate'; copies: number };

const NEXT_VISIT_RULES: Partial<Record<AilmentWorldKind, NextVisitRule>> = {
  'paw-rot-only': { kind: 'paw-rot-only', ailmentId: AILMENT_WORLD_OWNERS.pawRot, copies: 1 },
  'tickbitten-return-pair': { kind: 'tickbitten-return-pair', ailmentId: AILMENT_WORLD_OWNERS.tickbitten, copies: 2 },
  'woeful-waters': { kind: 'woeful-waters', severity: 'intermediate', copies: 1 }
};

const waitingHere = (condition: string, locationId: string) => {
  const row = parseAilmentWorldCondition(condition);
  return row && !row.afterLeaving && row.locationId === locationId ? NEXT_VISIT_RULES[row.kind] || null : null;
};

/** What this visit brings. "The only ailment you can try to resolve" (p.110) goes before anything else that waits. */
export const nextVisitAt = (conditions: readonly string[] | undefined, locationId: string): NextVisitRule | null => {
  const waiting = (conditions || []).map(condition => waitingHere(condition, locationId)).filter((row): row is NextVisitRule => Boolean(row));
  return waiting.find(row => row.kind === 'paw-rot-only') || waiting[0] || null;
};

/** One Patient has been met. Paw Rot stays the only Ailment until this visit is over. */
export const consumeNextVisit = (conditions: readonly string[], locationId: string): string[] => {
  const rule = nextVisitAt(conditions, locationId);
  if (!rule || rule.kind === 'paw-rot-only') return [...conditions];
  const met = conditions.findIndex(condition => waitingHere(condition, locationId)?.kind === rule.kind);
  return conditions.filter((_, index) => index !== met);
};

/** Leaving a place: coming back to it from now on is the "next visit", and a visit of nothing but Paw Rot is over. */
export const leavePlace = (conditions: readonly string[], locationId: string): string[] => conditions
  .filter(condition => waitingHere(condition, locationId)?.kind !== 'paw-rot-only')
  .map(condition => {
    const row = parseAilmentWorldCondition(condition);
    return row?.afterLeaving && row.locationId === locationId ? condition.replace(`:${AFTER_LEAVING}`, '') : condition;
  });

export const isRegionalServiceGone = (conditions: readonly string[] | undefined, locationId: string): boolean =>
  active(conditions).some(row => row.kind === 'regional-service-gone' && row.locationId === locationId);

/** Trinkets taken off every Thickblood Service. */
export const thickbloodDiscount = (conditions: readonly string[] | undefined): number =>
  new Set(active(conditions).filter(row => row.kind === 'thickblood-cheaper').map(row => row.locationId)).size;

/**
 * p.110 Paw Rot: pay out every grateful-patient Trinket waiting at a Location this Move came
 * through (route stops after the origin) and retire those tokens.
 */
export const collectPawRotGratefulTrinkets = (
  conditions: readonly string[],
  routeLocationIds: readonly string[]
): { conditions: string[]; trinkets: number; locationIds: string[] } => {
  const passed = new Set(routeLocationIds);
  const locationIds: string[] = [];
  const kept = conditions.filter(condition => {
    const row = parseAilmentWorldCondition(condition);
    if (row?.kind === 'paw-rot-grateful-trinket' && row.locationId && passed.has(row.locationId)) {
      locationIds.push(row.locationId);
      return false;
    }
    return true;
  });
  return { conditions: kept, trinkets: locationIds.length, locationIds };
};

export const BEE_HIVE_REAGENT_IDS = new Set(['reagent-beehive', 'reagent-honeybees']);

export interface AilmentWorldGraphNode {
  neighbors: readonly string[];
  kind?: string;
  label?: string;
}

export type AilmentWorldGraph = Record<string, AilmentWorldGraphNode>;

/** Breadth-first distances in Paths, capped at `maxDistance`. */
export const pathDistancesFrom = (graph: AilmentWorldGraph, from: string, maxDistance: number): Map<string, number> => {
  const distances = new Map<string, number>();
  if (!graph[from]) return distances;
  distances.set(from, 0);
  let frontier = [from];
  for (let depth = 1; depth <= maxDistance && frontier.length > 0; depth += 1) {
    const next: string[] = [];
    for (const id of frontier) {
      for (const neighbor of graph[id]?.neighbors || []) {
        if (!graph[neighbor] || distances.has(neighbor)) continue;
        distances.set(neighbor, depth);
        next.push(neighbor);
      }
    }
    frontier = next;
  }
  return distances;
};

export const isPlantInsectForageBanned = (
  conditions: readonly string[] | undefined,
  locationId: string,
  graph: AilmentWorldGraph
): boolean => active(conditions).some(row => row.kind === 'groundhog-no-plant-insect'
  && row.locationId
  && pathDistancesFrom(graph, row.locationId, 2).has(locationId));

const isSettlementKind = (kind?: string) => kind === 'settlement' || kind === 'city';

/** The nearest Settlement or City by Path count; the current Location counts when it is one. */
export const nearestSettlementId = (graph: AilmentWorldGraph, from: string): string | null => nearestSettlementIds(graph, from)[0] || null;
/** More than one when several are equally near; then the player says which. */
export const nearestSettlementIds = (graph: AilmentWorldGraph, from: string): string[] => nearestAllOfKind(graph, from, isSettlementKind);

const nearestAllOfKind = (graph: AilmentWorldGraph, from: string, fits: (kind?: string) => boolean): string[] => {
  if (!graph[from]) return [];
  if (fits(graph[from].kind)) return [from];
  const found = [...pathDistancesFrom(graph, from, 60)].filter(([id]) => id !== from && fits(graph[id]?.kind));
  const nearest = Math.min(...found.map(([, distance]) => distance));
  return found.filter(([, distance]) => distance === nearest).map(([id]) => id).sort();
};
const nearestOfKind = (graph: AilmentWorldGraph, from: string, fits: (kind?: string) => boolean): string | null =>
  nearestAllOfKind(graph, from, fits)[0] || null;

/** Retires or ages seasonal Ailment world effects at a Season change. */
export const advanceAilmentWorldConditionsForSeason = (conditions: readonly string[]): string[] => conditions.flatMap(condition => {
  const row = parseAilmentWorldCondition(condition);
  if (!row || row.seasonsLeft === null) return [condition];
  if (row.seasonsLeft <= 1) return [];
  return [condition.replace(/:seasons:\d+$/, `:seasons:${row.seasonsLeft - 1}`)];
});

export interface AilmentWorldResolutionInput {
  ownerId: string;
  trigger: string;
  season: Season;
  currentLocationId: string;
  graph: AilmentWorldGraph;
  /** Map ids chosen in the manual panel, keyed by input id. */
  targets: Partial<Record<string, string>>;
  inputValues: Record<string, unknown>;
  /** True when no Soured Dough case was cured. */
  noSiblingCured?: boolean;
  /** What is already in force, so the same Ruin is not taken away twice. */
  conditions?: readonly string[];
}

export interface AilmentWorldResolution {
  conditions: string[];
  /** Paths to add to the player's map. */
  paths: Array<{ from: string; to: string }>;
  /** Wild Location converted to a Titan Ruin. */
  ruinLocationId: string | null;
  notes: string[];
}

const nameOf = (graph: AilmentWorldGraph, id: string) => graph[id]?.label || id;

/**
 * Turns a resolved Ailment manual effect into the map/world tokens the rules
 * enforce. Returns null for owners that leave no persistent world change.
 */
export const resolveAilmentWorldEffect = (input: AilmentWorldResolutionInput): AilmentWorldResolution | null => {
  const { ownerId, trigger, graph } = input;
  const target = (id: string) => {
    const value = input.targets[id];
    return value && graph[value] ? value : null;
  };
  const settlement = () => target(AILMENT_WORLD_INPUTS.settlement) || nearestSettlementId(graph, input.currentLocationId);
  const empty: AilmentWorldResolution = { conditions: [], paths: [], ruinLocationId: null, notes: [] };

  if (ownerId === AILMENT_WORLD_OWNERS.snailAils && trigger === 'treatment-failure') {
    const id = settlement();
    if (!id) return { ...empty, notes: ['길이 이어진 정착지가 없어서 격리할 곳을 찾지 못했어요.'] };
    return { ...empty, conditions: [ailmentWorldCondition.snailQuarantine(id)], notes: [`${nameOf(graph, id)} 격리 · 다음 계절이 시작될 때까지 방문할 수 없습니다.`] };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.groundhog && trigger === 'treatment-failure') {
    if (input.season === 'Spring' || input.season === 'Summer') {
      const ids = [...new Set([input.currentLocationId, settlement()].filter((id): id is string => Boolean(id && graph[id])))];
      return {
        ...empty,
        conditions: ids.map(ailmentWorldCondition.groundhogNoBarterSocial),
        notes: [`${ids.map(id => nameOf(graph, id)).join(', ')} · 다음 계절이 끝날 때까지 물물교환과 사교 행사를 할 수 없습니다.`]
      };
    }
    return {
      ...empty,
      conditions: [ailmentWorldCondition.groundhogNoPlantInsect(input.currentLocationId)],
      notes: [`${nameOf(graph, input.currentLocationId)}에서 2경로 이내 · 다음 계절이 끝날 때까지 식물·곤충 영약재를 채집할 수 없습니다.`]
    };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.stingshock && trigger === 'treatment-failure') {
    return {
      ...empty,
      conditions: [ailmentWorldCondition.stingshockNoBeeHive(input.currentLocationId)],
      notes: [`${nameOf(graph, input.currentLocationId)} · 벌·벌집 영약재를 영구히 구할 수 없습니다.`]
    };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.mawfoam && trigger === 'treatment-failure') {
    return {
      ...empty,
      conditions: [ailmentWorldCondition.locationRemoved(input.currentLocationId)],
      notes: [`${nameOf(graph, input.currentLocationId)} · 모두 떠나 버려진 곳이 되었습니다. 한번 떠나면 다시 들어갈 수 없습니다.`]
    };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.lockjaw && trigger === 'treatment-failure') {
    const standing = Object.fromEntries(Object.entries(graph).map(([id, node]) =>
      [id, isLocationRemoved(input.conditions, id) ? { ...node, kind: 'removed' } : node]));
    const id = nearestOfKind(standing, input.currentLocationId, kind => kind === 'ruin');
    if (!id) return { ...empty, notes: ['길이 이어진 티탄 유적이 없어서 막을 곳을 찾지 못했어요.'] };
    return { ...empty, conditions: [ailmentWorldCondition.locationRemoved(id)], notes: [`${nameOf(graph, id)} · 길드들이 유적을 막았습니다. 다시 들어갈 수 없습니다.`] };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.longDrop && trigger === 'treatment-failure') {
    return { ...empty, conditions: [ailmentWorldCondition.airTaxiGone()], notes: ['독수리 볼드하트가 일을 그만두었습니다. 독수리 택시를 더는 부를 수 없습니다.'] };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.wingbreak && trigger === 'treatment-failure') {
    return { ...empty, conditions: [ailmentWorldCondition.wingbreak(input.season)], notes: ['이번 계절이 끝날 때까지 모든 물물교환 희귀도 +2.'] };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.souredDough && trigger === 'treatment-failure') {
    return input.noSiblingCured
      ? { ...empty, conditions: [SOURED_DOUGH_CONDITION], notes: ['다음 치료제 보상은 장신구 0개입니다.'] }
      : null;
  }
  if (ownerId === AILMENT_WORLD_OWNERS.titanTouched && trigger === 'treatment-failure') {
    return { ...empty, conditions: [ailmentWorldCondition.titanRarityPlusOne()], notes: ['다음 계절이 끝날 때까지 모든 티탄 영약재 희귀도 +1.'] };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.titanTouched && trigger === 'treatment-success') {
    const ruin = target(AILMENT_WORLD_INPUTS.ruin);
    if (!ruin) return null;
    const links = [target(AILMENT_WORLD_INPUTS.ruinLinkA), target(AILMENT_WORLD_INPUTS.ruinLinkB)]
      .filter((id): id is string => Boolean(id && id !== ruin));
    return {
      ...empty,
      ruinLocationId: ruin,
      paths: [...new Set(links)].map(to => ({ from: ruin, to })),
      notes: [`${nameOf(graph, ruin)}을(를) 티탄 유적으로 표시하고 ${[...new Set(links)].map(id => nameOf(graph, id)).join(', ') || '연결할 위치 없음'}까지 경로를 이었습니다.`]
    };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.trowelTrouble && trigger === 'treatment-success') {
    if (input.inputValues[AILMENT_WORLD_INPUTS.potency] !== TROWEL_POTENCY_OPTIONS[0]) return null;
    const end = target(AILMENT_WORLD_INPUTS.pathEnd);
    if (!end || end === input.currentLocationId) return null;
    return {
      ...empty,
      paths: [{ from: input.currentLocationId, to: end }],
      notes: [`${nameOf(graph, input.currentLocationId)}에서 ${nameOf(graph, end)}까지 새 경로를 냈습니다.`]
    };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.tickbitten && trigger === 'treatment-failure') {
    const id = settlement();
    if (!id) return { ...empty, notes: ['길이 이어진 정착지가 없어서 다음에 들를 곳을 정하지 못했어요.'] };
    return {
      ...empty,
      conditions: [ailmentWorldCondition.tickbittenReturnPair(id, id === input.currentLocationId)],
      notes: [`${nameOf(graph, id)} 표시 · 다음에 들르면 질환을 뽑는 대신 진드기 물림 환자 2명을 동시에 치료합니다.`]
    };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.pawRot && trigger === 'treatment-failure') {
    return {
      ...empty,
      conditions: [ailmentWorldCondition.pawRotOnly(input.currentLocationId, true)],
      notes: [`${nameOf(graph, input.currentLocationId)} · 다음에 들르면 발썩음 병만 치료할 수 있습니다.`]
    };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.theRuns && trigger === 'treatment-failure') {
    const id = settlement();
    if (!id) return { ...empty, notes: ['길이 이어진 정착지가 없어서 다음에 들를 곳을 정하지 못했어요.'] };
    return {
      ...empty,
      conditions: [ailmentWorldCondition.woefulWaters(id, id === input.currentLocationId)],
      notes: [`${nameOf(graph, id)} 표시 · 다음에 들르면 중간 질환을 앓는 환자를 치료합니다.`]
    };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.herbivorous && trigger === 'treatment-failure') {
    if (graph[input.currentLocationId]?.kind !== 'settlement') return null;
    return {
      ...empty,
      conditions: [ailmentWorldCondition.regionalServiceGone(input.currentLocationId)],
      notes: [`${nameOf(graph, input.currentLocationId)} · 지역 서비스가 영구히 사라졌습니다.`]
    };
  }
  if (ownerId === AILMENT_WORLD_OWNERS.hunted && trigger === 'treatment-failure') {
    return {
      ...empty,
      conditions: [ailmentWorldCondition.thickbloodCheaper(thickbloodDiscount(input.conditions) + 1)],
      notes: ['위협 제거(Scare Tactics) 값이 영구히 1 내려갑니다.']
    };
  }
  return null;
};

/** What an Ailment has left on the map and in trade, as sentences. The caller settles the particles. */
export const describeAilmentWorldConditions = (
  conditions: readonly string[] | undefined,
  locationName: (id: string) => string,
  /** The Service only that region's Settlements have. */
  regionalService: (id: string) => string = () => ''
): string[] => [...new Set((conditions || []).map(condition => {
  if (condition === SOURED_DOUGH_CONDITION) return '다음 치료제로는 장신구를 받지 못해요.';
  if (hasTitanRash([condition])) return '티탄 발진이 나을 때까지 채집 포인트를 얻을 수 없어요.';
  if (condition.startsWith('wingbreak:barter-rarity-plus-2:')) return '이번 계절이 끝날 때까지 물물교환할 때 모든 희귀도가 2 높아요.';
  const row = parseAilmentWorldCondition(condition);
  if (!row) return '';
  const where = row.locationId ? locationName(row.locationId) : '';
  const until = row.seasonsLeft === 1 ? '이번 계절이 끝날 때까지 ' : row.seasonsLeft === 2 ? '다음 계절이 끝날 때까지 ' : '';
  switch (row.kind) {
    case 'snail-quarantine': return `${where}은(는) 격리 중이에요. ${until}들를 수 없어요.`;
    case 'groundhog-no-barter-social': return `${where}은(는) 일찍 겨울잠에 들었어요. ${until}물물교환도 사교 조우도 할 수 없어요.`;
    case 'groundhog-no-plant-insect': return `${until}${where}에서 2경로 안에서는 식물과 곤충 영약재를 찾을 수 없어요.`;
    case 'stingshock-no-bee-hive': return `${where}에서는 벌과 벌집 영약재를 영영 구할 수 없어요.`;
    case 'titan-rarity-plus-1': return `보물 열풍이 불어, ${until}모든 티탄 영약재의 희귀도가 1 높아요.`;
    case 'tickbitten-return-pair': return `${where}에 다음에 들르면 진드기 물림 환자 둘을 함께 돌봐야 해요.`;
    case 'paw-rot-only': return `${where}에 다음에 들르면 발썩음 병만 치료할 수 있어요.`;
    case 'woeful-waters': return `${where}에 다음에 들르면 중간 질환을 앓는 환자를 돌봐야 해요.`;
    case 'regional-service-gone': return `${where}에서는 ${regionalService(row.locationId || '') || '지역 서비스'}을(를) 영영 부탁할 수 없어요.`;
    case 'thickblood-cheaper': return `큰짐승에게 복수를 맹세한 이가 있어, 위협 제거(Scare Tactics) 값이 영영 ${thickbloodDiscount(conditions)} 싸졌어요.`;
    case 'paw-rot-grateful-trinket': return `다음에 ${where}을(를) 지나면 고마운 환자가 장신구 1개를 줘요.`;
    case 'location-ban': return `이 약제사는 ${where}에 들어가거나 지나갈 수 없어요.`;
    case 'location-removed': return `${where}은(는) 지도에서 사라졌어요. 한번 떠나면 다시 들어갈 수 없어요.`;
    case 'air-taxi-gone': return '독수리 택시는 더는 부를 수 없어요.';
    case 'path-closed': return `${(row.locationId || '').split('|').map(locationName).join(' ↔ ')} 경로가 사라졌어요.`;
    default: return '';
  }
}))].filter(Boolean);
