import type { PrintedCanonicalActionTemplate, PrintedResolutionInput } from './rules/printedEffects';
import type { ManualEffectDraft } from './rules/almanackEngine';
import { startEncounterPatientAilment } from './rules/patientEngine';
import type { PatientAilmentState, PatientState } from './rules/state';
import type { Season } from './rules/types';

/**
 * Printed Outcomes that leave nothing to tell once the Remedy worked: either the cure itself has
 * settled them (Bad Idea, Stingshock), or they are about how the Ailment is treated, not about after.
 */
const SETTLED_BY_THE_CURE = new Set([
  'ailment-bad-idea', 'ailment-stingshock', 'ailment-wormridden', 'ailment-the-runs', 'ailment-mawfoam',
  'ailment-smokesnout', 'ailment-broken-beaks-and-thinning-fangs', 'ailment-bite-the-hand-that-cures', 'ailment-groundhog-syndrome', 'ailment-soured-dough', 'ailment-seasonshift', 'ailment-long-drop'
]);
export const cureTellsItself = (ailmentId: string): boolean => SETTLED_BY_THE_CURE.has(ailmentId);

/** p.109: the Patient struggles while the Remedy goes down. Its card waits beside the Comb's. */
export const MAWFOAM = 'ailment-mawfoam';
export const mawfoamLine = (suit: string): string => suit === '♠'
  ? '약을 먹이다 물렸어요. 자신이 먹을 구강 거품병 치료제도 하나 지어야 해요.'
  : '몸부림쳤지만 물리지 않고 약을 먹였어요.';
const MAWFOAM_BITE = 'mawfoam-bite';
export const isMawfoamBite = (specialState: Record<string, unknown> | undefined): boolean => specialState?.sourceEncounterId === MAWFOAM_BITE;
/** The apothecary's own Mawfoam, treated beside the Patient's other Ailments. Nobody pays for it. */
export const bittenWhileCuring = (patient: PatientState, transactionId: string, name: string): PatientState | null => startEncounterPatientAilment({
  transactionId: `${transactionId}:bite`, patient, ailmentId: MAWFOAM, severity: 'dire', encounterId: MAWFOAM_BITE,
  patientName: name.trim() || '나', species: '약제사', context: '약을 먹이다 물렸어요.', rewardMode: 'none'
}).value?.patient || null;

/** The beasts of one draw (Groundhog Syndrome x3, Soured Dough x4) are numbered at the end of their ids. */
const drawOf = (ailment: PatientAilmentState): string =>
  ailment.id.endsWith(`:${ailment.instance}`) ? ailment.id.slice(0, -`:${ailment.instance}`.length) : ailment.id;

/** Everyone of the same draw who was not cured: one window tells about them all. */
export const failedTogether = (ailments: readonly PatientAilmentState[], one: PatientAilmentState): PatientAilmentState[] =>
  ailments.filter(row => drawOf(row) === drawOf(one) && row.status === 'failed');

/** Of the Ailments that have just failed, one for each draw. */
export const oneOfEachDraw = (ailments: readonly PatientAilmentState[], failedIds: readonly string[]): PatientAilmentState[] => {
  const told = new Set<string>();
  return ailments.filter(ailment => {
    if (!failedIds.includes(ailment.id) || told.has(drawOf(ailment))) return false;
    told.add(drawOf(ailment));
    return true;
  });
};

/** p.112: the news of the bad dough spreads only "if you fail to cure anyone". Otherwise, what to say instead. */
export const noNewsSpreads = (ailments: readonly PatientAilmentState[], failed: PatientAilmentState): string => {
  if (failed.ailmentId !== 'ailment-soured-dough') return '';
  const together = ailments.filter(row => drawOf(row) === drawOf(failed));
  if (together.some(row => row.status === 'treated')) return '그래도 나은 동물이 있어서 나쁜 소문은 퍼지지 않았어요.';
  return together.some(row => row.status === 'active') ? '아직 고칠 수 있는 동물이 남아 있어요.' : '';
};

/** The printed Consequences that now happen, each once. */
export const consequencesToTell = (ailments: readonly PatientAilmentState[], failedIds: readonly string[]): PatientAilmentState[] =>
  oneOfEachDraw(ailments, failedIds).filter(failed => !noNewsSpreads(ailments, failed));

/** p.107 prints two Consequences for Groundhog Syndrome; only the one of this Season happens. */
export const thisSeasonOnly = (text: string, season: Season): string => {
  const now = season === 'Spring' || season === 'Summer' ? '봄 또는 여름: ' : '가을 또는 겨울: ';
  const part = text.split(/(?=봄 또는 여름: |가을 또는 겨울: )/u).find(row => row.startsWith(now));
  return part ? part.slice(now.length).trim() : text;
};

/**
 * What a Consequence changes in play, in one line for whoever is about to choose it (pp.104-115).
 * The story itself is told when it happens; most Consequences are only a story and are not listed.
 */
