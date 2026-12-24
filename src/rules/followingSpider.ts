import { COMPANION_BY_ID, type CompanionState } from './data/mobility';
import { makeCompanionRoom, NO_COMPANION_ROOM } from './companionRoom';
import { spiderFollows, withoutFollowingSpider } from './encounterConditionRuntime';
import { matchesPrintedItemFilter, spendCarriedItems } from './encounterItemFilter';
import type { EngineInventoryItem } from './gameplay';

export interface FollowingSpiderState {
  inventory: EngineInventoryItem[];
  companions: CompanionState[];
  companionCapacity: number;
  conditions: string[];
  appliedTransactionIds: string[];
}

export type FollowingSpiderResolution =
  | { status: 'resolved'; value: FollowingSpiderState; messages: string[] }
  | { status: 'invalid'; value: null; messages: string[] };

/** p.157: after the dance "it follows you around until you Move On". */
export const isSpiderFollowing = (conditions: readonly string[] | undefined): boolean => spiderFollows(conditions || []);

/** What the spider takes: "an INSECT Reagent Part". */
export const spiderGifts = <T extends EngineInventoryItem>(inventory: readonly T[]): T[] => (
  inventory.filter(item => matchesPrintedItemFilter(item, 'insect-reagent'))
);

/** p.157: "You can permanently befriend it by giving it an INSECT Reagent Part. If you do, gain a Spider Companion." */
export const befriendFollowingSpider = ({ transactionId, state, itemId, leavingInstanceId }: {
  transactionId: string;
  state: FollowingSpiderState;
  itemId: string;
  /** Who goes back to the wild when there is no room (p.70). */
  leavingInstanceId?: string;
}): FollowingSpiderResolution => {
  const invalid = (message: string): FollowingSpiderResolution => ({ status: 'invalid', value: null, messages: [message] });
  if (!transactionId || state.appliedTransactionIds.includes(transactionId)) return invalid('이미 끝난 일이에요.');
  if (!isSpiderFollowing(state.conditions)) return invalid('거미는 이제 따라다니지 않아요.');
  if (!spiderGifts(state.inventory).some(item => item.id === itemId)) return invalid('거미에게는 곤충 영약재를 주어야 해요.');
  const room = makeCompanionRoom(state.companions, state.companionCapacity, leavingInstanceId);
  if (!room?.joins) return invalid(NO_COMPANION_ROOM);
  return {
    status: 'resolved',
    messages: [],
    value: {
      ...state,
      inventory: spendCarriedItems(state.inventory, { [itemId]: 1 }),
      companions: [...room.companions, {
        instanceId: `${transactionId}:companion:spider`, companionId: COMPANION_BY_ID.get('spider')!.id,
        pathsTravelled: 0, seasonsTravelled: 0, usedThisJourney: false, pendingForage: null, pendingForageDraws: 0
      }],
      conditions: withoutFollowingSpider(state.conditions),
      appliedTransactionIds: [...state.appliedTransactionIds, transactionId]
    }
  };
};
