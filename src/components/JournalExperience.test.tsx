import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { JOURNAL_TABS } from '../sessionNavigation';
import { BookParts, ChapterOpening, JournalNavigation, type JournalTab } from './JournalExperience';

const state = {
  currentLocationName: 'Odoak', currentRegion: 'Forest', currentSeason: 'Spring',
  bio: { name: '검증 약제사' }, journals: [], patients: [], patientArchive: []
};
const noop = () => {};
const text = (html: string) => html.replace(/<[^>]*>/g, '|').split('|').filter(Boolean);
const bookOf: Record<JournalTab, string> = {
  play: 'play', map: 'map', bio: 'bio', reagents: 'book', ailments: 'book', almanack: 'book',
  journals: 'journals', patientArchive: 'journals', livingArchive: 'journals'
};

describe('five tabs', () => {
  it.each(JOURNAL_TABS)('shows the same five and marks one for %s', tab => {
    const html = renderToStaticMarkup(<JournalNavigation activeTab={tab} onChange={noop} />);
    expect(text(html)).toEqual(['진행', '지도', '나와 가방', '책', '일지']);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain(`journal-tab--${bookOf[tab]} journal-tab--active`);
  });

  it('keeps every page of the app within two presses', () => {
    const reached = JOURNAL_TABS.flatMap(tab => {
      const parts = renderToStaticMarkup(<BookParts activeTab={tab} onChange={noop} />);
      if (parts) expect(parts.match(/aria-current="page"/g)).toHaveLength(1);
      return parts ? text(parts) : [];
    });
    expect([...new Set(reached)].sort()).toEqual(['영약재', '질환 사전', '규칙', '나의 이야기', '진료 기록', '발견과 기억'].sort());
    for (const tab of ['play', 'map', 'bio'] as const) expect(renderToStaticMarkup(<BookParts activeTab={tab} onChange={noop} />)).toBe('');
  });
});

describe('the head of a page', () => {
  const opening = (tab: Exclude<JournalTab, 'play'>, campaign: object = state) =>
    renderToStaticMarkup(<ChapterOpening tab={tab} state={campaign} maxCarry={4} onOpenReference={noop} />);

  it.each(JOURNAL_TABS.filter(tab => tab !== 'play'))('names %s and links its rule, without sending the reader elsewhere', tab => {
    const original = structuredClone(state);
    const html = opening(tab as Exclude<JournalTab, 'play'>);
    expect(html).toContain(`aria-labelledby="chapter-title-${tab}"`);
    expect(html).toContain(`id="chapter-title-${tab}"`);
    // The rules page is itself the rules.
    expect(html.match(/<button/g) || []).toHaveLength(tab === 'almanack' ? 0 : 1);
    expect(html.includes('이 화면의 규칙')).toBe(tab !== 'almanack');
    expect(html.match(/<li>/g) || []).toHaveLength(tab === 'almanack' ? 0 : 2);
    expect(state).toEqual(original);
  });

  it('counts only what the player wrote as journal pages', () => {
    const memory = (id: string) => ({ id, title: id, text: id, timestamp: 1, semantic: { version: 1, category: 'player-memory', origin: 'player', memory: id } });
    const html = opening('journals', { ...state, currentSeason: 'Autumn', journals: [memory('a'),
      { id: 'activity', title: '여정 시작', text: '여정 시작', timestamp: 2, semantic: { version: 1, category: 'activity', origin: 'engine', outcome: '여정 시작' } }, memory('b')] });
    expect(html).toContain('<li>2편의 일지</li><li>가을</li>');
  });
});