export const consequenceAtStake = (ailmentId: string, season: Season, regionalService = ''): string => {
  if (ailmentId === 'ailment-herbivorous-tendencies') return regionalService ? `이 정착지에서 ${regionalService}을(를) 영영 부탁할 수 없게 돼요.` : '';
  if (ailmentId === 'ailment-groundhog-syndrome') return season === 'Spring' || season === 'Summer'
    ? '다음 계절이 끝날 때까지 이곳과 가장 가까운 정착지에서 물물교환도 사교 조우도 할 수 없어요.'
    : '다음 계절이 끝날 때까지 이곳에서 2경로 안에서는 식물과 곤충 영약재를 찾을 수 없어요.';
  return AT_STAKE[ailmentId] || '';
};
const AT_STAKE: Record<string, string> = {
  'ailment-paw-rot': '이곳에 다음에 들르면 발썩음 병만 치료할 수 있어요.',
  'ailment-the-runs': '가장 가까운 정착지에 다음에 들르면 중간 질환을 앓는 환자를 돌봐야 해요.',
  'ailment-hunted': '환자를 아끼던 이가 큰짐승에게 복수를 맹세해, 위협 제거(Scare Tactics) 값이 영영 1 싸져요.',
  'ailment-tickbitten-twice-shy': '가장 가까운 정착지에 다음에 들르면 진드기 물림 환자 둘을 함께 돌봐야 해요.',
  'ailment-monthly-chore': '하루를 들여 청소를 도우면 길드 명성을 지킬 수 있어요.',
  'ailment-nervefright': '환자를 놀라게 한 큰짐승의 고분이 지도에 생겨요.',
  'ailment-soured-dough': '다음 치료제로는 장신구를 받지 못해요.',
  'ailment-stingshock': '이곳에서는 벌과 벌집 영약재를 영영 구할 수 없어요.',
  'ailment-broken-beaks-and-thinning-fangs': '길드 명성이 3 더 내려가요. 하루를 들여 더 돕지 않으면 환자는 숨을 거둬요.',
  'ailment-snail-ails': '가장 가까운 정착지가 격리돼요. 다음 계절이 될 때까지 들를 수 없어요.',
  'ailment-lockjaw': '가장 가까운 티탄 유적이 지도에서 사라져요.',
  'ailment-long-drop': '독수리 택시를 다시는 부를 수 없어요.',
  'ailment-mawfoam': '이곳이 지도에서 사라져요. 한번 떠나면 다시 들어올 수 없어요.',
  'ailment-titan-touched': '다음 계절이 끝날 때까지 모든 티탄 영약재의 희귀도가 1 올라요.',
  'ailment-wingbreak': '이번 계절이 끝날 때까지 물물교환할 때 모든 희귀도가 2 올라요.'
};

/** The same for a wound of one's own that is left as it is (p.88, p.95, p.157, p.167). */
export const woundAtStake = (failureCode: string | undefined): string => ({
  BITING_MOOD: '가려움을 못 참고 욕설을 내뱉다 들켜요. 길드 명성이 1 내려가요.',
  MUNCHED: '가려움을 견디다 못해 길동무에게 아주 심한 말을 해요.',
  BEDRIDDEN_COLD: '지독한 감기로 앓아누워 3일이 지나요.',
  CONCUSSION_RECOVERY: '얻어맞은 자리가 덧나 3일이 지나요.',
  APOTHECARY_DIES: '상처를 이기지 못하고 숨을 거둬요. 이번 여정이 여기서 끝나요.',
  APOTHECARY_SAVED: '목숨이 위태로워지지만 뜨개 담요가 지켜 줘요. 담요는 해져요.',
  TITAN_RASH: '다 나을 때까지 채집 포인트를 얻을 수 없어요.'
} as Record<string, string>)[failureCode || ''] || '';

/** What can be done for this Patient while the cure is still being made (p.105, p.112). */
export type BedsideHelp = 'fire-brigade' | 'silver-tooth';
export const BEDSIDE_HELP: Record<BedsideHelp, { ailmentId: string; reputation: number; hours: number; title: string; price: string; note: string; label: string; story: string }> = {
  'fire-brigade': {
    ailmentId: 'ailment-smokesnout', reputation: 4, hours: 2,
    title: '불 끄는 일 돕기', price: '2시간', note: '이 환자의 타이머가 2 줄고, 길드 명성이 4 올라요.', label: '불 끄러 가기',
    story: '물통을 나르며 불을 껐어요.'
  },
  'silver-tooth': {
    ailmentId: 'ailment-broken-beaks-and-thinning-fangs', reputation: 3, hours: 0,
    title: '은으로 이를 만들어 주기', price: '은 조각 하나', note: '길드 명성이 3 더 올라요.', label: '만들어 주기',
    story: '은 조각을 다듬어 부서진 자리에 꼭 맞는 이를 만들어 주었어요.'
  }
};
export const bedsideHelpFor = (ailmentId: string | null | undefined): BedsideHelp | undefined =>
  (Object.keys(BEDSIDE_HELP) as BedsideHelp[]).find(id => BEDSIDE_HELP[id].ailmentId === ailmentId);

