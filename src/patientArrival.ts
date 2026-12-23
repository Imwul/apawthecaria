import type { DraftCard, PatientCreationDraft } from './workflowDrafts';

/** What the place lets the player decide about the Ailment before it is known. */
export interface ArrivalRules {
  /** The Clinic library turns two Ailment cards and one is taken (p.46). */
  library: boolean;
  /** A Missive sent ahead lets the Ailment itself be chosen. */
  missive: boolean;
}

export type ArrivalQuestion = 'personality' | 'species' | 'ailment-card' | 'ailment' | 'brand-care';

export interface ArrivalAilment { id: string; ailmentId: string | null }

const LOWER_AILMENT_CARDS = 24;

/** Turns every card that can be turned before the player has to decide again (p.28-29). */
export const dealArrival = (draft: PatientCreationDraft, rules: ArrivalRules, draw: () => DraftCard): PatientCreationDraft => {
  let next = draft;
  if (!next.personalityCard) next = { ...next, personalityCard: draw() };
  if (next.personalityChoice === null) return next;
  if (!next.descriptorCard) next = { ...next, descriptorCard: draw() };
  if (!next.species.trim()) return next;
  if (!next.severityCard) next = { ...next, severityCard: draw() };
  if (rules.library && !rules.missive) {
    if (next.ailmentCandidateCards.length !== 2) next = { ...next, ailmentCandidateCards: [draw(), draw()], selectedAilmentCandidateIndex: null };
    if (next.selectedAilmentCandidateIndex === null) return next;
    next = { ...next, ailmentCard: next.ailmentCandidateCards[next.selectedAilmentCandidateIndex] };
  } else if (!next.ailmentCard) next = { ...next, ailmentCard: draw() };
  // A Monarch asks for more, lesser Ailments; they are kept so a reload finds the same ones.
  if (next.multipleAilmentCards.length === 0) {
    next = { ...next, multipleAilmentCards: Array.from({ length: LOWER_AILMENT_CARDS }, draw) };
  }
  return next;
};

/** Cards an Ailment asks for the moment it is known (Forager's Twitch). */
export const dealDiagnosis = (draft: PatientCreationDraft, ailments: readonly ArrivalAilment[], draw: () => DraftCard): PatientCreationDraft => {
  const waiting = ailments.filter(row => row.ailmentId === 'ailment-forager-s-twitch' && !draft.diagnosisCards[row.id]);
  return waiting.length === 0 ? draft : {
    ...draft,
    diagnosisCards: { ...draft.diagnosisCards, ...Object.fromEntries(waiting.map(row => [row.id, draw()])) }
  };
};

/** The one thing still to be decided, or null once the Patient is ready to be cared for. */
export const arrivalQuestion = (
  draft: PatientCreationDraft,
  rules: ArrivalRules,
  ailments: readonly ArrivalAilment[] = []
): ArrivalQuestion | null => {
  if (draft.personalityChoice === null) return 'personality';
  if (!draft.species.trim()) return 'species';
  if (rules.missive && !draft.missiveChoiceResolved) return 'ailment';
  if (rules.library && !rules.missive && draft.selectedAilmentCandidateIndex === null) return 'ailment-card';
  return ailments.some(row => row.ailmentId === 'ailment-brand-care' && !draft.diagnosisChoices[row.id]) ? 'brand-care' : null;
};

/** Why nobody can be met here now, or '' (one Patient at a time, p.28; a Barrow has none, p.116). */
export const arrivalBlockReason = (s: {
  activeDelve?: unknown;
  barrows?: ReadonlyArray<{ locationName: string; removed?: boolean }>;
  currentLocationName: string;
  activePatientId: string | null;
  patients: ReadonlyArray<{ id: string; status: string }>;
}): string => s.activeDelve || (s.barrows || []).some(barrow => !barrow.removed && barrow.locationName === s.currentLocationName)
  ? '큰짐승 고분에서는 환자를 맞이할 수 없어요.'
  : s.patients.some(patient => patient.id === s.activePatientId && patient.status === 'active') ? '지금 돌보는 환자를 먼저 치료해 주세요.' : '';

/** The words belong to the player; the cards of a visit that no longer fits do not carry over. */
export const restartArrival = (draft: PatientCreationDraft, fresh: PatientCreationDraft): PatientCreationDraft =>
  ({ ...fresh, name: draft.name, initialNote: draft.initialNote });
