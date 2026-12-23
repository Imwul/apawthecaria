import { describe, expect, it } from 'vitest';
import { appFunction } from './appFunctionTestkit';
import { rumourWords } from './restText';
import { GIFT_TOOLS, findEncounter, resolveRumour } from './rules';
import { purchaseCanonicalTool } from './rules/toolEngine';

describe('New Dam has its own Social Encounters (p.199)', () => {
  it.each([['♥', 'Boatmakers'], ['♦', 'Nursery']] as const)('%s opens %s however the map spells the City', (suit, title) => {
    for (const city of ['New Dam', 'Newdam']) {
      expect(findEncounter({ encounterType: 'social', region: 'Loch', card: { value: 3, suit }, season: 'Spring', locationType: 'City', city })?.title).toContain(title);
    }
  });
  it('still draws the shared seasonal page for ♠ and ♣ (p.188)', () => {
    expect(findEncounter({ encounterType: 'social', region: 'Loch', card: { value: 3, suit: '♠' }, season: 'Winter', locationType: 'City', city: 'New Dam' })?.season).toBe('Winter');
  });
});

describe('a Tool as a farewell gift (p.42)', () => {
  it('names each Basic Tool, at its printed Weight, and never the shop line for all three', () => {
    expect(GIFT_TOOLS.map(tool => tool.id)).toEqual(expect.arrayContaining(['belt-knife', 'mortar-and-pestle', 'camp-kettle', 'canvas-tent', 'titan-thingamabob']));
    expect(GIFT_TOOLS.map(tool => tool.id)).not.toContain('basic-tools-replacement');
    const given = purchaseCanonicalTool({ transactionId: 'g', state: { trinkets: 0, inventory: [], tools: [], appliedTransactionIds: [], journalEvents: [] }, toolId: 'belt-knife', source: 'downtime-gift' });
    expect(given.value?.inventory[0].weight).toBeCloseTo(1 / 3);
  });
});

describe('Replenishing Stocks (p.41: “Reagent Parts of any Rarity, Type or Potency”)', () => {
  it('lets two Parts of one Reagent go in the Bag together', async () => {
    const reagent = { id: 'r', preparations: [{ id: 'leaf', weight: 1 / 3, uses: 1 }, { id: 'root', weight: 1 / 3, uses: 1 }] };
    let full: ((id: string, now: string[]) => string) | undefined;
    await appFunction<() => Promise<void>>('handleReplenishStocks', {
      state: { bio: { carry: 3 } }, currentWeight: 0, getMaxCarry: () => 3, seasonalReagents: [reagent],
      formatReagentName: () => '풀', formatReagentPartChoice: () => '잎', formatWeight: String,
      talk: { askSeveral: async (question: { several: { full: typeof full } }) => { full = question.several.full; return []; } }
    })();
    expect(full!('r|root', ['r|leaf'])).toBe('');
    expect(full!('r|root', Array(9).fill('r|leaf'))).toContain('빈자리');
  });
});

describe('Barrows heard of and Barrows met (p.40, p.110)', () => {
  const hear = async (griefId?: string) => {
    const conditions: string[] = [];
    let next: Record<string, unknown> = {};
    let told: string[] = [];
    // The first four cards fit nowhere, the next four do.
    const suits = ['♥', '♥', '♥', '♠', '♥', '♣', '♦', '♠'];
    const s = {
      reputation: griefId ? 2 : 16, currentLocationType: griefId ? 'Wilds' : 'City', downtimeCompleted: false, manualConditions: conditions, journey: { journeyId: 'j1' },
      appliedTransactionIds: [], barrows: [], rumours: [], journals: [], pendingManualFollowUps: [{ id: 'f', status: 'pending', ownerId: 'ailment-nervefright' }]
    };
    await appFunction<(id?: string) => Promise<void>>('handleRumour', {
      state: s, rumourWords, resolveRumour, drawPlayingCard: () => ({ value: 3, suit: suits.shift() }),
      getRumourMapCandidates: () => [{ locationId: 'm', label: '산 위치 1', region: 'Mountain', direction: 'East', pathDistance: 16 }],
      getLocalizedLocationName: (name: string) => name, placesShown: () => (id: string) => id, routeGraphNodes: {}, resolveCurrentMapLocationKey: () => 'here', refuse: (text: string) => { throw new Error(text); },
      talk: { ask: async (question: { field?: { value: string } }) => question.field?.value },
      createClientTransaction: () => ({ id: 't', at: 1 }), buildMapGraphNodes: () => ({ m: { label: '산 위치 1' } }),
      rumourHeardMark: appFunction('rumourHeardMark', { RUMOUR_HEARD: 'rumour-heard:' }), settleKoreanParticles: (text: string) => text,
      settleRow: (change: (from: typeof s) => typeof next, lead: string[]) => { next = change(s); told = lead; }
    })(griefId);
    return { next, told };
  };
  it('tells how often incompatible cards were redrawn and hears one rumour in one Downtime', async () => {
    const { next, told } = await hear();
    expect(told[0]).toContain('1번 다시 뽑았어요');
    expect(next.manualConditions).toEqual(['rumour-heard:j1']);
    expect(next.barrows).toHaveLength(1);
  });
  it('marks the Behemoth of a Heart Attack anywhere, whatever the Reputation, and only once', async () => {
    const { next } = await hear('f');
    expect(next.barrows).toHaveLength(1);
    expect(next.pendingManualFollowUps).toMatchObject([{ status: 'resolved' }]);
    expect(next.rumours).toEqual([]);
  });
});
