import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { appSource } from '../appFunctionTestkit';
import ArchiveFolds from './ArchiveFolds';

const componentSource = (name: string) => {
  const from = appSource.indexOf(`function ${name}(`);
  return appSource.slice(from, appSource.indexOf('\n}\n', from));
};

describe('the whole records in 발견과 기억', () => {
  it('names every book with how much is in it, and lays none out before it is opened', () => {
    const render = vi.fn(() => 'body');
    const html = renderToStaticMarkup(<ArchiveFolds folds={[{ id: 'a', title: '세계 도감', note: '12가지', render }]} />);
    expect(html).toContain('세계 도감 <span>12가지</span>');
    expect(render).not.toHaveBeenCalled();
  });

  it('keeps each record in one place: the four books there, only the personal journal in 나의 이야기', () => {
    const archive = componentSource('LivingArchiveView');
    const journal = componentSource('JournalsView');
    for (const title of ['세계 도감', '여정 기록장', '방랑 연대기', '은퇴의 전당과 약제소']) {
      expect(archive).toContain(title);
      expect(journal).not.toContain(title);
    }
    expect(journal).not.toContain('<PatientArchiveView');
    expect(journal).toContain('journal-personal-spread');
  });
});
