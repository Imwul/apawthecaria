import { describe, expect, it } from 'vitest';

import { partOf } from '../appFunctionTestkit';
import { CATALOGUE_READING_KO } from '../rulebook/catalogueReadingKo';
import { RULEBOOK_REFERENCE_ENTRIES } from '../rulebook/referenceRegistry';
import { DELVE_TALES } from '../restText';
import { localizeGameplayMessage } from './engineMessagesKo';
import { localizeCanonicalToolName, localizeCompanionName } from './gameplayKo';

const plain = (name: string) => name.replace(/\s*\([^)]*\)\s*$/u, '').trim();
const titleOf = (id: string) => CATALOGUE_READING_KO[id]?.title;
/** `{ id: '…', name: '…' }` rows of one of the app's own lists. */
const listed = (list: string): Array<[string, string]> => [...partOf(list).matchAll(/\bid: '([^']+)',\s*name: '([^']+)'/g)].map(match => [match[1], plain(match[2])]);
const kebab = (id: string) => id.replace(/_/g, '-').replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

describe('one thing has one Korean name (TERMS.md)', () => {
  const apart = (rows: Array<[string, string, string | undefined]>) => rows.filter(([, here, there]) => here !== there).map(([id, here, there]) => `${id}: ${here} / ${there}`);

  it('lists nothing in the shop that the rulebook reader calls something else', () => {
    const shop = [
      ...listed('WAGON_UPGRADES_DB').map(([id, name]): [string, string, string | undefined] => [`wagon:${kebab(id)}`, name, titleOf(`wagon:${kebab(id)}`)]),
      ...listed('COMPANIONS_DB').map(([id, name]): [string, string, string | undefined] => [`companion:${kebab(id)}`, name, titleOf(`companion:${kebab(id)}`)]),
      ...[...partOf('GUILD_SERVICES_DB').matchAll(/name: '([^(']+) \(([^)]+)\)'/g)].map(([, name, english]): [string, string, string | undefined] => {
        const there = titleOf(RULEBOOK_REFERENCE_ENTRIES.find(row => row.kind === 'service' && row.title.toLowerCase() === english.toLowerCase())?.id || '');
        // A small and a big fish are one Service at two prices.
        return [`service: ${english}`, english === 'Catch of the Day' ? name.replace(/작은 |큰 /, '') : name, there];
      }),
      ...[...partOf('CLINIC_SERVICE_LABELS').matchAll(/(\w+): '([^']+)'/g)].filter(([, id]) => id !== 'none').map(([, id, name]): [string, string, string | undefined] => [`clinic:${kebab(id)}`, name, titleOf(`clinic:${kebab(id)}`)])
    ];
    expect(shop.length).toBeGreaterThan(45);
    expect(apart(shop)).toEqual([]);
  });

  it('calls it the same in what the app tells', () => {
    const told = RULEBOOK_REFERENCE_ENTRIES.flatMap((row): Array<[string, string, string | undefined]> => {
      const title = titleOf(row.id);
      if (!title) return [];
      if (row.kind === 'wagon' && row.id !== 'wagon:base-unit') return [[row.id, localizeGameplayMessage(`Wagon expansion installed: ${row.title}`).replace(/^마차 확장 설치: /, ''), title]];
      if (row.kind === 'companion') return [[row.id, localizeCompanionName(row.title), title]];
      if (row.kind === 'tool') return [[row.id, localizeCanonicalToolName(row.title), title]];
      if (row.kind === 'barrow') return [[row.id, DELVE_TALES[row.ownerId as keyof typeof DELVE_TALES]?.name, title]];
      return [];
    });
    expect(told.length).toBeGreaterThan(20);
    expect(apart(told)).toEqual([]);
  });

  it('calls the challenge inside a Barrow the same in the reader and in play', () => {
    const challenges = Object.entries(DELVE_TALES).flatMap(([id, tale]): Array<[string, string, string]> => {
      const named = CATALOGUE_READING_KO[`barrow:${id}`].summary.match(/^([^:.]+): /)?.[1];
      return named ? [[id, tale.challenge, named]] : [];
    });
    expect(challenges.length).toBeGreaterThan(5);
    expect(apart(challenges)).toEqual([]);
  });
});
