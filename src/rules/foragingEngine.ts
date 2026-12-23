import { getRuleCardValue, type RuleCard } from './cards';
import { BEAR_SCURRY_ENCOUNTER, STORM_FRONT_ENCOUNTER, findEncounter } from './data/encounters';
import { areToolForagingPointsSuppressed, consumeBaseCampSwap, stormFrontResult } from './encounterConditionRuntime';
import { REAGENT_BY_ID, REAGENTS } from './data/reagents';
import type { EngineInventoryItem, GameplayLocationType } from './gameplay';
import type { PatientState } from './state';
import type { Availability, EncounterDefinition, ReagentDefinition, ReagentPreparation, Season, TravelRegion } from './types';
import { resolveToolEffects, type CanonicalToolState } from './toolEngine';
import { replacementInventoryItem, type AlternativeAcquisition } from './leaveEngine';
import { preparationForInventory } from './inventoryPreparation';
import { applyBearDeference } from './encounterEngine';

export interface ForagingPartSelection {
  preparationId: string;
  quantity: number;
}

export interface ForagingEngineState {
  season: Season;
  currentRegion: Exclude<TravelRegion, 'Soar'>;
  currentLocationType: GameplayLocationType;
  adjacentRegions?: Array<Exclude<TravelRegion, 'Soar'>>;
  foragingPoints: number;
  inventory: EngineInventoryItem[];
  toolIds: string[];
  tools?: CanonicalToolState[];
  patient?: PatientState | null;
  conditions?: string[];
}

export interface ForagingEngineInput {
  transactionId: string;
  state: ForagingEngineState;
  forageRegion: Exclude<TravelRegion, 'Soar'>;
  locationRelation: 'current' | 'adjacent';
  card: RuleCard;
  targetReagentId?: string;
  replacement?: AlternativeAcquisition;
  parts?: ForagingPartSelection[];
  spendForagingPoints?: boolean;
  rarityModifiers?: number;
  typeRarityModifiers?: Partial<Record<ReagentDefinition['type'], number>>;
  reagentRarityModifiers?: Partial<Record<string, number>>;
  /** Printed results that raise a whole Type to a fixed Rarity (White Out, p.165). */
  typeRarityFloors?: Partial<Record<ReagentDefinition['type'], number>>;
  /** p.176 Picked Clean: these Reagents cost at least this much here. */
  reagentRarityFloors?: Partial<Record<string, number>>;
  /** Multiplies the usual FP gain after Tool bonuses, then rounds down. */
  foragingPointGainMultiplier?: number;
  alwaysAvailableReagentIds?: string[];
  skipEncounter?: boolean;
  reagentTypeFilter?: ReagentDefinition['type'];
  source?: 'standard' | 'companion-wasp' | 'familiar-independent' | 'barrow-delve';
  gatherTimerId?: string;
  weatherProtectionActive?: boolean;
  declineGather?: boolean;
  /** A Towering bear Barrow is at this Location or one Path away (p.162). */
  bearScurryActive?: boolean;
}

export interface ForagingCandidate {
  reagentId: string;
  canonicalName: string;
  rarity: number;
  cardSuccess: boolean;
  automaticWithForagingPoints: boolean;
  gapCost: number;
}

export interface ForagingEngineOutcome {
  transactionId: string;
  nextState: ForagingEngineState;
  candidates: ForagingCandidate[];
  selectedReagentId: string | null;
  gatheredItems: EngineInventoryItem[];
  foragingPointsSpent: number;
  foragingPointsGained: number;
  timerCostAfterEncounter: number;
  encounter: EncounterDefinition | null;
  ignoredNegativeEncounterEffects: boolean;
  ailmentInterruption: 'hunted-behemoth' | null;
}

export interface ForagingEngineResolution {
  status: 'resolved' | 'manual' | 'invalid';
  value: ForagingEngineOutcome | null;
  messages: string[];
}

/** p.12/p.66: ordinary failed searches accrue FP only with a usable Knife.
 * Direct Encounter/Familiar grants are specific rules and remain independent. */
