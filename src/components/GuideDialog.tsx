import type { RulebookReferenceRequest } from '../rulebook/types';
import type { JournalTab } from '../sessionNavigation';
import type { PlayGuideState } from '../playGuide';
import FocusDialog from './FocusDialog';
import PlayGuide from './PlayGuide';
import QuickRules from './QuickRules';

/** Help stands over the page it was asked on; closing it leaves that page as it was. */
export default function GuideDialog({ state, tab, onOpenReference, onClose }: {
  state: PlayGuideState; tab: JournalTab;
  onOpenReference: (request: RulebookReferenceRequest) => void; onClose: () => void;
}) {
  return <FocusDialog label="플레이 길잡이" className="guide-dialog" onEscape={onClose}>
    <header className="guide-dialog__head">
      <h2>플레이 길잡이</h2>
      <button type="button" className="encounter-scene__close" aria-label="닫기" title="닫기" onClick={onClose}>✕</button>
    </header>
    <PlayGuide state={state} tab={tab} onOpenReference={onOpenReference} />
    <QuickRules state={state} onOpenReference={onOpenReference} />
  </FocusDialog>;
}
