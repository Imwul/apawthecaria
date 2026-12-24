import { useRef, useState, type ReactNode } from 'react';
import type { SecondaryDrawCard } from '../secondaryCardHistory';
import type { ChoiceOption } from '../choiceLayout';
import { cardName } from '../encounterScenePresentation';
import {
  addForagePart, basketCount, basketTime, findForageRows, groupForageRows, pressForagePart,
  type ForageBasket, type ForagePart, type ForageRow
} from '../foragingScene';
import { formatWeight } from '../foragingInventoryPresentation';
import ChoiceList from './ChoiceList';
import FocusDialog from './FocusDialog';
import { RuleTagText } from './RuleTag';
import { SceneStatusLine, type SceneStatus } from './EncounterScene';
import { ScenePromptBox, type ScenePrompt } from './ScenePromptBox';

export interface ForagingSceneProps {
  kind: string;
  /** Where the search is, as the heading. */
  title: string;
  status: SceneStatus;
  pinned?: ReactNode;
  cards: readonly SecondaryDrawCard[];
  cardImage: (suit: string, value: number) => string;
  /** What has happened so far, one sentence each. */
  told: readonly string[];
  /** Two cards were drawn and one of them is used (p.63). */
  onPickCard?: (index: number) => void;
  /** Null while the search has not reached the Reagents, or has already ended. */
  find: {
    rows: readonly ForageRow[];
    /** Hours the search itself takes; null when no time passes. */
    hours: number | null;
    /** The search is already paid for; these hours are left for more Parts. */
    spare?: number;
    /** Only the attempt counts: more Parts take no longer. */
    flat?: boolean;
    /** What else these Parts do to the time that is left. */
    timeNote?: (basket: ForageBasket) => string;
    onTake: (row: ForageRow, basket: ForageBasket) => Promise<void> | void;
    /** Leaving with nothing, and what that brings. */
    pass?: { note: string; onPass: () => void };
    /** One Part only, whatever the Reagent. */
    onlyOne?: boolean;
  } | null;
  prompt: ScenePrompt | null;
  onPrompt: (value: string | null) => void;
  message?: string;
  /** The search is over and only has to be read. */
  onEnd?: () => void;
  /** Absent while something drawn has not been written down yet. */
  onLeave?: () => void;
  onOpenReagent?: (row: ForageRow) => void;
  onOpenRulebook?: () => void;
}

const FILTER_FROM = 13;
const tagText = (tags: ForagePart['needed']) => tags.map(tag => `[${tag.tag} ${tag.value}]`).join(' ');

const reachText = (row: ForageRow): string => row.reach === 'spend' ? ` · 채집 포인트 ${row.gap} 쓰고 얻기`
  : row.reach === 'points' ? ' · 모아 둔 채집 포인트로 찾았어요' : '';

/** Two Parts may share a name and differ only in how they are prepared. */
const partName = (row: ForageRow, part: ForagePart): string =>
  row.parts.some(other => other.id !== part.id && other.name === part.name) ? `${part.name}(${part.method})` : part.name;

const partOption = (part: ForagePart, count: number, extraHour: boolean, full: boolean): ChoiceOption => ({
  value: part.id,
  ...(extraHour && count === 0 && full ? { disabled: true, disabledReason: '더 담을 시간이 없어요' } : {}),
  label: [
    `${part.name}${count > 1 ? ` ×${count}` : ''} — ${part.method}`,
    `무게 ${formatWeight(part.weight)}`,
    ...(part.uses > 1 ? [`${part.uses}회분`] : []),
    ...(extraHour && count === 0 ? ['+1시간'] : [])
  ].join(' · ') + (part.needed.length === 0 && part.others.length > 0 ? ` ${tagText(part.others)}` : ''),
  lines: [
    ...(part.needed.length > 0 ? [{ when: '필요한 약효', then: tagText(part.needed) }] : []),
    ...(part.needed.length > 0 && part.others.length > 0 ? [{ when: '다른 약효', then: tagText(part.others) }] : []),
    ...(part.missingTools.length > 0 ? [{ when: '약을 지을 때', then: `${part.missingTools.join(', ')} 필요` }] : [])
  ]
});

