import { describe, expect, it } from 'vitest';
import { appSource } from './appFunctionTestkit';
import { FAMILIAR_BENEFITS, getActiveFamiliarMechanic } from './rulesEngine';
import { journalDisplayTitle, presentJournalEntry } from './journalSemantics';
import { barrowNoteKo } from './restText';
import { familiarBenefitLabel, familiarHelper, patientDisplayName } from './shownNames';

describe('names kept in saves and shown in the words of the glossary', () => {
  it('replaces only the names the app gave, never one the player typed', () => {
    expect(['', '이름 없는 환자', '이름을 정하지 않은 야수'].map(patientDisplayName)).toEqual(Array(3).fill('이름을 정하지 않은 동물'));
    expect(patientDisplayName('야수 모리')).toBe('야수 모리');
  });

  it('puts no saved patient name on a page before it is read through patientDisplayName', () => {
    const raw = appSource.split('\n').filter(line => />\{[^{}]*(?:atient|atientLegacy)[?!]?\.name\b/.test(line) && !line.includes('patientDisplayName('));
    expect(raw).toEqual([]);
  });

  it('shows the brave Familiar by the new word while an old save still finds its help', () => {
    const saved = '용감한 동반자 (Brave)';
    expect(getActiveFamiliarMechanic({ bio: { familiarBenefit: saved } } as never)).toBe('brave');
    expect(familiarBenefitLabel(saved)).toBe('용감한 길동무 (Brave)');
    expect(FAMILIAR_BENEFITS.map(row => familiarHelper(row.name)).filter(text => /길동무 길동무|동반자/.test(text))).toEqual([]);
  });

  it('reads the almanac note of a Barrow in Korean, whatever was saved', () => {
    expect(barrowNoteKo('Towering 큰짐승 고분, East, 15+')).toBe('거대한 큰짐승의 고분 · 동쪽 · 15경로 넘게');
    expect(barrowNoteKo('Many Behemoth Barrow, North, 1-2')).toBe('무리 지은 큰짐승의 고분 · 북쪽 · 1~2경로');
    expect(barrowNoteKo('Towering 큰짐승 고분, 북쪽, 24경로')).toBe('거대한 큰짐승의 고분 · 북쪽 · 24경로');
    expect(barrowNoteKo('Violent 큰짐승')).toBe('난폭한 큰짐승');
    expect(barrowNoteKo('산에서 만난 Violent 큰짐승')).toBeNull();
  });

  it('reads an old journal row the app wrote in today\'s words, and leaves the player\'s own rows alone', () => {
    const old = { id: 'patient:arrival', type: 'info', title: '새 환자: 이름을 정하지 않은 야수', text: '', semantic: {
      version: 1 as const, category: 'gameplay-event' as const, origin: 'engine' as const, outcome: '첫인상: 묵묵한\n병증: 감기', context: { patient: '이름을 정하지 않은 야수' }
    } };
    expect(journalDisplayTitle(old)).toBe('새 환자: 이름을 정하지 않은 동물');
    expect(presentJournalEntry(old)).toMatchObject({ outcome: '첫인상: 묵묵한\n질환: 감기', context: { patient: '이름을 정하지 않은 동물' } });
    expect(journalDisplayTitle({ ...old, title: '새 환자: 야수 모리' })).toBe('새 환자: 야수 모리');
    const mine = { id: 'journal:manual:1', title: '이름을 정하지 않은 야수', text: '병증: 내 글', semantic: { version: 1 as const, category: 'player-memory' as const, origin: 'player' as const, memory: '병증: 내 글' } };
    expect(journalDisplayTitle(mine)).toBe(mine.title);
    expect(presentJournalEntry(mine).memory).toBe('병증: 내 글');
  });
});
