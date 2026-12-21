import type { Region } from './types';

export const toRuleRegion = (value: string | undefined, fallback: string = 'Forest'): Region => {
  const candidate = value === 'Barrow' || value === 'Wilds' ? fallback : value;
  return ['Bog', 'Forest', 'Loch', 'Meadow', 'Mountain', 'Titan'].includes(candidate || '')
    ? candidate as Region
    : 'Forest';
};

/**
 * A Titan Ruin has its own Travel and Forage tables (pp.98, 184), whatever
 * land the map paints around it. Map records keep that surrounding terrain, so
 * the rules have to ask for the region through here.
 */
export const playRegionOf = (region: string | undefined, kind: string | undefined, fallback?: string): Region => (
  kind && ['ruin', 'Ruin', 'Titan Ruin'].includes(kind) ? 'Titan' : toRuleRegion(region, fallback)
);
