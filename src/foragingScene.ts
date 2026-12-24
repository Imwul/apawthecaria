import { matchesCanonicalSearchText } from './barterIngredientSelection';
import { formatReagentName } from './foragingInventoryPresentation';
import { furnishingsRewardWords } from './furnishings';
import { localizeCanonicalToolName, localizePreparationMethod, localizePreparationName } from './localization/gameplayKo';
import { formatRuleTag } from './localization/ruleTagsKo';
import { TOOL_BY_ID } from './rules';
import type { BarrowDelveState } from './rules/barrowEngine';
import { delveRunsDown } from './rules/data/barrows';
import { REAGENT_BY_ID } from './rules/data/reagents';
import { isForagingPreparationAvailableInSeason, type ForagingCandidate, type ForagingPartSelection } from './rules/foragingEngine';
import type { ReagentDefinition, ReagentPreparation, RuleTag, Season, TagValue } from './rules/types';

export interface NeededTag { tag: RuleTag; threshold: number }

export interface ForagePart {
  id: string;
  name: string;
  method: string;
  weight: number;
  uses: number;
  /** Tags the prescription asks for, strong enough to count. */
  needed: TagValue[];
  others: TagValue[];
  /** Gathering needs no Tool; making the Remedy later does (p.27). */
  missingTools: string[];
}

export interface ForageRow {
  reagentId: string;
  name: string;
  rarity: number;
  /** How that Rarity came about, for whoever wonders. */
  why: string;
  /** p.32: the card reaches it, enough Foraging Points reach it, Points must be spent, or out of reach. */
  reach: 'card' | 'points' | 'spend' | 'missed';
  /** Points to spend, or how far the card fell short. */
  gap: number;
  relevant: boolean;
  /** Musk Scrapings: one bottle a Forage. */
  single: boolean;
  parts: ForagePart[];
}

/** What is about to go in the Bag: any Parts of one Reagent (p.32). */
export interface ForageBasket { reagentId: string; parts: Record<string, number> }

const relevantTags = (tags: readonly TagValue[], needed: readonly NeededTag[]): TagValue[] => tags.filter(value =>
  needed.some(row => row.tag === value.tag && (value.tag === 'FAIR' || value.tag === 'FOUL' || value.value >= row.threshold)));

export const foragePartOf = (part: ReagentPreparation, needed: readonly NeededTag[], toolIds: readonly string[]): ForagePart => {
  const hits = relevantTags(part.tags, needed);
  return {
    id: part.id,
    name: localizePreparationName(part.name),
    method: localizePreparationMethod(part.method),
    weight: part.weight,
    uses: part.uses,
    needed: hits,
    others: part.tags.filter(tag => !hits.includes(tag)),
    missingTools: part.requiredTools.filter(tool => tool !== 'none' && !toolIds.includes(tool))
      .map(tool => localizeCanonicalToolName(TOOL_BY_ID.get(tool)?.canonicalName || tool))
  };
};

export const isOneBottleReagent = (reagent: ReagentDefinition): boolean => reagent.specialAcquisition.some(rule =>
  rule.effect.type === 'customEffect' && rule.effect.code === 'ONE_BOTTLE_PER_FORAGE');

/** Every Reagent of this Region and Season, in the rulebook's own order. */
export const forageRows = (input: {
  candidates: readonly ForagingCandidate[];
  season: Season;
  foragingPoints: number;
  needed: readonly NeededTag[];
  toolIds: readonly string[];
  why?: (reagent: ReagentDefinition) => string;
  excluded?: (reagentId: string) => boolean;
}): ForageRow[] => input.candidates.flatMap(candidate => {
  const reagent = REAGENT_BY_ID.get(candidate.reagentId);
  if (!reagent || input.excluded?.(reagent.id)) return [];
  const parts = reagent.preparations
    .filter(part => isForagingPreparationAvailableInSeason(part, input.season))
    .map(part => foragePartOf(part, input.needed, input.toolIds));
  if (parts.length === 0) return [];
  // What the Patient needs is read first; the printed order holds within each half.
  const ordered = [...parts.filter(part => part.needed.length > 0), ...parts.filter(part => part.needed.length === 0)];
  return [{
    reagentId: reagent.id,
    name: formatReagentName(reagent),
    rarity: candidate.rarity,
    why: input.why?.(reagent) || '',
    reach: candidate.cardSuccess ? 'card' as const
      : candidate.automaticWithForagingPoints ? 'points' as const
        : candidate.gapCost > 0 && input.foragingPoints >= candidate.gapCost ? 'spend' as const : 'missed' as const,
    gap: candidate.gapCost,
    relevant: parts.some(part => part.needed.length > 0),
    single: isOneBottleReagent(reagent),
    parts: ordered
  }];
});

export const groupForageRows = (rows: readonly ForageRow[]) => ({
  needed: rows.filter(row => row.reach !== 'missed' && row.relevant),
  others: rows.filter(row => row.reach !== 'missed' && !row.relevant),
  missed: [...rows.filter(row => row.reach === 'missed' && row.relevant), ...rows.filter(row => row.reach === 'missed' && !row.relevant)]
});

