import type { ReagentDefinition, ReagentPreparation } from './types';

/**
 * The one stored name for a printed reagent part, whichever way it was acquired:
 * "Chillies (Membranes, DISTILLED)". Foraging always used this; barter, leave, clinic and
 * mobility rewards used "고추/매운고추 (Membranes)", which hid the method and kept the
 * same part from stacking or matching in search.
 */
export const canonicalReagentItemName = (
  reagent: Pick<ReagentDefinition, 'canonicalName'>,
  preparation: Pick<ReagentPreparation, 'name' | 'method'>
): string => `${reagent.canonicalName} (${preparation.name}, ${preparation.method})`;

/**
 * One row of a "choose a Part" list: "Beetles · Shells · CRUSHED". Three reagents print the same Part and
 * method twice for different Tags (Orange Peel Fungus, Horsetails, Pearls); those rows also name their Tags.
 */
export const reagentPartOptionLabel = (
  reagent: Pick<ReagentDefinition, 'canonicalName' | 'preparations'>,
  preparation: ReagentPreparation
): string => {
  const twin = reagent.preparations.some(row => row.id !== preparation.id
    && row.name === preparation.name && row.method === preparation.method);
  const tags = twin ? preparation.tags.map(tag => `[${tag.tag} ${tag.value}]`).join(' ') : '';
  return `${reagent.canonicalName} · ${preparation.name} · ${preparation.method}${tags ? ` · ${tags}` : ''}`;
};

/** Names written by the old acquisition paths: "displayName (Part)". */
export const isLegacyAcquiredReagentName = (
  name: string,
  reagent: Pick<ReagentDefinition, 'displayName'>,
  preparation: Pick<ReagentPreparation, 'name'>
): boolean => name === `${reagent.displayName} (${preparation.name})`;
