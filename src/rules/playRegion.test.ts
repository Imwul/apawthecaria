import { describe, expect, it } from 'vitest';
import manualMapReview from '../map/detection/manualMapReview.json';
import { findEncounter } from './data/encounters';
import { playRegionOf } from './playRegion';

describe('region used for play', () => {
  it('sends every mapped ruin to the Titan tables even though the map paints other land around it', () => {
    const ruins = manualMapReview.locations.filter(location => location.kind === 'ruin' && !location.hidden);
    expect(ruins.length).toBeGreaterThan(0);
    expect(ruins.some(ruin => ruin.region !== 'Titan')).toBe(true);
    ruins.forEach(ruin => {
      const region = playRegionOf(ruin.region, ruin.kind);
      expect(region).toBe('Titan');
      const card = { suit: '♥' as const, value: 5 };
      expect(findEncounter({ encounterType: 'travel', region, season: 'Spring', card })?.id).toMatch(/^travel-titan-/);
      expect(findEncounter({ encounterType: 'foraging', region, season: 'Spring', card })?.id).toMatch(/^foraging-titan-/);
    });
  });

  it('keeps the land of every other place and returns it once a ruin becomes a Settlement', () => {
    expect(playRegionOf('Bog', 'wild')).toBe('Bog');
    expect(playRegionOf('Forest', 'settlement')).toBe('Forest');
    expect(playRegionOf('Wilds', 'wild', 'Loch')).toBe('Loch');
  });
});