export const findForageRows = (rows: readonly ForageRow[], query: string): ForageRow[] => query.trim()
  ? rows.filter(row => matchesCanonicalSearchText(
    [row.name, ...row.parts.flatMap(part => [part.name, ...[...part.needed, ...part.others].map(tag => formatRuleTag(tag.tag))])].join(' '), query))
  : [...rows];

/** One press puts a Part in, the next takes it out; another Reagent starts over. */
export const pressForagePart = (basket: ForageBasket | null, row: ForageRow, partId: string): ForageBasket | null => {
  const kept = basket?.reagentId === row.reagentId && !row.single ? basket.parts : {};
  if (basket?.reagentId === row.reagentId && basket.parts[partId]) {
    const parts = Object.fromEntries(Object.entries(basket.parts).filter(([id]) => id !== partId));
    return Object.keys(parts).length > 0 ? { reagentId: row.reagentId, parts } : null;
  }
  return { reagentId: row.reagentId, parts: { ...kept, [partId]: 1 } };
};

export const addForagePart = (basket: ForageBasket, partId: string): ForageBasket => ({
  ...basket, parts: { ...basket.parts, [partId]: (basket.parts[partId] || 0) + 1 }
});

export const basketCount = (basket: ForageBasket | null): number => basket ? Object.values(basket.parts).reduce((sum, count) => sum + count, 0) : 0;

export const basketSelections = (basket: ForageBasket): ForagingPartSelection[] => Object.entries(basket.parts)
  .map(([preparationId, quantity]) => ({ preparationId, quantity }));

/** p.32: leaving empty-handed means one searched-for Reagent stayed out of reach, which is what earns the Point. */
export const missedTarget = (rows: readonly ForageRow[]): ForageRow | null => {
  const missed = rows.filter(row => row.reach === 'missed' || row.reach === 'spend');
  const wanted = missed.some(row => row.relevant) ? missed.filter(row => row.relevant) : missed;
  return wanted.reduce<ForageRow | null>((best, row) => !best || row.rarity < best.rarity ? row : best, null);
};

/** Why the Timer moves: the search itself, then every Part after the first. */
export const forageHours = (base: number, parts: number): { hours: number; reason: string } => {
  const extra = Math.max(0, parts - 1);
  return { hours: base + extra, reason: extra > 0 ? `찾는 데 ${base}시간, 더 담은 ${extra}개에 ${extra}시간` : `찾는 데 ${base}시간` };
};

/**
 * What the Parts in hand cost, next to the button. `spare` is set when the search was already paid for
 * out of the leftover Timers (p.37): the hours still there for more Parts. `flat` is set where only the
 * attempt is counted (p.121, p.125), so more Parts take no longer.
 */
export const basketTime = ({ hours, spare, flat }: { hours: number | null; spare?: number; flat?: boolean }, parts: number): { words: string; full: boolean } => {
  if (hours === null) return { words: '', full: false };
  const extra = Math.max(0, parts - 1);
  if (spare !== undefined) return {
    words: extra > 0 ? `더 담은 ${extra}개에 ${extra}시간 더 (${spare > extra ? `${spare - extra}시간 남아요` : '남는 시간이 없어요'})` : '',
    full: parts > 0 && extra >= spare
  };
  const time = forageHours(hours, flat ? 1 : parts);
  return { words: `${time.hours}시간${extra > 0 && !flat ? ` (${time.reason})` : ''}`, full: false };
};

type DelveClock = Pick<BarrowDelveState, 'delveId' | 'timer'>;

/** p.118-121: an Inside Job is lost at 10; Uneasy Sleep and The Bellies of Many are lost at 0. */
export const delveTimeRunsShort = ({ delveId, timer }: DelveClock): boolean => delveId === 'inside-job' ? timer >= 8
  : ['uneasy-sleep', 'bellies-of-many'].includes(delveId) && timer <= 2;

/** What one attempt did to the Barrow Challenge it was made for. */
export const delveTimeStory = (delve: DelveClock | null | undefined, after: DelveClock | null | undefined): string[] => {
  if (!delve) return [];
  if (!after) return [({
    'uneasy-sleep': '시간이 다 되어 큰짐승이 깨어났어요. 고분에서 쫓겨나 달아나야 해요.',
    'bellies-of-many': '시간이 다 되도록 잔칫상을 채우지 못했어요.',
    'inside-job': '약을 다 짓기 전에 음모가 벌어지고 말았어요.'
  } as Record<string, string>)[delve.delveId] || '고분 도전이 끝났어요.'];
  const passed = after.timer - delve.timer;
  if (passed > 0 && after.delveId === 'suitable-furnishings') return [
    `${passed}시간을 써서 모두 ${after.timer}시간이 지났어요. 지금 다섯 가지를 건네면 ${furnishingsRewardWords(after.timer)}를 받아요.`
  ];
  return passed === 0 ? [] : [passed < 0
    ? `고분 타이머가 ${-passed} 줄어 ${after.timer} 남았어요.`
    : delveRunsDown(after.delveId) ? `고분 타이머가 ${passed} 늘어 ${after.timer} 남았어요.`
    : `고분 타이머가 ${passed} 올라 ${after.timer}까지 찼어요.`];
};
