import { useId, useState } from 'react';
import { GUIDE_PAGES, getFirstPlayMilestones, searchGuideTerms, type PlayGuideState } from '../playGuide';
import type { RulebookReferenceRequest } from '../rulebook/types';
import type { JournalTab } from '../sessionNavigation';

export interface PlayGuideProps {
  state: PlayGuideState;
  tab: JournalTab;
  onOpenReference: (request: RulebookReferenceRequest) => void;
}

/** Reading matter only: nothing here changes the campaign or turns the page. */
export default function PlayGuide({ state, tab, onOpenReference }: PlayGuideProps) {
  const id = useId();
  const [query, setQuery] = useState('');
  const page = GUIDE_PAGES[tab];
  const milestones = getFirstPlayMilestones(state);
  const terms = searchGuideTerms(query);
  const completed = milestones.filter(step => step.complete).length;

  return <div className="play-guide">
    <section className="play-guide__section" aria-labelledby={`${id}-page-title`}>
      <div className="play-guide__section-heading">
        <h3 id={`${id}-page-title`}>{page.title}</h3>
        <button type="button" className="play-guide__reference" onClick={() => onOpenReference(page.reference)}>규칙 근거</button>
      </div>
      <ol className="play-guide__steps">
        {page.steps.map((step, index) => (
          <li key={step.title} className="play-guide__step">
            <span className="play-guide__step-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <div className="play-guide__step-copy">
              <h4>{step.title}</h4><p>{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="play-guide__tip"><strong>기억해 두세요</strong> {page.tip}</p>
    </section>

    <details className="play-guide__first-play">
      <summary>첫 플레이의 다섯 걸음 <span>{completed}/5 기록됨</span></summary>
      <p>저장된 여정·환자·영약재 기록으로 해본 단계를 표시합니다.</p>
      <ol>
        {milestones.map(step => (
          <li key={step.id} className={`play-guide__milestone${step.complete ? ' play-guide__milestone--complete' : ''}${step.current ? ' play-guide__milestone--current' : ''}`}>
            <span className="play-guide__check" aria-hidden="true">{step.complete ? '✓' : '○'}</span>
            <div><strong>{step.title}</strong><p>{step.body}</p></div>
            <span>{step.complete ? '기록됨' : step.current ? '다음 경험' : '앞으로'}</span>
          </li>
        ))}
      </ol>
    </details>

    <details className="play-guide__glossary">
      <summary>낯선 말 찾기 <span>카드 · 약효 · 채집 · 거래</span></summary>
      <label htmlFor={`${id}-search`} className="play-guide__search">
        <span>궁금한 용어</span>
        <input id={`${id}-search`} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="예: FP, FAIR, 치료 기한" autoComplete="off" />
      </label>
      <p className="play-guide__aliases" role="status">{query.trim() ? `${terms.length}개 용어를 찾았습니다.` : '한글과 영문 용어를 모두 검색할 수 있어요.'}</p>
      <dl>
        {terms.map(term => (
          <div className="play-guide__term" key={term.id}>
            <dt className="play-guide__term-heading">{term.title}<span className="play-guide__aliases">{term.aliases.join(' · ')}</span></dt>
            <dd><p>{term.description}</p>{term.example && <p className="play-guide__tip">{term.example}</p>}
              <button type="button" className="play-guide__reference" onClick={() => onOpenReference(term.reference)}>규칙 근거</button>
            </dd>
          </div>
        ))}
      </dl>
      {terms.length === 0 && <p className="play-guide__empty">검색 결과가 없습니다. 다른 이름이나 짧은 단어로 찾아보세요.</p>}
    </details>
  </div>;
}
