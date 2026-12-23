import { useState, type ReactNode } from 'react';
import ChoiceList from './ChoiceList';
import FocusDialog from './FocusDialog';
import { RuleTagText } from './RuleTag';
import { SceneStatusLine, type SceneStatus } from './EncounterScene';

/** What has happened, one sentence each, on the page itself instead of in a notice. */
export function StoryLines({ lines }: { lines: readonly string[] }) {
  return lines.length > 0 ? <ul className="encounter-scene__story">{lines.map(line => <li key={line}><RuleTagText text={line} /></li>)}</ul> : null;
}

/** A press that was made, with the way back while there still is one. */
export function Chosen({ children, onUndo, undoLabel = '되돌리기' }: { children: ReactNode; onUndo?: () => void; undoLabel?: string }) {
  return <div className="encounter-scene__chosen">
    <div><strong><span aria-hidden="true">✓</span> {children}</strong></div>
    {onUndo && <button type="button" className="encounter-scene__undo" onClick={onUndo}>{undoLabel}</button>}
  </div>;
}

/** Animals the rulebook suggests for the card, or any other in the player's own words. */
export function SpeciesPicker({ options, value, onPick }: { options: readonly string[]; value: string; onPick: (species: string) => void }) {
  const [own, setOwn] = useState(options.includes(value) ? '' : value);
  return <div className="care-species">
    {options.length > 0 && <ChoiceList decides label="어떤 동물인가요?" value={value} options={options.map(species => ({ value: species, label: species }))} onChange={onPick} />}
    <form className="care-species__own" onSubmit={event => { event.preventDefault(); if (own.trim()) onPick(own.trim()); }}>
      <label>{options.length > 0 ? '다른 동물이라면' : '어떤 동물인가요?'}
        <input type="text" value={own} placeholder="예: 다리를 저는 늙은 여우" onChange={event => setOwn(event.target.value)} />
      </label>
      <button type="submit" disabled={!own.trim()}>이 동물로 하기</button>
    </form>
  </div>;
}

/** The sheet every care window is written on: facts on top, the scene, one button onward. */
export function CareWindow({ kind, page, title, picture, status, pinned, wide, onLeave, leaveLabel = '나중에 이어 하기', onOpenRulebook, waiting, footNote, next, children }: {
  kind: string;
  page: number;
  title: string;
  picture?: ReactNode;
  status: SceneStatus;
  pinned?: ReactNode;
  wide?: boolean;
  /** Absent when there is no way back, such as with a card already turned. */
  onLeave?: () => void;
  /** Said by the ✕ when leaving gives up instead of putting off. */
  leaveLabel?: string;
  onOpenRulebook?: () => void;
  /** Why the way onward is closed. */
  waiting?: string;
  footNote?: string;
  next?: { label: string; disabled?: boolean; onPress: () => void };
  children: ReactNode;
}) {
  return <FocusDialog label={kind} className={`encounter-scene care-scene${wide ? ' foraging-scene--wide' : ''}`} onEscape={() => onLeave?.()}>
    <SceneStatusLine status={status} pinned={pinned}>
      {onLeave && <button type="button" className="encounter-scene__close" aria-label={leaveLabel} title={leaveLabel} onClick={onLeave}>✕</button>}
    </SceneStatusLine>
    <div className="encounter-scene__head">
      {picture}
      <div>
        <span className="encounter-scene__kind">{kind}{onOpenRulebook && <>{' · '}<button type="button" onClick={onOpenRulebook}>룰북 {page}쪽</button></>}</span>
        <h2>{title}</h2>
      </div>
    </div>
    {children}
    {(next || waiting) && <footer className="encounter-scene__foot foraging-scene__foot">
      <span id="care-scene-waiting" role="status"><RuleTagText text={waiting || footNote || ''} /></span>
      {next && <button type="button" className="btn-cozy-primary encounter-dialog__primary" disabled={next.disabled || Boolean(waiting)} aria-describedby="care-scene-waiting" onClick={next.onPress}>{next.label}</button>}
    </footer>}
  </FocusDialog>;
}
