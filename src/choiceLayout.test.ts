import { describe, expect, it } from 'vitest';
import { layoutChoices, needsChoiceFilter } from './choiceLayout';

const options = (...labels: string[]) => labels.map((label, index) => ({ value: String(index + 1), label }));

describe('laying choices out on the page', () => {
  it('drops the numbering a drop-down needed and keeps the values', () => {
    const { rows, compact } = layoutChoices(options('1. 목소리 큰', '2. 수줍은', '3. 다정한'));
    expect(rows.map(row => [row.value, row.title, row.detail])).toEqual([['1', '목소리 큰', ''], ['2', '수줍은', ''], ['3', '다정한', '']]);
    expect(compact).toBe(true);
  });

  it('keeps a number that belongs to the text', () => {
    expect(layoutChoices(options('1. 봄', '7. 여름')).rows.map(row => row.title)).toEqual(['1. 봄', '7. 여름']);
  });

  it('puts the explanation after the first separator on its own line', () => {
    const { rows, compact } = layoutChoices(options('지금 사용 · 이번 조우 무시', '아껴 두기 · 조우 진행 · 다음에'));
    expect(rows.map(row => [row.title, row.detail])).toEqual([['지금 사용', '이번 조우 무시'], ['아껴 두기', '조우 진행 · 다음에']]);
    expect(compact).toBe(false);
  });

  it('offers a filter only for long lists', () => {
    expect(needsChoiceFilter(options(...Array.from({ length: 12 }, String)))).toBe(false);
    expect(needsChoiceFilter(options(...Array.from({ length: 13 }, String)))).toBe(true);
    expect(layoutChoices([])).toEqual({ rows: [], compact: false });
  });
});
