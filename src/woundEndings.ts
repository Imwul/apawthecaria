import { createManualEffectDraft, type ManualEffectDraft } from './rules/almanackEngine';
import { settleKoreanParticles } from './localization/koreanRuleTerms';
import type { EncounterRemedyDefinition } from './rules/data/encounterRemedies';
import type { PrintedEffectDefinition, PrintedManualResolution } from './rules/printedEffects';

/**
 * What follows when the apothecary's own wound was not treated in time. The book prints these inside
 * the Encounter that caused the wound, so they are not among the Consequences of the Ailment tables.
 */
const ENDINGS: Record<string, string> = {
  // p.95: "If you fail to create this remedy, you will die." The character stays, as after a chase (p.118).
  APOTHECARY_DIES: '떨어질 때 입은 상처를 이기지 못하고 약제사는 숨을 거뒀어요. 이번 여정은 여기서 끝나요.',
  // p.64: a Knitted Blanket keeps a Journey from ending too soon.
  APOTHECARY_SAVED: '숨이 끊어지려는 순간 뜨개 담요가 기적처럼 목숨을 지켜 냈어요. 담요는 해졌지만 여정은 이어져요.',
  // p.157
  MUNCHED: '가려움을 견디다 못해 길동무에게 아주 심한 말을 하고 말았어요. 길동무는 그 말을 어떻게 받아들였나요?',
  // p.167
  CONCUSSION_RECOVERY: '얻어맞은 자리가 덧나 앓아누웠어요. 다시 일어나기까지 3일이 지났어요.'
};
const NOTHING_MORE = '돌볼 수 있는 시간이 다 지나갔어요. 그 뒤로 어떻게 되었는지는 아무도 몰라요.';

/** A wound without hours of its own: until when it has to be treated. */
export const woundDeadline = (deadline: EncounterRemedyDefinition['deadline']): string => ({
  immediate: '바로 치료해야 해요',
  'before-move-on': '이곳을 떠나기 전에 치료해야 해요',
  'before-highest-active-timer': '돌보던 환자의 시간이 다 되기 전에 치료해야 해요',
  'until-treated': '정해진 시간은 없어요'
})[deadline || 'until-treated'];

/** The scenes that still ask something of the player after a wound was given up on purpose. */
export const endsInAScene = (failureCode: string | undefined): boolean => ['APOTHECARY_DIES', 'APOTHECARY_SAVED', 'MUNCHED'].includes(failureCode || '');

const nothingToDecide: PrintedManualResolution = {
  reason: '', decision: '', choices: [], stateChangesAfterDecision: [], mandatoryConditions: [],
  inputFields: [], actionTemplates: [], followUpRequirements: [], journalInstruction: ''
};

const WOUND_ENDING = 'wound-ending:';
/** Its words are ours already, not a translation of a printed line. */
export const isWoundEnding = (draft: Pick<ManualEffectDraft, 'effectId'>): boolean => draft.effectId.startsWith(WOUND_ENDING);

export const woundEndingDraft = (
  remedy: Pick<EncounterRemedyDefinition, 'patientAilmentId' | 'id' | 'displayName' | 'sourcePage'>,
  failureCode: string | undefined,
  context: Parameters<typeof createManualEffectDraft>[2],
  /** Whoever was still being cared for, when this ended the Journey. */
  handedOver: readonly string[] = [],
  createdAt = Date.now()
): ManualEffectDraft => {
  const left = handedOver.length > 0 ? settleKoreanParticles(` 돌보던 ${handedOver.join(', ')}은(는) 다른 약제사가 이어서 돌보기로 했어요.`) : '';
  const printedText = (ENDINGS[failureCode || ''] || NOTHING_MORE) + left;
  const effect: Pick<PrintedEffectDefinition, 'id' | 'ownerType' | 'ownerId' | 'ownerName' | 'supportedTriggers' | 'printedText' | 'triggerText' | 'manualResolution' | 'manualResolutionByTrigger' | 'ruleIds' | 'sourcePage'> = {
    id: `${WOUND_ENDING}${remedy.patientAilmentId}`, ownerType: 'ailment', ownerId: remedy.patientAilmentId, ownerName: remedy.displayName,
    supportedTriggers: ['treatment-failure'], printedText, triggerText: {}, manualResolution: nothingToDecide, manualResolutionByTrigger: {},
    ruleIds: [remedy.id], sourcePage: remedy.sourcePage
  };
  // No entry of the printed Consequences stands behind it.
  return { ...createManualEffectDraft(effect as PrintedEffectDefinition, 'treatment-failure', context, createdAt), registryEffectId: null };
};