function Find({ row, basket, timed, full, onlyOne, onPress, onMore, onOpen }: {
  row: ForageRow;
  basket: ForageBasket | null;
  timed: boolean;
  /** No hours are left for another Part. */
  full: boolean;
  onlyOne: boolean;
  onPress: (partId: string) => void;
  onMore: (partId: string) => void;
  onOpen?: () => void;
}) {
  const mine = basket?.reagentId === row.reagentId ? basket.parts : {};
  const picked = row.parts.filter(part => mine[part.id]);
  const more = !row.single && !onlyOne;
  return <section className={`foraging-scene__find${picked.length > 0 ? ' is-picked' : ''}`} aria-label={row.name}>
    <div className="foraging-scene__find-head">
      <h4>{row.name}</h4>
      <p title={row.why || undefined}>{row.rarity > 0 && `희귀도 ${row.rarity}${reachText(row)}${row.single ? ' · 한 번에 한 병만' : ''}`}
        {onOpen && <button type="button" className="encounter-scene__undo" aria-label={`${row.name} 도감 보기`} onClick={onOpen}>도감</button>}
      </p>
    </div>
    <ChoiceList
      label={`${row.name}에서 담을 부위`}
      value={picked.map(part => part.id)}
      onChange={onPress}
      options={row.parts.map(part => partOption(part, mine[part.id] || 0, timed && more && picked.length > 0, full))}
    />
    {more && picked.map(part => <button key={part.id} type="button" className="foraging-scene__more" disabled={full} onClick={() => onMore(part.id)}>
      {partName(row, part)} 하나 더{timed && (full ? ' · 더 담을 시간이 없어요' : ' · +1시간')}
    </button>)}
  </section>;
}

/**
 * One search, read from top to bottom: the card, what it reaches, what goes in the Bag. What the
 * Patient needs comes first; the rest waits folded below. The Encounter follows in the same window.
 */
