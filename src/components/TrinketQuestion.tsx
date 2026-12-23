import { isUnnamedTrinket } from '../trinketNaming';

/** p.56: asks what the newest trinket is, while it has no name. It opens the window with the three cards. */
export default function TrinketQuestion({ trinkets, onAsk }: { trinkets: readonly string[]; onAsk: () => void }) {
  if (!isUnnamedTrinket(trinkets.at(-1))) return null;
  return <button type="button" className="sheet-trinket-draw" onClick={onAsk} title="카드 세 장으로 새 장신구가 어떤 물건인지 정해요 (룰북 56쪽)">어떤 물건?</button>;
}