const ordinaryMissPointGain = (input: ForagingEngineInput): number => {
  const trackedKnives = input.state.tools?.filter(tool => tool.toolId === 'belt-knife') || [];
  const hasKnife = trackedKnives.length > 0
    ? trackedKnives.some(tool => !tool.broken && !tool.consumed)
    : input.state.toolIds.includes('belt-knife');
  return Number(hasKnife);
};

const applyForagingPointTool = (input: ForagingEngineInput, baseGain: number) => {
  if (baseGain <= 0) return { gain: baseGain, tools: input.state.tools };
  const multiplier = Number.isFinite(input.foragingPointGainMultiplier)
    ? Math.max(0, input.foragingPointGainMultiplier!)
    : 1;
  if (!input.state.tools?.length || areToolForagingPointsSuppressed(input.state.conditions || [])) {
    return { gain: Math.floor(baseGain * multiplier), tools: input.state.tools };
  }
  const resolved = resolveToolEffects({
    transactionId: `${input.transactionId}:tool:foraging-points`,
    phase: 'foraging',
    trigger: 'forage',
    tools: input.state.tools,
    rulesetId: 'original-1e-3p'
  });
  return {
    gain: Math.floor((baseGain + resolved.foragingPoints) * multiplier),
    tools: resolved.tools
  };
};

const increaseTimers = (patient: PatientState, timerIds: ReadonlySet<string>, amount: number): PatientState => ({
  ...patient,
  timers: patient.timers.map(timer => timer.status === 'active' && timerIds.has(timer.id)
    ? { ...timer, current: timer.current + amount, maximum: timer.maximum + amount }
    : timer)
});

const applyGatherTools = (
  input: ForagingEngineInput,
  preparations: readonly ReagentPreparation[]
): { tools: CanonicalToolState[] | undefined; patient: PatientState | null | undefined; error?: string } => {
  if (!input.state.tools?.length || !input.state.patient) return { tools: input.state.tools, patient: input.state.patient };
  let tools = input.state.tools;
  let patient = input.state.patient;
  const methods = preparations.map(preparation => preparation.method.toUpperCase());
  const activeTimerIds = patient.timers.filter(timer => timer.status === 'active').map(timer => timer.id);

  if (methods.some(method => method.includes('GRIND') || method.includes('CRUSH'))) {
    const selected = tools.filter(tool => tool.upgradeId === 'steel-lined-mortar').map(tool => tool.instanceId);
    if (selected.length > 0) {
      const resolved = resolveToolEffects({
        transactionId: `${patient.id}:tool:steel-lined-mortar:gather`,
        phase: 'foraging', trigger: 'gather', tools, selectedToolInstanceIds: selected,
        rulesetId: 'original-1e-3p'
      });
      tools = resolved.tools;
      if (resolved.timerDelta > 0) patient = increaseTimers(patient, new Set(activeTimerIds), resolved.timerDelta);
    }
  }

  if (methods.some(method => method.includes('BOIL') || method.includes('BREW'))) {
    const selected = tools.filter(tool => tool.upgradeId === 'efficient-copper-kettle').map(tool => tool.instanceId);
    if (selected.length > 0) {
      const timerId = input.gatherTimerId || (activeTimerIds.length === 1 ? activeTimerIds[0] : null);
      if (!timerId || !activeTimerIds.includes(timerId)) return { tools, patient, error: 'Efficient Copper Kettle requires one active Timer selection.' };
      const resolved = resolveToolEffects({
        transactionId: `${input.transactionId}:tool:efficient-copper-kettle`,
        phase: 'foraging', trigger: 'gather', tools, selectedToolInstanceIds: selected,
        rulesetId: 'original-1e-3p'
      });
      tools = resolved.tools;
      if (resolved.timerDelta > 0) patient = increaseTimers(patient, new Set([timerId]), resolved.timerDelta);
    }
  }
  return { tools, patient };
};

const availabilityModifier = (availability: Availability): number | null => {
  if (availability === 'Unavailable') return null;
  return availability === 'Rare' ? 3 : 0;
};

