import type { PrintedCanonicalActionTemplate, PrintedResolutionInput } from './rules/printedEffects';
import type { ManualEffectDraft } from './rules/almanackEngine';

/**
 * Printed Outcomes that leave nothing to tell once the Remedy worked: either the cure itself has
 * settled them (Bad Idea, Stingshock), or they are about how the Ailment is treated, not about after.
 */
const SETTLED_BY_THE_CURE = new Set([
  'ailment-bad-idea', 'ailment-stingshock', 'ailment-wormridden', 'ailment-the-runs', 'ailment-mawfoam',
  'ailment-bite-the-hand-that-cures', 'ailment-groundhog-syndrome', 'ailment-soured-dough', 'ailment-seasonshift', 'ailment-long-drop'
]);
export const cureTellsItself = (ailmentId: string): boolean => SETTLED_BY_THE_CURE.has(ailmentId);

/** p.109: the Patient struggles while the Remedy goes down. Its card waits beside the Comb's. */
export const MAWFOAM = 'ailment-mawfoam';
export const mawfoamLine = (suit: string): string => suit === '♠'
  ? '약을 먹이다 물렸어요. 자신이 먹을 구강 거품병 치료제도 하나 지어야 해요.'
  : '몸부림쳤지만 물리지 않고 약을 먹였어요.';

export const CHORE_HELP_INPUT = 'monthly-chore-help';
export const CHORE_HELP_OPTIONS = ['청소를 돕기 · 하루가 지나고 길드 명성을 지켜요', '그냥 떠나기'] as const;

/** p.110 Monthly Chore: a Day spent cleaning gives back the Reputation this failure took. */
const monthlyChore = (draft: ManualEffectDraft): { fields: PrintedResolutionInput[]; actions: PrintedCanonicalActionTemplate[] } => {
  const helps = draft.inputValues[CHORE_HELP_INPUT] === CHORE_HELP_OPTIONS[0];
  const sourceText = 'If you Mark 1 Day to stay and help clean, you do not lose any Reputation.';
  return {
    fields: [{ id: CHORE_HELP_INPUT, type: 'choice', label: '청소를 도울까요?', required: true, options: [...CHORE_HELP_OPTIONS] }],
    actions: helps ? [
      { id: `${draft.ownerId}:typed:clean-day`, required: true, kind: 'modify-days', label: '하루 쓰기', amount: 1, sourceText },
      { id: `${draft.ownerId}:typed:clean-reputation`, required: true, kind: 'modify-reputation', label: '길드 명성 지키기', amount: 1, sourceText }
    ] : []
  };
};

/**
 * What an Ailment leaves to decide afterwards. Choices made at the diagnosis or at the bench are not
 * asked a second time, and the printed question is answered in the memory below the story.
 */
export const scopeAilmentAftermath = (draft: ManualEffectDraft): ManualEffectDraft => {
  if (draft.ownerType !== 'ailment' || !['treatment-success', 'treatment-failure'].includes(draft.trigger)) return draft;
  const chore = draft.ownerId === 'ailment-monthly-chore' && draft.trigger === 'treatment-failure' ? monthlyChore(draft) : null;
  const inputFields = chore ? chore.fields
    : draft.inputFields.filter(field => field.id !== 'printed-choice' && !(field.id === 'narrative-outcome' && !draft.inputValues[field.id]));
  const actionTemplates = chore ? chore.actions : draft.actionTemplates;
  const ids = (rows: ReadonlyArray<{ id: string }>) => rows.map(row => row.id).join('|');
  if (ids(inputFields) === ids(draft.inputFields) && ids(actionTemplates) === ids(draft.actionTemplates)) return draft;
  const fields = new Set(inputFields.map(field => field.id));
  return {
    ...draft,
    inputFields,
    inputValues: Object.fromEntries(Object.entries(draft.inputValues).filter(([id]) => fields.has(id))),
    ...(chore ? { actionTemplates, selectedActionIds: actionTemplates.map(row => row.id), actionTargets: {}, canonicalActions: actionTemplates.map(row => row.label) } : {})
  };
};

/** Results the player may tick, said the way they are told. */
const TICKS: Record<string, string> = {
  'ailment-smokesnout': '불 끄는 일을 도왔어요 — 길드 명성이 4 올라요.',
  'ailment-fight-marks': '두 환자에게 기쁨 3 영약재를 건넸어요',
  'ailment-paw-rot': '고마워하는 환자에게 장신구 하나를 받았어요',
  'ailment-nervefright': '지도에 고분을 표시했어요',
  'ailment-lockjaw': '가장 가까운 티탄 유적이 지도에서 사라져요',
  'ailment-long-drop': '하늘 택시가 이 세계에서 사라져요',
  'ailment-mawfoam': '이곳이 지도에서 사라져요'
};
export const aftermathTick = (draft: ManualEffectDraft, action: Pick<PrintedCanonicalActionTemplate, 'kind'>): string => (
  draft.ownerId === 'ailment-broken-beaks-and-thinning-fangs'
    ? action.kind === 'modify-days' ? '하루를 더 써서 계속 도와요' : '길드 명성이 3 내려가요'
    : TICKS[draft.ownerId] || ''
);
