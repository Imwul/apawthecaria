import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../rules/data/encounters';
import { REAGENTS } from '../rules/data/reagents';
import { RULEBOOK_REFERENCE_BY_ID, RULEBOOK_REFERENCE_ENTRIES } from './referenceRegistry';
import { ENTRY_CATEGORIES, categoryOf, readableReference, referenceChoices, relatedReferences, searchReadableReferences } from './readingPresentation';
import { rulebookFacts } from '../components/rulebookPresentation';
import { READER_GUIDES, readerGuideForPage } from './readerGuide';
import { CATALOGUE_READING_KO } from './catalogueReadingKo';

describe('Korean in-app rulebook reading', () => {
  it('provides a sourced guide for every playable source page', () => {
    for (let page = 6; page <= 220; page++) expect(readerGuideForPage(page), `p.${page}`).toBeDefined();
    for (const guide of READER_GUIDES) {
      expect(guide.steps.length).toBeGreaterThan(0);
      expect(guide.exception).toMatch(/[가-힣]/);
    }
  });
  it('renders every encounter and every choice in Korean', () => {
    const missing: string[] = [];
    for (const encounter of ENCOUNTERS) {
      const entry = RULEBOOK_REFERENCE_BY_ID.get(`encounter:${encounter.id}`)!;
      const display = readableReference(entry);
      if (!/[가-힣]/.test(display.title)) missing.push(`${entry.id}:title:${display.title}`);
      if (!/[가-힣]/.test(display.summary)) missing.push(`${entry.id}:summary:${display.summary}`);
      const choices = referenceChoices(entry);
      expect(choices).toHaveLength(encounter.choices.length);
      choices.forEach((choice, index) => { if (!/[가-힣]/.test(choice)) missing.push(`${entry.id}:${index}:${choice}`); });
    }
    expect(missing).toEqual([]);
  });
  it('localizes reading without mutating rule IDs, numbers, or search filters', () => {
    const before = JSON.stringify(RULEBOOK_REFERENCE_ENTRIES);
    RULEBOOK_REFERENCE_ENTRIES.forEach(entry => {
      const shown = readableReference(entry);
      expect(shown.id).toBe(entry.id);
      expect(shown.ownerId).toBe(entry.ownerId);
      expect(shown.sourcePage).toBe(entry.sourcePage);
      for (const label of ['Potency', 'Weight', 'Uses', 'Timer', 'Base Rarity']) {
        expect(shown.details.find(row => row.label === label)?.value).toBe(entry.details.find(row => row.label === label)?.value);
      }
      expect(shown.details.some(row => /consumer|Canonical flow|Transaction/.test(row.label))).toBe(false);
    });
    expect(JSON.stringify(RULEBOOK_REFERENCE_ENTRIES)).toBe(before);
  });
  it('finds localized titles as well as canonical English names and page references', () => {
    expect(searchReadableReferences('댐 때문에').some(row => row.kind === 'encounter')).toBe(true);
    expect(searchReadableReferences('채집').some(row => row.kind === 'procedure')).toBe(true);
    expect(searchReadableReferences('Wingbreak').some(row => row.kind === 'ailment')).toBe(true);
    expect(searchReadableReferences('p.171').every(row => row.sourcePage <= 171 && (row.endPage || row.sourcePage) >= 171)).toBe(true);
    expect(searchReadableReferences('라벤더').some(row => row.ownerId === 'reagent-lavender')).toBe(true);
  });
  it('shares bilingual ingredient names and English game tags with the reference reader', () => {
    for (const reagent of REAGENTS) {
      const title = readableReference(RULEBOOK_REFERENCE_BY_ID.get(`ingredient:${reagent.id}`)!).title;
      expect(title).toContain(reagent.canonicalName);
      expect(title).toMatch(/[가-힣]/);
      for (const part of reagent.preparations) {
        const reading = readableReference(RULEBOOK_REFERENCE_BY_ID.get(`remedy:${part.id}`)!);
        expect(reading.title).toContain(reagent.canonicalName);
        expect(reading.title).toMatch(/[가-힣]/);
        for (const tag of part.tags) expect(reading.summary).toContain(`${tag.tag} ${tag.value}`);
      }
    }
  });
  it('covers every service, clinic, wagon, companion, upgrade and barrow with authored Korean guidance', () => {
    const entries = RULEBOOK_REFERENCE_ENTRIES.filter(row => ['service', 'clinic', 'wagon', 'companion', 'barrow'].includes(row.kind) || (row.kind === 'tool' && row.sourcePage === 66));
    expect(entries).toHaveLength(61);
    for (const entry of entries) {
      expect(CATALOGUE_READING_KO[entry.id], entry.id).toBeDefined();
      expect(readableReference(entry).summary).toMatch(/[가-힣]/);
      expect(readableReference(entry).details.some(row => row.value.startsWith('{'))).toBe(false);
    }
    expect(readableReference(RULEBOOK_REFERENCE_BY_ID.get('service:smithing')!).details.find(row => row.label === 'Unlock / Location')?.value).toContain('모든 도시');
    expect(searchReadableReferences('깊은 곳의 수확').map(row => row.id)).toContain('service:pick-of-the-deep');
  });
  it('calls out exceptional rules instead of presenting the summary as exhaustive automation', () => {
    expect(readerGuideForPage(33)?.steps.join(' ')).toContain('타이머를 줄이기 전에 치료');
    expect(readerGuideForPage(37)?.steps.join(' ')).toContain('모든 타이머가 0보다');
    expect(readerGuideForPage(48)?.exception).toContain('동시 편집');
    expect(readerGuideForPage(121)?.steps.join(' ')).toContain('증감 효과를 무시');
  });
  it('lists each thing once: one line per rule, and no second copy of an Encounter or an ailment', () => {
    const listed = searchReadableReferences('');
    expect(listed.filter(row => ['printed-effect', 'table', 'example', 'guidance', 'downtime'].includes(row.kind))).toEqual([]);
    const rules = searchReadableReferences('', '규칙');
    const guides = rules.map(row => readerGuideForPage(row.sourcePage)!.title);
    expect(new Set(guides).size).toBe(guides.length);
    expect(guides).toEqual(READER_GUIDES.map(guide => guide.title));
    for (const entry of listed) expect(ENTRY_CATEGORIES).toContain(categoryOf(entry));
  });
  it('puts the rule of that name first, then everything else that mentions it', () => {
    expect(searchReadableReferences('채집')[0].id).toBe('procedure:foraging');
    // Titles with the word come first, then the rules that mention it, then the rest.
    const flying = searchReadableReferences('비행').filter(row => !readableReference(row).title.includes('비행'));
    const rules = flying.filter(row => categoryOf(row) === '규칙');
    expect(rules.map(row => row.id)).toContain('procedure:move');
    expect(flying.slice(0, rules.length)).toEqual(rules);
    expect(searchReadableReferences('도깨비불').map(row => row.id)[0]).toBe('encounter:travel-bog-a-2');
    for (let page = 6; page <= 220; page++) expect(searchReadableReferences(`p.${page}`).length, `p.${page}`).toBeGreaterThan(0);
  });
  it('tells every fact in the words of the game', () => {
    const left: string[] = [];
    for (const entry of searchReadableReferences('')) {
      const row = readableReference(entry);
      for (const fact of rulebookFacts(row)) {
        const text = `${fact.label}: ${fact.value}`;
        if (/직접 적용|직접 판정|자동 적용|확인 필요|원문|consumer|\baction\b|undefined/.test(text)) left.push(`${row.id} ${text}`);
        // An English sentence, not a printed name such as Spoolkeep or Guild of Fishfinders.
        if (/\b(?:the|this|can|you|with|each|any|only|from)\b/.test(text.replace(/\([^)]*\)/g, '')) && fact.label !== '제공하는 곳') left.push(`${row.id} ${text}`);
        if (fact.value === row.summary) left.push(`${row.id} repeats its summary`);
      }
      if (/\b(?:lesser|intermediate|severe|dire|Insect|Weather|Behemoth|Beast|Timer)\b/.test(row.summary)) left.push(`${row.id} ${row.summary}`);
    }
    expect(left).toEqual([]);
  });
  it('offers a remedy under an ailment only when it is strong enough', () => {
    const ailment = RULEBOOK_REFERENCE_BY_ID.get('ailment:ailment-the-runs')!;
    const nervefright = RULEBOOK_REFERENCE_BY_ID.get('ailment:ailment-nervefright')!;
    const parts = (entry: typeof ailment) => relatedReferences(entry).find(group => group.label === '영약재 부위')?.entries.map(row => row.id) || [];
    expect(parts(ailment)).toContain('remedy:animal-sheddings-pellets-crushed-1');
    expect(parts(nervefright).length).toBeGreaterThan(0);
    for (const id of parts(nervefright)) {
      const potency = RULEBOOK_REFERENCE_BY_ID.get(id)!.details.find(row => row.label === 'Potency')!.value;
      expect(potency, id).toMatch(/(?:INSTINCT|NERVES|MOOD) 3/);
    }
    for (const entry of searchReadableReferences('')) for (const group of relatedReferences(entry)) {
      expect(group.entries.some(row => row.id === entry.id || ['printed-effect', 'table'].includes(row.kind)), entry.id).toBe(false);
    }
  });
});