export interface ForageRarityBreakdown {
  baseRarity: number;
  regionAvailability: Availability;
  regionModifier: number;
  seasonAvailability: Availability;
  seasonModifier: number;
  toolModifiers: Array<{ toolId: 'bark-coracle' | 'fine-spidersilk-net'; amount: number }>;
  additionalModifier: number;
  finalRarity: number;
}

const builtInToolModifiers = (
  reagent: ReagentDefinition,
  region: TravelRegion,
  toolIds: readonly string[]
): ForageRarityBreakdown['toolModifiers'] => {
  const modifiers: ForageRarityBreakdown['toolModifiers'] = [];
  if (region === 'Loch' && toolIds.includes('bark-coracle')) modifiers.push({ toolId: 'bark-coracle', amount: -2 });
  if (toolIds.includes('fine-spidersilk-net') && (reagent.type === 'INSECT' || reagent.canonicalName === 'Small Fish')) {
    modifiers.push({ toolId: 'fine-spidersilk-net', amount: -3 });
  }
  return modifiers;
};

export const calculateForageRarityBreakdown = (
  reagent: ReagentDefinition,
  region: Exclude<TravelRegion, 'Soar'>,
  season: Season,
  toolIds: readonly string[],
  additionalModifier = 0,
  ignoreRegionAvailability = false,
  minimumRarity = 1
): ForageRarityBreakdown | null => {
  const regionAvailability = reagent.regionAvailability[region];
  const seasonAvailability = reagent.seasonAvailability[season];
  const regionModifier = ignoreRegionAvailability ? 0 : availabilityModifier(regionAvailability);
  const seasonModifier = availabilityModifier(seasonAvailability);
  if (regionModifier === null || seasonModifier === null) return null;
  const toolModifiers = builtInToolModifiers(reagent, region, toolIds);
  const finalRarity = Math.max(1, minimumRarity, reagent.baseRarity + regionModifier + seasonModifier
    + toolModifiers.reduce((sum, modifier) => sum + modifier.amount, 0) + additionalModifier);
  return {
    baseRarity: reagent.baseRarity,
    regionAvailability,
    regionModifier,
    seasonAvailability,
    seasonModifier,
    toolModifiers,
    additionalModifier,
    finalRarity
  };
};

export const calculateCanonicalForageRarity = (
  reagent: ReagentDefinition,
  region: Exclude<TravelRegion, 'Soar'>,
  season: Season,
  toolIds: readonly string[],
  additionalModifier = 0
): number | null => {
  return calculateForageRarityBreakdown(reagent, region, season, toolIds, additionalModifier)?.finalRarity ?? null;
};

export const isForagingPreparationAvailableInSeason = (
  preparation: ReagentPreparation,
  season: Season
): boolean => preparation.specialRules.every(rule => {
  if (rule.effect.type !== 'customEffect') return true;
  if (rule.effect.code === 'SPRING_ONLY_PART') return season === 'Spring';
  if (rule.effect.code === 'SUMMER_ONLY_PART') return season === 'Summer';
  if (rule.effect.code === 'AUTUMN_ONLY_PART') return season === 'Autumn';
  if (rule.effect.code === 'SUMMER_AUTUMN_ONLY_PART') return season === 'Summer' || season === 'Autumn';
  return true;
});

export interface InBloomCandidate {
  reagentId: string;
  canonicalName: string;
  preparationIds: string[];
}

/**
 * Forest A/2 travel encounter, p.78: the follow-up card must equal the
 * Reagent's unmodified Base Value. Region/season availability determines which
 * physical Parts can be collected. Preparation Tools are checked when making
 * a Remedy, not when gathering those Parts (p.27 and p.31-32).
 */
export const listInBloomCandidates = (
  card: RuleCard,
  season: Season,
  _toolIds: readonly string[]
): InBloomCandidate[] => {
  const value = getRuleCardValue(card, 'travel');
  return REAGENTS.flatMap(reagent => {
    if (reagent.type !== 'PLANT'
      || reagent.baseRarity !== value
      || reagent.regionAvailability.Forest === 'Unavailable'
      || reagent.seasonAvailability[season] === 'Unavailable') return [];
    const preparationIds = reagent.preparations
      .filter(preparation => isForagingPreparationAvailableInSeason(preparation, season))
      .map(preparation => preparation.id);
    return preparationIds.length > 0
      ? [{ reagentId: reagent.id, canonicalName: reagent.canonicalName, preparationIds }]
      : [];
  });
};

