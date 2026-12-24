import { getCampaignNextAction } from '../campaignContinuity';
import type { JournalTab } from '../sessionNavigation';
import type { RulebookReferenceRequest } from './types';

export const referenceForJournalTab = (tab: JournalTab, state: any): RulebookReferenceRequest => {
  if (tab === 'play') return getCampaignNextAction(state).reference;
  if (tab === 'ailments') return state.activeAilment?.name
    ? { page: 26, query: state.activeAilment.name, title: '질환과 진료 조건' }
    : { page: 26, entryId: 'procedure:diagnosis', title: '질환과 진료 조건' };
  if (tab === 'reagents') return { page: 27, entryId: 'chapter:reagents', title: '영약재 부위와 조제' };
  if (tab === 'bio') return { page: 10, entryId: 'chapter:character', title: '약제사와 여행 채비' };
  if (tab === 'map') return { page: 22, entryId: 'procedure:move', title: '이동 규칙' };
  if (tab === 'almanack') return { page: 56, entryId: 'chapter:general-almanack', title: '도구·서비스·동행' };
  if (tab === 'patientArchive') return { page: 28, entryId: 'chapter:patients', title: '환자와 진료 기록' };
  if (tab === 'livingArchive') return { page: 7, entryId: 'chapter:introduction', title: '기억과 저널링' };
  return { page: 7, entryId: 'chapter:introduction', title: '저널링과 캠페인 기록' };
};
