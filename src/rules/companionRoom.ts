import type { ManualEffectDraft } from './almanackEngine';
import { COMPANION_BY_ID } from './data/mobility';
import { localizeCompanionName } from '../localization/gameplayKo';

/** Where a decision keeps who goes back to the wild. */
export const COMPANION_PLACE_INPUT_ID = 'companion-place';
/** The answer that keeps everyone and lets the newcomer go. */
export const NEWCOMER_LEAVES = 'newcomer';
export const NO_COMPANION_ROOM = '함께 다닐 자리가 없어요. 누가 숲으로 돌아갈지 골라 주세요.';

/**
 * p.70: "You can keep one Companion with you at a time. A Companion will go back to the wild if you
 * swap it out for a new one." `null` while the player still has to say who goes.
 */
export const makeCompanionRoom = <T extends { instanceId: string }>(
  companions: readonly T[],
  capacity: number | undefined,
  leaving: unknown
): { companions: T[]; joins: boolean } | null => {
  if (typeof capacity !== 'number' || companions.length < capacity) return { companions: [...companions], joins: true };
  if (leaving === NEWCOMER_LEAVES) return { companions: [...companions], joins: false };
  if (!companions.some(row => row.instanceId === leaving)) return null;
  return { companions: companions.filter(row => row.instanceId !== leaving), joins: true };
};

/** What a Companion is called on screen. */
export const companionLabel = (row: { companionId: string; displayNameOverride?: string }): string => (
  row.displayNameOverride === 'Damselfly' ? '실잠자리'
    : row.companionId === 'queen-bee' ? '여왕벌'
      : localizeCompanionName(COMPANION_BY_ID.get(row.companionId)?.canonicalName || row.companionId)
);

const JOINS = 'gain-companion:';

/** The Companion this decision brings along as it stands now. */
export const joiningCompanionId = (
  draft: Pick<ManualEffectDraft, 'ownerId' | 'context' | 'actionTemplates' | 'selectedActionIds'>
): string | null => {
  const action = draft.actionTemplates.find(row => draft.selectedActionIds.includes(row.id)
    && (row.kind === 'gain-companion' || row.fixedTarget?.startsWith(JOINS)));
  if (action) return action.companionId || action.fixedTarget?.slice(JOINS.length) || null;
  // p.198 Bees: the Queen comes along with the branch itself.
  return draft.ownerId === 'social-meadow-spring-♣' && draft.context.encounterChoiceId === 'protect-the-queen' ? 'queen-bee' : null;
};