const candidateFor = (
  reagent: ReagentDefinition,
  input: ForagingEngineInput,
  cardValue: number
): ForagingCandidate | null => {
  const rarity = calculateForageRarityBreakdown(
    reagent,
    input.forageRegion,
    input.state.season,
    input.state.toolIds,
    (input.rarityModifiers || 0)
      + (input.typeRarityModifiers?.[reagent.type] || 0)
      + (input.reagentRarityModifiers?.[reagent.id] || 0),
    input.alwaysAvailableReagentIds?.includes(reagent.id),
    Math.max(1, input.typeRarityFloors?.[reagent.type] || 1, input.reagentRarityFloors?.[reagent.id] || 1)
  )?.finalRarity ?? null;
  if (rarity === null) return null;
  return {
    reagentId: reagent.id,
    canonicalName: reagent.canonicalName,
    rarity,
    cardSuccess: cardValue >= rarity,
    automaticWithForagingPoints: cardValue < rarity && input.state.foragingPoints >= rarity,
    gapCost: Math.max(0, rarity - cardValue)
  };
};

export const resolveForagingEngine = (input: ForagingEngineInput): ForagingEngineResolution => {
  if (!input.transactionId) return { status: 'invalid', value: null, messages: ['Foraging requires a transaction ID.'] };
  if (input.source !== 'companion-wasp' && input.locationRelation === 'current' && !['Wilds', 'Titan Ruin', 'Behemoth Barrow'].includes(input.state.currentLocationType)) {
    return { status: 'invalid', value: null, messages: ['Current-location Foraging is only allowed in Wilds, Titan Ruins, and Behemoth Barrows.'] };
  }
  if (input.locationRelation === 'adjacent' && input.state.adjacentRegions && !input.state.adjacentRegions.includes(input.forageRegion)) {
    return { status: 'invalid', value: null, messages: ['Adjacent Foraging requires a Region connected by the canonical map graph.'] };
  }
  const cardValue = getRuleCardValue(input.card, 'forage');
  const hunted = input.locationRelation === 'current' && typeof input.card !== 'number' && input.card.suit === '♠'
    ? input.state.patient?.ailments.find(ailment => ailment.status === 'active' && ailment.ailmentId === 'ailment-hunted')
    : null;
  if (hunted && input.state.patient) {
    const timerIds = new Set(hunted.timerIds);
    const timers = input.state.patient.timers.map(timer => {
      if (!timerIds.has(timer.id) || timer.status !== 'active') return timer;
      const current = Math.max(0, timer.current - 1);
      return { ...timer, current, status: current === 0 ? 'expired' as const : 'active' as const };
    });
    const patient = {
      ...input.state.patient,
      timers,
      ailments: input.state.patient.ailments.map(ailment => ailment.id === hunted.id
        ? {
            ...ailment,
            status: timers.some(timer => timerIds.has(timer.id) && timer.status === 'expired') ? 'failed' as const : ailment.status,
            failureResolved: timers.some(timer => timerIds.has(timer.id) && timer.status === 'expired') || ailment.failureResolved,
            effectIds: [...ailment.effectIds, `${input.transactionId}:hunted`]
          }
        : ailment)
    };
    return {
      status: 'resolved',
      value: {
        transactionId: input.transactionId,
        nextState: { ...input.state, patient },
        candidates: [], selectedReagentId: null, gatheredItems: [], foragingPointsSpent: 0, foragingPointsGained: 0,
        timerCostAfterEncounter: 0, encounter: null, ignoredNegativeEncounterEffects: false,
        ailmentInterruption: 'hunted-behemoth'
      },
      messages: ['Hunted: the Behemoth appeared on a Spade, the Foraging event was abandoned, and the Ailment Timer decreased by 1.']
    };
  }
  const candidates = REAGENTS
    .filter(reagent => !input.reagentTypeFilter || reagent.type === input.reagentTypeFilter)
    .map(reagent => candidateFor(reagent, input, cardValue))
    .filter((candidate): candidate is ForagingCandidate => candidate !== null);
  const skipsPrintedEncounter = input.skipEncounter || input.source === 'familiar-independent';
  const conditions = input.state.conditions || [];
  const baseCampSwap = input.locationRelation === 'current' && consumeBaseCampSwap(conditions, cardValue).active;
  const printedEncounter = skipsPrintedEncounter
    ? null
    : stormFrontResult(conditions, typeof input.card === 'number' ? '' : input.card.suit || '') === 'downpour'
      ? STORM_FRONT_ENCOUNTER
    : input.bearScurryActive && cardValue === 12
      ? BEAR_SCURRY_ENCOUNTER
      : findEncounter({
          encounterType: 'foraging',
          region: input.forageRegion,
          card: baseCampSwap ? { value: 12, suit: typeof input.card === 'number' ? undefined : input.card.suit } : input.card,
          season: input.state.season
        });
  const encounter = printedEncounter ? applyBearDeference(printedEncounter, input.state.conditions) : null;
  const ignoredNegativeEncounterEffects = Boolean(input.weatherProtectionActive && encounter?.tags?.includes('Weather'));
  if (!skipsPrintedEncounter && !encounter) return { status: 'invalid', value: null, messages: ['No canonical Foraging Encounter matches this draw.'] };

  if (input.replacement) {
    const acquisition = input.replacement;
    if (acquisition.kind !== 'replacement' || acquisition.baseRarity !== 12 || acquisition.selectedSource === 'barter'
      || (acquisition.patientId && acquisition.patientId !== input.state.patient?.id)
      || (acquisition.ailmentInstanceId && !input.state.patient?.ailments.some(row => row.id === acquisition.ailmentInstanceId && row.status === 'active'))) {
      return { status: 'invalid', value: null, messages: ['Replacement must belong to the active Patient and this Forage.'] };
    }
    const item = replacementInventoryItem(acquisition, 'forage', input.transactionId, `${input.transactionId}:replacement`);
    const preparation = preparationForInventory(item);
    if (!acquisition.name?.trim() || !preparation) return { status: 'invalid', value: null, messages: ['Replacement requires a name, preparation, and positive Tag potency.'] };
    const candidate: ForagingCandidate = { reagentId: acquisition.id, canonicalName: acquisition.name || 'Replacement', rarity: 12,
      cardSuccess: cardValue >= 12, automaticWithForagingPoints: input.state.foragingPoints >= 12, gapCost: Math.max(0, 12 - cardValue) };
    const gatherRequested = input.targetReagentId === acquisition.id;
    const spent = gatherRequested && !candidate.cardSuccess && !candidate.automaticWithForagingPoints
      && input.spendForagingPoints && input.state.foragingPoints >= candidate.gapCost ? candidate.gapCost : 0;
    const success = gatherRequested && !input.declineGather && (candidate.cardSuccess || candidate.automaticWithForagingPoints || spent > 0);
    const gained = gatherRequested && !success ? applyForagingPointTool(input, ordinaryMissPointGain(input)) : { gain: 0, tools: input.state.tools };
    const gatheredItems = success ? [{ ...item, provenance: { ...item.provenance!, region: input.forageRegion } }] : [];
    const gatherTools = success ? applyGatherTools(input, [preparation]) : { tools: gained.tools, patient: input.state.patient };
    if ('error' in gatherTools && gatherTools.error) return { status: 'invalid', value: null, messages: [gatherTools.error] };
    return { status: encounter?.support === 'implemented' || skipsPrintedEncounter ? 'resolved' : 'manual', value: {
      transactionId: input.transactionId,
      nextState: { ...input.state, inventory: [...input.state.inventory, ...gatheredItems], patient: gatherTools.patient,
        tools: gatherTools.tools, foragingPoints: input.state.foragingPoints - spent + gained.gain },
      candidates: [candidate], selectedReagentId: gatherRequested ? acquisition.id : null, gatheredItems,
      foragingPointsSpent: spent, foragingPointsGained: gained.gain,
      timerCostAfterEncounter: input.source === 'familiar-independent' ? 0 : input.locationRelation === 'adjacent' ? 2 : 1,
      encounter, ignoredNegativeEncounterEffects, ailmentInterruption: null
    }, messages: [] };
  }

  if (input.declineGather) {
    const declined = input.targetReagentId
      ? candidates.find(candidate => candidate.reagentId === input.targetReagentId)
      : undefined;
    if (input.targetReagentId && !declined) {
      return { status: 'invalid', value: null, messages: ['The missed Reagent is unavailable in this Region or Season.'] };
    }
    if (declined?.cardSuccess || declined?.automaticWithForagingPoints) {
      return { status: 'invalid', value: null, messages: ['This Reagent can already be gathered without spending Foraging Points.'] };
    }
    const toolGain = applyForagingPointTool(input, ordinaryMissPointGain(input));
    return {
      status: encounter?.support === 'implemented' || skipsPrintedEncounter ? 'resolved' : 'manual',
      value: {
        transactionId: input.transactionId,
        nextState: { ...input.state, tools: toolGain.tools, foragingPoints: input.state.foragingPoints + toolGain.gain },
        candidates,
        selectedReagentId: declined?.reagentId || null,
        gatheredItems: [],
        foragingPointsSpent: 0,
        foragingPointsGained: toolGain.gain,
        timerCostAfterEncounter: input.source === 'familiar-independent' ? 0 : input.locationRelation === 'adjacent' ? 2 : 1,
        encounter,
        ignoredNegativeEncounterEffects,
        ailmentInterruption: null
      },
      messages: [`Card ${cardValue} was too low for the listed Reagent; gained ${toolGain.gain} Foraging Point${toolGain.gain === 1 ? '' : 's'}.`]
    };
  }

  if (!input.targetReagentId) {
    const regionBonus = (input.state.conditions || []).some(condition =>
      condition === `forage-bonus:${input.forageRegion}:1`
    ) ? 1 : 0;
    const locationEncounterBonus = (input.state.conditions || []).some(condition =>
      condition === 'location-encounter-fp:3'
    ) ? 3 : 0;
    const toolGain = applyForagingPointTool(input, (candidates.length === 0 ? ordinaryMissPointGain(input) : 0) + regionBonus + locationEncounterBonus);
    const gain = toolGain.gain;
    return {
      status: encounter?.support === 'implemented' || skipsPrintedEncounter ? 'resolved' : 'manual',
      value: {
        transactionId: input.transactionId,
        nextState: { ...input.state, tools: toolGain.tools, foragingPoints: input.state.foragingPoints + gain },
        candidates,
        selectedReagentId: null,
        gatheredItems: [],
        foragingPointsSpent: 0,
        foragingPointsGained: gain,
        timerCostAfterEncounter: input.source === 'familiar-independent' ? 0 : input.locationRelation === 'adjacent' ? 2 : 1,
        encounter,
        ignoredNegativeEncounterEffects,
        ailmentInterruption: null
      },
      messages: candidates.length === 0
        ? [`No Reagent is available for this draw; gained ${gain} Foraging Point${gain === 1 ? '' : 's'}.`]
        : ['Choose one Reagent, then choose one or more Parts from that Reagent.']
    };
  }

  const reagent = REAGENT_BY_ID.get(input.targetReagentId);
  const candidate = candidates.find(row => row.reagentId === input.targetReagentId);
  if (!reagent || !candidate) return { status: 'invalid', value: null, messages: ['The selected Reagent is unavailable in this Region or Season.'] };
  const selections = input.parts || [];
  if (selections.length === 0 || selections.some(selection => !Number.isInteger(selection.quantity) || selection.quantity <= 0)) {
    return { status: 'invalid', value: null, messages: ['Gather at least one valid Part.'] };
  }
  const selectedPreparations = selections.map(selection => ({
    selection,
    preparation: reagent.preparations.find(preparation => preparation.id === selection.preparationId)
  }));
  if (selectedPreparations.some(row => !row.preparation)) {
    return { status: 'invalid', value: null, messages: ['Every selected Part must belong to the chosen Reagent.'] };
  }
  const unavailablePart = selectedPreparations.find(row => !isForagingPreparationAvailableInSeason(row.preparation!, input.state.season));
  if (unavailablePart) {
    return { status: 'invalid', value: null, messages: [`${unavailablePart.preparation!.name} cannot be foraged in ${input.state.season}.`] };
  }
  const oneBottleOnly = reagent.specialAcquisition.some(rule =>
    rule.effect.type === 'customEffect' && rule.effect.code === 'ONE_BOTTLE_PER_FORAGE'
  );
  if (oneBottleOnly && selections.reduce((sum, selection) => sum + selection.quantity, 0) > 1) {
    return { status: 'invalid', value: null, messages: ['Only one bottle of Musk Scrapings can be gathered per Forage.'] };
  }
  let pointsSpent = 0;
  const succeedsWithoutSpend = candidate.cardSuccess || candidate.automaticWithForagingPoints;
  if (!succeedsWithoutSpend) {
    if (!input.spendForagingPoints || input.state.foragingPoints < candidate.gapCost) {
      const toolGain = applyForagingPointTool(input, ordinaryMissPointGain(input));
      return {
        status: encounter?.support === 'implemented' || skipsPrintedEncounter ? 'resolved' : 'manual',
        value: {
          transactionId: input.transactionId,
          nextState: { ...input.state, tools: toolGain.tools, foragingPoints: input.state.foragingPoints + toolGain.gain },
          candidates,
          selectedReagentId: reagent.id,
          gatheredItems: [],
          foragingPointsSpent: 0,
          foragingPointsGained: toolGain.gain,
          timerCostAfterEncounter: input.source === 'familiar-independent' ? 0 : input.locationRelation === 'adjacent' ? 2 : 1,
          encounter,
          ignoredNegativeEncounterEffects,
          ailmentInterruption: null
        },
        messages: [`Card ${cardValue} is below Rarity ${candidate.rarity}. Foraging failed and gained ${toolGain.gain} Foraging Point${toolGain.gain === 1 ? '' : 's'}.`]
      };
    }
    pointsSpent = candidate.gapCost;
  }

  const gatheredItems = selectedPreparations.flatMap(({ selection, preparation }) =>
    Array.from({ length: selection.quantity }, (_, index): EngineInventoryItem => ({
      id: `${input.transactionId}:${preparation!.id}:${index + 1}`,
      name: `${reagent.canonicalName} (${preparation!.name}, ${preparation!.method})`,
      type: 'reagent',
      weight: preparation!.weight,
      canonicalReagentId: reagent.id,
      preparationId: preparation!.id,
      usesRemaining: preparation!.uses,
      ruinedWhenSoaked: true,
      provenance: {
        acquisitionId: `${input.transactionId}:${preparation!.id}:${index + 1}`,
        source: 'forage',
        sourceTransactionId: input.transactionId,
        region: input.forageRegion
      }
    }))
  );
  const partCount = gatheredItems.length;
  const timerCost = input.source === 'familiar-independent'
    ? 0
    : (input.locationRelation === 'adjacent' ? 2 : 1) + Math.max(0, partCount - 1);
  const gatherTools = applyGatherTools(input, selectedPreparations.map(row => row.preparation!));
  if (gatherTools.error) return { status: 'invalid', value: null, messages: [gatherTools.error] };
  return {
    status: encounter?.support === 'implemented' || skipsPrintedEncounter ? 'resolved' : 'manual',
    value: {
      transactionId: input.transactionId,
      nextState: {
        ...input.state,
        foragingPoints: input.state.foragingPoints - pointsSpent,
        inventory: [...input.state.inventory, ...gatheredItems],
        tools: gatherTools.tools,
        patient: gatherTools.patient
      },
      candidates,
      selectedReagentId: reagent.id,
      gatheredItems,
      foragingPointsSpent: pointsSpent,
      foragingPointsGained: 0,
      timerCostAfterEncounter: timerCost,
      encounter,
      ignoredNegativeEncounterEffects,
      ailmentInterruption: null
    },
    messages: encounter?.support === 'implemented' || skipsPrintedEncounter
      ? []
      : ['Parts are gathered. Resolve the printed Foraging Encounter before applying Timer cost.']
  };
};
