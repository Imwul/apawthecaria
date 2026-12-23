import { REAGENTS } from './data/reagents';
import { TOOL_BY_ID } from './data/tools';
import type { EngineInventoryItem } from './gameplay';
import { preparationForInventory } from './inventoryPreparation';
import type { PrintedItemFilter } from './printedEffects';

const REAGENT_TYPE = new Map(REAGENTS.map(reagent => [reagent.id, reagent.type] as const));

const reagentTypeOf = (item: EngineInventoryItem): string | undefined => (
  item.canonicalReagentId ? REAGENT_TYPE.get(item.canonicalReagentId) : item.customReagent?.reagentType
);

/** Combined strength of the requested tags on one carried Part. */
export const itemTagPotency = (item: EngineInventoryItem, tags: readonly string[]): number => (
  preparationForInventory(item)?.tags
    .filter(row => tags.includes(row.tag))
    .reduce((total, row) => total + row.value, 0) || 0
);

/** What every carried copy adds up to, for prices printed as a cumulative tag. */
export const carriedTagTotal = (inventory: readonly EngineInventoryItem[], tag: string): number => inventory
  .reduce((total, item) => total + itemTagPotency(item, [tag]) * Math.max(1, item.quantity || 1), 0);

/** Hands over the chosen number of copies of each carried Item. */
export const spendCarriedItems = <T extends EngineInventoryItem>(
  inventory: readonly T[],
  quantities: Readonly<Record<string, number>>
): T[] => inventory.flatMap(item => {
  const left = Math.max(1, item.quantity || 1) - Math.max(0, quantities[item.id] || 0);
  return left <= 0 ? [] : [quantities[item.id] ? { ...item, quantity: left } : item];
});

/** Weightless basics (Jaws, Paws) are part of the traveller, not droppable Bag items. */
export const isBodyTool = (item: EngineInventoryItem): boolean => (
  item.canonicalToolId === 'teeth' || item.canonicalToolId === 'paws'
);

export const matchesPrintedItemFilter = (
  item: EngineInventoryItem,
  filter: PrintedItemFilter | undefined
): boolean => {
  if (isBodyTool(item)) return false;
  if (!filter || filter === 'leave-behind') return true;
  if (typeof filter === 'object') {
    if ('toolId' in filter) return item.canonicalToolId === filter.toolId;
    if ('reagentId' in filter) return item.canonicalReagentId === filter.reagentId;
    if ('reagentIds' in filter) return filter.reagentIds.includes(item.canonicalReagentId || '');
    return itemTagPotency(item, filter.tags) > 0;
  }
  if (filter === 'tool') return item.type === 'tool';
  if (filter === 'listed-tool') {
    const tool = item.type === 'tool' && item.canonicalToolId ? TOOL_BY_ID.get(item.canonicalToolId) : undefined;
    return Boolean(tool) && tool!.category !== 'basic';
  }
  if (filter === 'reagent') return item.type === 'reagent';
  if (filter === 'reagent-or-tool') return item.type === 'reagent' || item.type === 'tool';
  return item.type === 'reagent' && reagentTypeOf(item) === (filter === 'plant-reagent' ? 'PLANT' : 'INSECT');
};

/**
 * The Item a counted loss lands on. Counting walks the Bag list from the top and
 * starts over at the end; the traveller's own Jaws and Paws are not Items in it.
 */
export const countedBagItem = <T extends EngineInventoryItem>(inventory: readonly T[], count: number): T | undefined => {
  const items = inventory.filter(item => !isBodyTool(item));
  return items.length > 0 && count >= 1 ? items[(Math.floor(count) - 1) % items.length] : undefined;
};

/** A stable name for a filter, used in messages the app then localizes. */
export const printedItemFilterKey = (filter: PrintedItemFilter): string => {
  if (typeof filter === 'string') return filter;
  if ('toolId' in filter) return `tool ${filter.toolId}`;
  if ('reagentId' in filter) return `reagent ${filter.reagentId}`;
  if ('reagentIds' in filter) return `reagent ${filter.reagentIds.join(', ')}`;
  return `tags ${filter.tags.join(', ')}`;
};

/** A penalty that finds nothing eligible in the Bags simply takes nothing. */
export const hasNothingToLose = (
  action: { skipWhenNone?: boolean; itemFilter?: PrintedItemFilter },
  inventory: readonly EngineInventoryItem[]
): boolean => Boolean(action.skipWhenNone)
  && !inventory.some(item => !action.itemFilter || matchesPrintedItemFilter(item, action.itemFilter));

/**
 * A printed loss may weigh more than the whole Bag ("Discard at least 3 Weight", p.81; "a minimum of
 * 1 weight worth of items", p.95). The traveller then pays only what they can: every Item, copy by
 * copy, or none at all from an empty Bag. `null` means the Bag is heavy enough to choose from.
 */
export const everythingWhenLighter = (inventory: readonly EngineInventoryItem[], minimum: number): string[] | null => {
  const items = inventory.filter(item => !isBodyTool(item));
  const copies = (item: EngineInventoryItem) => Math.max(1, item.quantity || 1);
  const weight = items.reduce((sum, item) => sum + Math.max(0, Number(item.weight) || 0) * copies(item), 0);
  return weight + 1e-9 < minimum ? items.flatMap(item => Array.from({ length: copies(item) }, () => item.id)) : null;
};
