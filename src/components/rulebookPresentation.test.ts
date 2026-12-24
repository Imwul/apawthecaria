import { describe, expect, it } from 'vitest';
import {
  formatRulebookDetailValue,
  RULEBOOK_KIND_LABELS
} from './rulebookPresentation';

describe('rulebook presentation copy', () => {
  it('names each kind of entry with the word the game uses', () => {
    expect(RULEBOOK_KIND_LABELS.companion).toBe('동행');
    expect(RULEBOOK_KIND_LABELS.procedure).toBe('규칙');
    expect(RULEBOOK_KIND_LABELS.rule).toBe('규칙');
    expect(RULEBOOK_KIND_LABELS.remedy).toBe('영약재 부위');
    expect(RULEBOOK_KIND_LABELS.source).toBe('룰북 원문');
  });

  it('localizes common enum, availability, preparation, and tool values', () => {
    expect(formatRulebookDetailValue('Type', 'PLANT')).toBe('식물');
    expect(formatRulebookDetailValue('Region', 'Bog: Common / Loch: Unavailable')).toBe('늪지: 흔함 · 호수: 없음');
    expect(formatRulebookDetailValue('Preparation', 'GROUND, CRUSHED')).toBe('갈기 · 부수기');
    expect(formatRulebookDetailValue('Required Tool', 'camp-kettle, paws')).toBe('낡은 캠프 주전자 · 앞발/발톱');
    expect(formatRulebookDetailValue('Weight', String(2 / 3))).toBe('2/3');
  });
});
