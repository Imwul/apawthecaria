import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import GuideDialog from './GuideDialog';
import { LegacyGoalCounter } from './LegacyGoalCounter';
import { CaseClosing, LeftOffPage, OtherWays } from './PlayPages';

const html = (node: ReactElement) => renderToStaticMarkup(node);
const status = { days: '남은 날 9일', goal: '목표 2/6' };
const act = { label: '이어 보기', onPress: vi.fn() };

describe('pages of the play screen', () => {
  it('offers one way back into a scene that was closed half-way', () => {
    const page = html(<LeftOffPage status={status} title="쓰러진 나무 헤치기" note="아직 끝나지 않았어요." act={act} />);
    expect(page.match(/<button/g)).toHaveLength(1);
    expect(page.indexOf('쓰러진 나무 헤치기')).toBeLessThan(page.indexOf('이어 보기'));
  });

  it('keeps what the player had already written about a closed case', () => {
    const page = html(<CaseClosing status={status} patient="솔" ailment="첫 열병" cured note="따뜻한  차를\n나눴다" onDone={vi.fn()} />);
    expect(page).toContain('따뜻한  차를');
    expect(page).toContain('다 나았어요');
  });

  it('says nothing when nothing else is open here', () => {
    expect(html(<OtherWays ways={[]} />)).toBe('');
    expect(html(<OtherWays ways={[act]} />)).toContain('다른 일을 할까요?');
  });

  it('lets a goal of the oldest saves be counted by hand', () => {
    const counter = (title: string, regions: string[] = []) => html(<LegacyGoalCounter title={title} met={false} count={0} regions={regions} onCount={vi.fn()} onRegions={vi.fn()} />);
    expect(counter('자아 성찰')).toMatch(/disabled="">하나 빼기/);
    expect(counter('방랑벽', ['Bog'])).toContain('늪지 ✕');
    expect(counter('방랑벽', ['Bog'])).not.toContain('<option value="Bog"');
  });

  it('opens the guide and the rules over the page, with nothing in it that turns the page', () => {
    const page = html(<GuideDialog state={{ bio: { name: '솔' }, journeyActive: true }} tab="play" onOpenReference={vi.fn()} onClose={vi.fn()} />);
    expect(page).toContain('aria-modal="true"');
    expect(page.indexOf('한 번의 여정은')).toBeLessThan(page.indexOf('지금 참고할 규칙'));
    expect(page).not.toContain('해당 화면으로');
  });
});
