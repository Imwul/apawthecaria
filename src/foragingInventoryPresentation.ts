import { formatPreparationName, localizeCanonicalToolName, localizeInventoryItemName, localizePreparationMethod, localizePreparationName, localizeReagentType } from './localization/gameplayKo';
import { EXACT_KOREAN_REAGENT_NAMES } from './localization/reagentNamesKo';
import { formatRuleTag } from './localization/tagReadingKo';
import { REAGENT_BY_ID, REAGENTS } from './rules/data/reagents';
import type { ReagentDefinition, ReagentPreparation, RuleTag, TagValue } from './rules/types';

type ReagentItemLike = {
  canonicalReagentId?: string | null;
  name: string;
  quantity?: number | null;
  qty?: number | null;
};

type ParsedReagentItem = {
  reagent: ReagentDefinition | null;
  detail: string;
};

export interface ForagingTagGroups {
  remedy: TagValue[];
  trade: TagValue[];
}

const TRADE_TAGS = new Set<RuleTag>(['FAIR', 'FOUL']);

/**
 * Rulebook p.27: FAIR and FOUL are not ordinary treatment requirements. They
 * change the Trinket value of a finished Remedy, stack, and cancel each other.
 * Keep them out of the curative tag row so a gathered Part never appears to
 * satisfy a patient's ailment merely because it has trade value.
 */
export const splitForagingTags = (tags: readonly TagValue[]): ForagingTagGroups => ({
  remedy: tags.filter(tag => !TRADE_TAGS.has(tag.tag)),
  trade: tags.filter(tag => TRADE_TAGS.has(tag.tag))
});

const splitItemName = (value: string): { base: string; preparation?: string; method?: string } => {
  const prepared = value.match(/^(.+?) \(([^,]+),\s*([^)]+)\)$/);
  if (prepared) return { base: prepared[1].trim(), preparation: prepared[2].trim(), method: prepared[3].trim() };
  const single = value.match(/^(.+?) \(([^)]+)\)$/);
  if (single) return { base: single[1].trim(), preparation: single[2].trim() };
  return { base: value.trim() };
};

const findReagent = (value: string, canonicalReagentId?: string | null): ReagentDefinition | null => {
  if (canonicalReagentId) {
    const byId = REAGENT_BY_ID.get(canonicalReagentId);
    if (byId) return byId;
  }
  const { base } = splitItemName(value);
  const normalized = base.toLocaleLowerCase();
  return REAGENTS.find(reagent =>
    reagent.canonicalName.toLocaleLowerCase() === normalized
    || reagent.displayName.toLocaleLowerCase() === normalized
  ) || null;
};

const parsedReagentItem = (value: string, canonicalReagentId?: string | null, preparationId?: string | null): ParsedReagentItem => {
  const reagent = findReagent(value, canonicalReagentId);
  if (!reagent) return { reagent: null, detail: localizeInventoryItemName(value) };
  // Barter, leave and other acquisitions store "Name (Part)" without a method; the stored
  // preparation id still knows it, so the bag can say "Membranes · 증류" like a foraged part.
  const stored = preparationId ? reagent.preparations.find(part => part.id === preparationId) : undefined;
  const split = splitItemName(value);
  const parsed = stored && !split.method ? { ...split, preparation: stored.name, method: stored.method } : split;
  const canonicalPreparation = parsed.preparation
    ? reagent.preparations.find(part =>
      part.name === parsed.preparation || localizePreparationName(part.name) === parsed.preparation
    )?.name || parsed.preparation
    : '';
  const detail = [
    canonicalPreparation ? formatPreparationName(canonicalPreparation) : '',
    parsed.method ? localizePreparationMethod(parsed.method.toLocaleUpperCase()) : ''
  ].filter(Boolean).join(' · ');
  return { reagent, detail };
};

export const formatReagentName = (reagent: ReagentDefinition): string => {
  const korean = EXACT_KOREAN_REAGENT_NAMES[reagent.canonicalName];
  return korean ? `${reagent.canonicalName} (${korean})` : reagent.canonicalName;
};

/**
 * Encounter prompts are planned in rule terms ("Beetles · Shells · CRUSHED"). Translate each
 * " · " segment that names a reagent, a part or a preparation method; leave anything else as is.
 */
