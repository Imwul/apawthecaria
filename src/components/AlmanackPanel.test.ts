import { describe, expect, it } from 'vitest';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AlmanackPanel from './AlmanackPanel';
import RuleReading from './RuleReading';
import RulebookReferenceDrawer from './RulebookReferenceDrawer';
import { shownReference } from '../rulebook/readingPresentation';

type Panel = ComponentProps<typeof AlmanackPanel>;
const context = (extra: Partial<Panel['gameplayContext']> = {}): Panel['gameplayContext'] =>
  ({ currentRegion: 'Forest', currentSeason: 'Spring', requirements: [], ...extra });
const page = (extra: Partial<Panel['gameplayContext']> = {}) =>
  renderToStaticMarkup(createElement(AlmanackPanel, { gameplayContext: context(extra) }));
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' ');
const reading = (id: string) => {
  const entry = shownReference(id)!;
  return words(renderToStaticMarkup(createElement(RuleReading, { entry, page: entry.sourcePage, endPage: entry.endPage, onOpen: () => {} })));
};
/** How the app is built, not how the game is played. */
const APP_TALK = /앱 규칙|자동 처리|자동 적용|직접 적용|직접 판정|판정 기준|확인 필요|PDF|원문 색인|원문 참고|원문 표|원문 위치|연결된 규칙|현재 consumer|개인 참고 기록|정식 규칙|서술 포함/;

describe('the rules page of the book', () => {
  it('opens on the rules themselves, right under the search', () => {
    const html = page();
    expect(html.indexOf('type="search"')).toBeLessThan(html.indexOf('rules-page__list'));
    expect(html).toContain('약제사와 길동무 만들기');
    expect(html).toContain('채집');
    expect(html).not.toContain('도깨비불');
    expect(words(html)).not.toMatch(APP_TALK);
  });

  it('offers the patient only while there is one', () => {
    expect(page()).not.toContain('환자에게 듣는 부위');
    expect(page({ requirements: [{ tag: 'PAIN', threshold: 2 }] })).toContain('환자에게 듣는 부위');
  });

  it('reads an Encounter once: the scene, its choices, and a way to the rule behind it', () => {
    const text = reading('encounter:travel-bog-a-2');
    expect(text).toContain('불빛을 따라가기');
    expect(text).toMatch(/\s♥ — /);
    expect(text).toContain('♣ 또는 ♠ — ');
    expect(text).not.toMatch(APP_TALK);
    expect(text).not.toContain('이동을 끝낸 지역과 계절에 맞는 조우를 읽습니다');
    expect(text).toContain('이동 조우');
    expect(shownReference('printed-effect:printed:travel-bog-a-2')?.id).toBe('encounter:travel-bog-a-2');
  });

  it('reads an ailment as a player meets it', () => {
    const text = reading('ailment:ailment-crestfallen');
    expect(text).toContain('중간');
    expect(text).toContain('밝은 색의 식물 영약재');
    expect(text).toContain('치료하지 못하면');
    expect(text).not.toMatch(APP_TALK);
    expect(text).not.toContain('Include a brightly');
  });

  it('explains a rule in Korean without a second heading of the same thing', () => {
    const text = reading('procedure:foraging');
    expect(text).toContain('카드 값이 재료의 희귀도 이상이면 얻습니다');
    expect(text).not.toContain('한국어 플레이 안내');
  });

  it('uses the same reading in the rule drawer', () => {
    const drawer = words(renderToStaticMarkup(createElement(RulebookReferenceDrawer, { request: { entryId: 'printed-effect:printed:travel-bog-a-2' }, onClose: () => {} })));
    expect(drawer).toContain('도깨비불');
    expect(drawer).toContain('불빛을 따라가기');
    expect(drawer).not.toMatch(APP_TALK);
  });
});