const BROKEN_BEAKS = 'ailment-broken-beaks-and-thinning-fangs';
export const BEAKS_STAY_INPUT = 'broken-beaks-stay';
export const BEAKS_STAY_OPTIONS = ['더 머물며 돕기 · 하루가 지나요. ‘환자 만나기’에서 질환을 하나 더 뽑아 이 환자를 이어서 돌봐요', '그냥 떠나기 · 환자는 끝내 숨을 거둬요'] as const;
/** p.105 Compound Problems: 3 Reputation is lost either way; a Day spent and one more Ailment keep the Patient alive. */
const compoundProblems = (draft: ManualEffectDraft): { fields: PrintedResolutionInput[]; actions: PrintedCanonicalActionTemplate[] } => ({
  fields: [{ id: BEAKS_STAY_INPUT, type: 'choice', label: '이 환자를 더 도울까요?', required: true, options: [...BEAKS_STAY_OPTIONS] }],
  actions: [
    { id: `${draft.ownerId}:typed:reputation`, required: true, kind: 'modify-reputation', label: '길드 명성 -3', amount: -3, sourceText: 'Lose 3 Reputation.' },
    ...(draft.inputValues[BEAKS_STAY_INPUT] === BEAKS_STAY_OPTIONS[0] ? [{
      id: `${draft.ownerId}:typed:stay-day`, required: true, kind: 'modify-days' as const, label: '하루 쓰기', amount: 1,
      sourceText: 'You may stick around to help by Marking 1 Day, and drawing another ailment.'
    }] : [])
  ]
});

/** p.110 Heart Attack: the Barrow is marked by the rules of p.40, on the page that follows. */
export const HEART_ATTACK = 'ailment-nervefright';
const heartAttack = { fields: [] as PrintedResolutionInput[], actions: [] as PrintedCanonicalActionTemplate[], promises: ['환자를 놀라게 한 큰짐승의 고분은 여정을 마치고 쉴 때 지도에 표시해요.'] };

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

/** Of everything lost over a Patient, the part that would not have been lost without this one Ailment. */
export const lossOwnTo = (lost: number, others: readonly number[]): number => Math.max(0, lost - others.reduce((sum, value) => sum + value, 0));

/** Reputation stops at 0, so there may have been less to lose than the Severity says; no more than that comes back. */
export const givingBackAtMost = (draft: ManualEffectDraft, lost: number): ManualEffectDraft => draft.ownerId !== 'ailment-monthly-chore' ? draft : {
  ...draft,
  actionTemplates: draft.actionTemplates.map(action => action.kind === 'modify-reputation' ? { ...action, amount: Math.min(action.amount || 0, Math.max(0, lost)) } : action)
};

/**
 * What an Ailment leaves to decide afterwards. Choices made at the diagnosis or at the bench are not
 * asked a second time, and the printed question is answered in the memory below the story.
 */
export const scopeAilmentAftermath = (draft: ManualEffectDraft): ManualEffectDraft => {
  if (draft.ownerType !== 'ailment' || !['treatment-success', 'treatment-failure'].includes(draft.trigger)) return draft;
  const chore: { fields: PrintedResolutionInput[]; actions: PrintedCanonicalActionTemplate[]; promises?: string[] } | null = draft.trigger !== 'treatment-failure' ? null
    : draft.ownerId === 'ailment-monthly-chore' ? monthlyChore(draft) : draft.ownerId === BROKEN_BEAKS ? compoundProblems(draft) : draft.ownerId === HEART_ATTACK ? heartAttack : null;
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
    ...(chore ? { actionTemplates, selectedActionIds: actionTemplates.map(row => row.id), actionTargets: {}, canonicalActions: actionTemplates.map(row => row.label), ...(chore.promises ? { followUpRequirements: chore.promises } : {}) } : {})
  };
};

/** Results the player may tick, said the way they are told. */
const TICKS: Record<string, string> = {
  'ailment-smokesnout': '불 끄는 일을 도왔어요 — 길드 명성이 4 올라요.',
  'ailment-fight-marks': '두 환자에게 기쁨 3 영약재를 건넸어요',
  'ailment-paw-rot': '고마워하는 환자에게 장신구 하나를 받았어요'
};
export const aftermathTick = (draft: ManualEffectDraft, action: Pick<PrintedCanonicalActionTemplate, 'kind'>): string => (
  draft.ownerId === 'ailment-broken-beaks-and-thinning-fangs'
    ? action.kind === 'modify-days' ? '하루를 더 써서 계속 도와요' : '길드 명성이 3 내려가요'
    : TICKS[draft.ownerId] || ''
);

/**
 * That the time ran out is told once. The window that waits for this failure tells it and writes its own
 * entry, so the system entries named here give way to it; when no window follows, the first of them stays.
 */
export const tellOnce = <T extends { manualEffectQueue: ReadonlyArray<{ context: { encounterTransactionId?: string } }>; journals: ReadonlyArray<{ id: string }> }>(
  state: T, transactionId: string, entryIds: readonly string[]
): T => {
  const told = state.manualEffectQueue.some(draft => draft.context.encounterTransactionId?.startsWith(`${transactionId}:`));
  const kept = told ? undefined : entryIds.find(id => state.journals.some(row => row.id === id));
  return { ...state, journals: state.journals.filter(row => row.id === kept || !entryIds.includes(row.id)) };
};
