import {
  evaluateRequirement, preparationForInventory, previewTreatmentSelection,
  type CanonicalToolState, type CatalyseSelection, type EngineInventoryItem, type PatientState,
  type RequirementExpression, type RuleTag, type TreatmentAilmentTagOverride, type TreatmentSelectionPreview
} from './rules';

/**
 * One Remedy being put together. The player presses Parts; the bench takes the Tools those Parts
 * need out of the Bag, and joins two Parts in the Alembic when nothing else reaches the Potency.
 */
export interface BenchInput {
  patient: PatientState;
  ailmentInstanceId: string;
  inventory: readonly EngineInventoryItem[];
  tools: readonly CanonicalToolState[];
  overrides: readonly TreatmentAilmentTagOverride[];
  /** The live prescription, with everything this Patient adds to it. */
  requirement: RequirementExpression;
  partIds: readonly string[];
  /** The Comb is the only Tool that is an ingredient by itself (p.63). */
  comb: boolean;
  purify: boolean;
  purifyEligible: boolean;
}

export interface BenchPlan {
  ready: boolean;
  toolIds: string[];
  catalyse?: CatalyseSelection[];
  /** What the prescription still asks for, such as "[PAIN 2]". */
  missing: string;
  /** A rule other than Potency that stands in the way. */
  problem: string;
  preview: TreatmentSelectionPreview;
}

const usable = (tool: CanonicalToolState) => !tool.broken && !tool.consumed;

export const benchTool = (tools: readonly CanonicalToolState[], toolId: string): CanonicalToolState | undefined =>
  tools.filter(tool => usable(tool) && tool.toolId === toolId)
    // A Double Boiler does everything a kettle does, and more.
    .sort((left, right) => Number(right.upgradeId === 'double-boiler') - Number(left.upgradeId === 'double-boiler'))[0];

/** Tools a Part cannot be prepared without, that nobody is carrying. */
export const missingPartTools = (item: EngineInventoryItem, tools: readonly CanonicalToolState[]): string[] =>
  (preparationForInventory(item)?.requiredTools || []).filter(toolId => toolId !== 'none' && !benchTool(tools, toolId));

/** The part of a prescription that is still open, written with the Tags the page shows. */
export const missingRequirement = (requirement: RequirementExpression, provided: Partial<Record<RuleTag, number>>): string => {
  if (evaluateRequirement(requirement, provided).satisfied) return '';
  if (requirement.kind === 'tag') return `[${requirement.tag} ${requirement.threshold}]`;
  if (requirement.kind === 'special') return '';
  const children = (requirement.kind === 'alternatives' ? requirement.alternatives : requirement.requirements)
    .map(child => missingRequirement(child, provided)).filter(Boolean);
  return children.length < 2 ? children.join('') : requirement.kind === 'allOf' ? children.join(' + ') : `(${children.join(' 또는 ')})`;
};

/** The strongest pair of Parts for each Tag that two of them share. */
const joinedTags = (parts: readonly EngineInventoryItem[]): Array<{ tag: CatalyseSelection['tag']; itemIds: [string, string]; value: number }> => {
  const carried = new Map<CatalyseSelection['tag'], Array<{ id: string; value: number }>>();
  for (const item of parts) for (const row of preparationForInventory(item)?.tags || []) {
    if (row.tag === 'FAIR' || row.tag === 'FOUL') continue;
    const tag = row.tag as CatalyseSelection['tag'];
    carried.set(tag, [...(carried.get(tag) || []), { id: item.id, value: row.value }]);
  }
  return [...carried].flatMap(([tag, rows]) => {
    const [first, second] = [...rows].sort((left, right) => right.value - left.value);
    return second ? [{ tag, itemIds: [first.id, second.id] as [string, string], value: first.value + second.value }] : [];
  });
};

export const planRemedy = (input: BenchInput): BenchPlan => {
  const parts = input.partIds.flatMap(id => input.inventory.find(item => item.id === id) || []);
  const needed = [...new Set(parts.flatMap(item => preparationForInventory(item)?.requiredTools || []))].filter(toolId => toolId !== 'none');
  const instance = (toolId: string) => benchTool(input.tools, toolId)?.instanceId;
  const toolIds = [...needed.map(instance), ...(input.comb ? [instance('fine-toothed-comb')] : [])].filter((id): id is string => Boolean(id));
  const look = (partIds: readonly string[], selectedToolIds: readonly string[]) => previewTreatmentSelection({
    patient: input.patient,
    ailmentInstanceId: input.ailmentInstanceId,
    inventory: input.inventory,
    selectedItemIds: partIds,
    selectedToolIds,
    toolStates: input.tools,
    overrides: input.overrides,
    purify: input.purify && input.purifyEligible,
    purifyEligible: input.purifyEligible
  });
  const preview = look(input.partIds, toolIds);
  const alembic = instance('glass-alembic');
  const withAlembic = alembic ? [...toolIds, alembic] : toolIds;
  if (!preview.ready && alembic && input.partIds.length > 1) {
    // The engine weighs the first two Parts, so each pair takes its turn at the front.
    for (const first of input.partIds) for (const second of input.partIds) {
      if (first === second) continue;
      const joined = look([first, second, ...input.partIds.filter(id => id !== first && id !== second)], withAlembic);
      if (joined.ready) return {
        ready: true, toolIds: withAlembic, missing: '', problem: '', preview: joined,
        ...(joined.requiresCatalyse ? { catalyse: [{ tag: joined.catalyseTags[0], itemIds: [first, second] }] } : {})
      };
    }
    // The Bag counts as enough when every Tag may be joined, so the bench has to be able to do that too.
    const open = missingRequirement(input.requirement, preview.providedTags);
    const joins = joinedTags(parts).filter(join => open.includes(`[${join.tag} `) && join.value > (preview.providedTags[join.tag] || 0));
    const provided = joins.reduce<Partial<Record<RuleTag, number>>>((tags, join) => ({ ...tags, [join.tag]: join.value }), preview.providedTags);
    if (preview.missingToolIds.length === 0 && evaluateRequirement(input.requirement, provided).satisfied) return {
      ready: true, toolIds: withAlembic, missing: '', problem: '', preview,
      catalyse: joins.map(({ tag, itemIds }) => ({ tag, itemIds }))
    };
  }
  const missing = missingRequirement(input.requirement, preview.providedTags);
  const problem = preview.ready || missing ? '' : preview.messages.find(message => !/\(provided|One of:|Select at least one/u.test(message)) || '';
  return { ready: preview.ready, toolIds, missing, problem, preview };
};

/** Why the pay is what it is: the Ailment first, then what the taste of the Remedy did to it (p.36). */
export const payReasons = (input: { severity: string; severityValue: number; fair: number; foul: number; bonus: number; paid: number }): string => {
  const taste = Math.trunc((input.fair - input.foul) / 2);
  const reasons = [
    `${input.severity} 질환 ${input.severityValue}`,
    taste ? `${taste > 0 ? `[FAIR ${input.fair}]` : `[FOUL ${input.foul}]`} 덕에 ${taste > 0 ? '+' : ''}${taste}` : '',
    input.bonus ? `눈썰미 좋은 길동무 +${input.bonus}` : ''
  ].filter(Boolean);
  return input.severityValue + taste + input.bonus === input.paid ? reasons.join(', ') : '';
};
