import { describe, expect, it } from 'vitest';
import { appFunction, appSource } from './appFunctionTestkit';
import { isPlaceholderPlaceName, placeWordsKo } from './placeNames';

describe('the world almanac', () => {
  const upsert = appFunction<(rows: object[], entry: object) => Array<Record<string, unknown>>>('upsertAlmanac', {
    cleanMemoryName: (name: string) => name, memoryKey: (...parts: string[]) => parts.join(':'), findReagentMemoryDefinition: () => null, parsedPrepsList: {}
  });
  const met = { category: 'notable', name: 'Noonhill', locationName: 'Noonhill', region: 'Meadow', source: '방문한 위치', notes: '', timestamp: 1 };

  it('does not count a save as another find', () => {
    const first = upsert([], met);
    expect(upsert(upsert(first, { ...met, timestamp: 2 }), { ...met, timestamp: 3 })).toEqual([{ ...first[0], lastSeen: 3 }]);
    expect(upsert([{ ...first[0], sightings: 812 }], met)[0].sightings).toBe(812);
  });

  it('never shows the number older saves ran up', () => {
    expect(appSource).not.toContain('발견 횟수');
    expect(appSource).not.toMatch(/\{entry\.sightings\}/);
  });

  it('lists map marks and roads only where the player has been', () => {
    const shown = appFunction<(rows: object[], placeOf: (raw: string) => string, visited: (raw: string) => boolean) => Array<Record<string, string>>>('almanacAsShown', {
      placeWordsKo, isPlaceholderPlaceName, getLocalizedLocationName: (name: string) => name
    });
    const mark = (name: string) => ({ category: 'notable', name, locationName: name, region: 'Forest', source: 'player-correction', notes: '지도 좌표 1.0, 2.0 · 연결: 0개' });
    const road = (from: string, to: string) => ({ category: 'landmark', name: `${from} ↔ ${to}`, locationName: from, region: '', source: '개척한 경로', notes: `${from}에서 ${to}로 이어지는 저장된 지도 경로입니다.` });
    const been = new Set(['Noonhill', 'Odoak']);
    const rows = shown([
      mark('Noonhill'), mark('Farfield'), road('Noonhill', 'Odoak'), road('Noonhill', 'Farfield'),
      { category: 'reagent', name: 'Beech', locationName: 'Farfield', region: 'Forest', source: '가방', notes: '' },
      { category: 'landmark', name: 'Farfield', locationName: 'Farfield', region: 'Forest', source: '고분 소문', notes: '' }
    ], raw => raw, raw => been.has(raw));
    expect(rows.map(row => row.name)).toEqual(['Noonhill', 'Noonhill ↔ Odoak', 'Beech', 'Farfield']);
  });
});