export const localizeEncounterChoiceText = (text: string): string => {
  const segments = text.split(' · ');
  return segments.map((segment, index) => {
    const trimmed = segment.trim();
    if (/^[A-Z][A-Z ]*$/.test(trimmed)) {
      const method = localizePreparationMethod(trimmed);
      if (method !== trimmed) return method;
      // "Musk Scrapings · FILTHY · USED": the second segment is a perfume's name, not the reagent type.
      const type = index === 1 && segments.length >= 3 ? trimmed : localizeReagentType(trimmed);
      if (type !== trimmed) return `${type} (${trimmed})`;
    }
    const tool = localizeCanonicalToolName(trimmed);
    if (tool !== trimmed) return `${tool} (${trimmed})`;
    // Some names are both a reagent and a part ("Shells"): only "Reagent · Part · Method" leads with a reagent.
    const reagent = REAGENTS.find(candidate => candidate.canonicalName === trimmed);
    const part = formatPreparationName(trimmed);
    const leadsWithReagent = index === 0 && segments.length >= 3;
    if (reagent && (leadsWithReagent || part === trimmed)) return formatReagentName(reagent);
    return part !== trimmed ? part : segment;
  }).join(' · ');
};

export const formatReagentPartChoice =(part: ReagentPreparation): string =>
  `${formatPreparationName(part.name)} · ${localizePreparationMethod(part.method)} · ${part.tags.map(tag => `${formatRuleTag(tag.tag)} ${tag.value}`).join(' / ') || '약효 없음'} · ${part.uses}회분`;

export const formatReagentItemName = (value: string, canonicalReagentId?: string | null, preparationId?: string | null): string => {
  const parsed = parsedReagentItem(value, canonicalReagentId, preparationId);
  if (!parsed.reagent) return parsed.detail;
  const label = formatReagentName(parsed.reagent);
  return parsed.detail ? `${label} — ${parsed.detail}` : label;
};

export const groupReagentPartNames = (parts: readonly string[]): string[] => {
  const grouped = new Map<string, { label: string; details: string[] }>();
  const fallback: string[] = [];
  parts.forEach(part => {
    const parsed = parsedReagentItem(part);
    if (!parsed.reagent) {
      fallback.push(parsed.detail);
      return;
    }
    const current = grouped.get(parsed.reagent.id) || { label: formatReagentName(parsed.reagent), details: [] };
    if (parsed.detail && !current.details.includes(parsed.detail)) current.details.push(parsed.detail);
    grouped.set(parsed.reagent.id, current);
  });
  return [
    ...Array.from(grouped.values()).map(row => row.details.length > 0 ? `${row.label} — ${row.details.join(' / ')}` : row.label),
    ...fallback
  ];
};

const itemUnits = (item: ReagentItemLike): number => Math.max(1, item.quantity ?? item.qty ?? 1);

export const gatheredReagentSummary = (
  gatheredItems: readonly ReagentItemLike[],
  inventory: readonly ReagentItemLike[]
): string => {
  const grouped = new Map<string, { label: string; gained: number; total: number; details: string[] }>();
  gatheredItems.forEach(item => {
    const parsed = parsedReagentItem(item.name, item.canonicalReagentId);
    const key = parsed.reagent?.id || item.name;
    const current = grouped.get(key) || {
      label: parsed.reagent ? formatReagentName(parsed.reagent) : localizeInventoryItemName(item.name),
      gained: 0,
      total: inventory
        .filter(candidate => (parsed.reagent
          ? candidate.canonicalReagentId === parsed.reagent.id || findReagent(candidate.name)?.id === parsed.reagent.id
          : candidate.name === item.name))
        .reduce((sum, candidate) => sum + itemUnits(candidate), 0),
      details: []
    };
    current.gained += itemUnits(item);
    if (parsed.detail && !current.details.includes(parsed.detail)) current.details.push(parsed.detail);
    grouped.set(key, current);
  });
  return Array.from(grouped.values()).map(row =>
    `${row.label}${row.details.length > 0 ? ` — ${row.details.join(' / ')}` : ''} +${row.gained} · 현재 ${row.total}개`
  ).join(' · ');
};

export const reagentInventorySearchText = (item: ReagentItemLike): string => {
  const reagent = findReagent(item.name, item.canonicalReagentId);
  return [item.name, reagent?.canonicalName, reagent ? EXACT_KOREAN_REAGENT_NAMES[reagent.canonicalName] : '']
    .filter(Boolean)
    .join(' ')
    .toLocaleLowerCase();
};

/** Weights are printed in thirds. */
export const formatWeight = (w: number) => {
  if (w <= 0) return "0";
  const thirds = Math.round(w * 3);
  const whole = Math.floor(thirds / 3);
  const rem = thirds % 3;
  if (rem === 0) return `${whole}`;
  if (whole === 0) return `${rem}/3`;
  return `${whole} ${rem}/3`;
};