export default function ForagingScene(props: ForagingSceneProps) {
  const { find, prompt } = props;
  const [basket, setBasket] = useState<ForageBasket | null>(null);
  const [query, setQuery] = useState('');
  const [unfolded, setUnfolded] = useState<{ others?: boolean; missed?: boolean }>({});
  const [busy, setBusy] = useState(false);
  const acting = useRef(false);

  const rows = find?.rows || [];
  const shown = groupForageRows(findForageRows(rows, query));
  const reachable = rows.filter(row => row.reach !== 'missed').length;
  const chosen = basket && rows.find(row => row.reagentId === basket.reagentId);
  const count = basketCount(basket);
  const time = find ? basketTime(find, count) : { words: '', full: false };
  const timeWords = [time.words, (basket && find?.timeNote?.(basket)) || ''].filter(Boolean).join(' · ');
  const inBasket = chosen ? `${chosen.name} — ${chosen.parts.filter(part => basket.parts[part.id])
    .map(part => `${partName(chosen, part)}${basket.parts[part.id] > 1 ? ` ${basket.parts[part.id]}개` : ''}`).join(', ')}` : '';

  const act = async (work: () => Promise<void> | void) => {
    if (acting.current) return;
    acting.current = true;
    setBusy(true);
    try { await work(); } finally { acting.current = false; setBusy(false); }
  };
  const list = (group: readonly ForageRow[]) => <div className="foraging-scene__finds">
    {group.map(row => <Find
      key={row.reagentId}
      row={row}
      basket={basket}
      timed={find?.hours !== null && !find?.flat}
      full={time.full}
      onlyOne={Boolean(find?.onlyOne)}
      onPress={partId => setBasket(current => pressForagePart(find?.onlyOne ? (current?.parts[partId] ? current : null) : current, row, partId))}
      onMore={partId => setBasket(current => current && addForagePart(current, partId))}
      onOpen={props.onOpenReagent && (() => props.onOpenReagent!(row))}
    />)}
  </div>;
  const fold = (key: 'others' | 'missed', open: boolean, label: string, body: ReactNode) => <details
    className="foraging-scene__fold"
    open={unfolded[key] ?? open}
    onToggle={event => {
      const now = event.currentTarget.open;
      setUnfolded(current => (current[key] ?? open) === now ? current : { ...current, [key]: now });
    }}
  >
    <summary>{label}</summary>
    {body}
  </details>;

  return <FocusDialog label={props.kind} className={`encounter-scene foraging-scene${find && !prompt ? ' foraging-scene--wide' : ''}`} onEscape={() => { if (!busy) props.onLeave?.(); }}>
    <SceneStatusLine status={props.status} pinned={props.pinned}>
      {props.onLeave && !busy && <button type="button" className="encounter-scene__close" aria-label="나중에 이어 하기" title="나중에 이어 하기" onClick={props.onLeave}>✕</button>}
    </SceneStatusLine>

    <div className="encounter-scene__head">
      {!props.onPickCard && props.cards.map((card, index) => <img key={index} src={props.cardImage(card.suit, card.value)} alt={cardName(card)} />)}
      <div>
        <span className="encounter-scene__kind">{props.kind}{props.onOpenRulebook && <>
          {' · '}<button type="button" onClick={props.onOpenRulebook}>룰북 32쪽</button>
        </>}</span>
        <h2>{props.title}</h2>
        {props.told.map(line => <p key={line} className="foraging-scene__told"><RuleTagText text={line} /></p>)}
      </div>
    </div>

    {props.onPickCard && <section aria-label="쓸 카드 고르기">
      <h3>어느 카드로 찾을까요?</h3>
      <div className="foraging-scene__pick">
        {props.cards.map((card, index) => <button key={index} type="button" onClick={() => props.onPickCard!(index)}>
          <img src={props.cardImage(card.suit, card.value)} alt="" />
          <strong>{cardName(card)}</strong>
        </button>)}
      </div>
    </section>}

    {prompt && !props.onPickCard && <div>
      {inBasket && <p className="encounter-scene__text"><strong>✓ {inBasket}</strong></p>}
      <ScenePromptBox prompt={prompt} onPrompt={props.onPrompt} />
    </div>}

    {find && !prompt && <>
      {reachable > 0 && <div className="foraging-scene__ask">
        <h3>무엇을 담을까요?</h3>
        {rows.length >= FILTER_FROM && <div className="choice-list__filter">
          <label htmlFor="foraging-scene-find">이름·약효로 찾기</label>
          <input id="foraging-scene-find" type="search" autoComplete="off" value={query} onChange={event => setQuery(event.target.value)} />
        </div>}
      </div>}
      {shown.needed.length > 0 && <section aria-labelledby="foraging-scene-needed">
        <h4 id="foraging-scene-needed" className="foraging-scene__group">필요한 약효가 있는 재료 {shown.needed.length}가지</h4>
        {list(shown.needed)}
      </section>}
      {shown.others.length > 0 && fold('others', shown.needed.length === 0 || Boolean(query.trim()),
        `${rows.some(row => row.relevant) ? '처방과 상관없는 재료' : '얻을 수 있는 재료'} ${shown.others.length}가지`, list(shown.others))}
      {shown.missed.length > 0 && fold('missed', false, `이번 카드로는 닿지 않는 재료 ${shown.missed.length}가지`,
        <ul className="foraging-scene__missed">{shown.missed.map(row => <li key={row.reagentId} title={row.why || undefined}>
          {row.name} <small>희귀도 {row.rarity}{row.relevant && ' · 필요한 약효'}</small>
        </li>)}</ul>)}
      {query.trim() && shown.needed.length + shown.others.length + shown.missed.length === 0
        && <p className="choice-list__empty">맞는 재료가 없어요. 다른 낱말로 찾아보세요.</p>}
    </>}

    {(find || props.onEnd) && !prompt && <footer className="encounter-scene__foot foraging-scene__foot">
      <span role="status">{props.message || (!find ? ''
        : inBasket ? <><strong>{inBasket}</strong>{timeWords && ` · ${timeWords}`}</>
          : reachable > 0 ? `담을 부위를 눌러 주세요.${find.pass ? ` ${find.pass.note}` : ''}` : find.pass?.note)}</span>
      {find?.pass && reachable > 0 && <button type="button" className="btn-cozy-secondary" disabled={busy} onClick={() => void act(find.pass!.onPass)}>빈손으로 지나가기</button>}
      {find && reachable > 0
        ? <button type="button" className="btn-cozy-primary encounter-dialog__primary" disabled={!chosen || busy} onClick={() => { if (chosen && basket) void act(() => find.onTake(chosen, basket)); }}>
          {chosen?.reach === 'spend' ? `포인트 ${chosen.gap} 쓰고 담기` : '가방에 담기'}
        </button>
        : <button type="button" className="btn-cozy-primary encounter-dialog__primary" disabled={busy} onClick={() => void act(() => props.onEnd ? props.onEnd() : find?.pass?.onPass())}>다음</button>}
    </footer>}
  </FocusDialog>;
}
