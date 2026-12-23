import { readCalendarClocks } from './calendarTime';
export { getCampaignNextAction, type CampaignNextAction } from './campaignNextAction';

export interface CampaignContinuityState {
  bio?: { name?: string };
  patients?: import('./patientTimerProjection').PatientTimerProjectionState['patients'];
  scroungingTimer?: number;
  pendingTreatmentReward?: unknown;
  journeyActive?: boolean;
  journey?: {
    journeyId?: string;
    destinationId?: string;
    status?: 'setup' | 'active' | 'ending' | 'completed' | 'abandoned';
  } | null;
  pendingEnding?: {
    journeyId?: string;
    selectedOutcome?: 'success' | 'partial' | 'failure' | 'abandoned';
  } | null;
  downtimeRequired?: boolean;
  downtimeCompleted?: boolean;
  pendingEncounter?: unknown;
  pendingForaging?: unknown;
  pendingBarter?: {
    status?: string;
    /** p.125: the trade is for a Barrow Delve, not for a Patient. */
    delveRunId?: string;
    paymentRequired?: number;
    awaitingImmediateRemedy?: boolean;
    immediateRemedyPatientId?: string;
    immediateRemedyAilmentIds?: string[];
  } | null;
  pendingManualEffect?: unknown;
  manualEffectQueue?: unknown[];
  pendingPatientArchive?: unknown;
  activeAilment?: unknown;
  activePatientId?: unknown;
  scroungingMode?: boolean;
  needsLocalHelpBeforeMove?: boolean;
  currentLocationName?: string;
  currentMapLocationId?: string;
  journeyDestination?: string;
  calendarDays?: number;
  calendarMaxDays?: number;
  pursuedByBehemoth?: unknown;
  activeDelve?: unknown;
}

interface CalendarState {
  calendarDays?: number;
  calendarMaxDays?: number;
  cumulativeDays?: number;
  calendarHistory?: string[];
}

export const applyManualCalendarAdjustment = <T extends CalendarState>(state: T, requestedDay: number): T => {
  const maximum = Math.max(0, Math.floor(state.calendarMaxDays || 0));
  const clocks = readCalendarClocks(state);
  const previous = clocks.calendarDays;
  const next = Math.max(0, Math.min(maximum, Math.floor(requestedDay)));
  const delta = next - previous;
  if (delta === 0) return {
    ...state,
    calendarDays: clocks.calendarDays,
    cumulativeDays: clocks.cumulativeDays
  };
  const direction = delta > 0 ? `+${delta}` : String(delta);
  return {
    ...state,
    calendarDays: next,
    cumulativeDays: Math.max(0, clocks.cumulativeDays + delta),
    calendarHistory: [
      ...(state.calendarHistory || []),
      `${next}일째: 앱 밖 판정 반영을 위해 달력을 직접 조정했습니다. (경과일 ${direction})`
    ]
  };
};

interface LegacySeasonState {
  completedSeasons?: unknown;
  journals?: Array<{ id?: string; title?: string }>;
}

const isRecordedSeasonBoundary = (entry: { id?: string; title?: string }) => {
  const id = entry.id || '';
  const title = entry.title || '';
  return id.startsWith('season_settle_')
    || /^season:.+:journal$/.test(id)
    || /계절 (?:전환|정산 결과)/.test(title)
    || /^(Spring|Summer|Autumn|Winter) to (Spring|Summer|Autumn|Winter)$/.test(title);
};

export const inferCompletedSeasons = (state: LegacySeasonState): number => {
  const explicit = typeof state.completedSeasons === 'number'
    ? state.completedSeasons
    : typeof state.completedSeasons === 'string' && /^\d+$/.test(state.completedSeasons.trim())
      ? Number(state.completedSeasons)
      : null;
  if (Number.isSafeInteger(explicit)) {
    return Math.max(0, explicit as number);
  }
  const recorded = (state.journals || []).filter(isRecordedSeasonBoundary);
  return new Set(recorded.map((entry, index) => entry.id || `${index}:${entry.title}`)).size;
};
