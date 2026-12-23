import { describe, expect, it } from 'vitest';
import { appFunction, appSource } from './appFunctionTestkit';
import { localizeLocationName } from './localization/gameplayKo';
import { isPlaceholderPlaceName, placeDisplayName, placeWordsKo, tellPlacesApart } from './placeNames';
import { appLineKo } from './shownNames';

describe('places nobody named', () => {
  it('are called by what they are, never by the number or id the app keeps', () => {
    expect(['호수/강 위치 188', '호수·강 추가 표시 4518', '숲 위치 157', '산맥 위치 3', '수렁 위치 9', '야생 위치 1', '티탄 유적 추가 표시 1'].map(name => placeDisplayName(name)))
      .toEqual(['이름 없는 호수', '이름 없는 호수', '이름 없는 숲', '이름 없는 산', '이름 없는 늪지', '이름 없는 곳', '이름 없는 티탄 유적']);
    expect(placeDisplayName('mark_1786000000000')).toBe('이름 없는 곳');
    expect(placeDisplayName('mark_1786000000000', { region: 'Loch' })).toBe('이름 없는 호수');
    expect(placeDisplayName('mark_1786000000000', { region: 'Loch', kind: 'settlement' })).toBe('이름 없는 정착지');
    expect(localizeLocationName('호수/강 위치 188')).toBe('이름 없는 호수');
  });

  it('keep the name the player gave', () => {
    for (const name of ['할머니의 숲', '두 번째 위치', '숲 위치', 'mark의 집', 'Noonhill']) {
      expect(placeDisplayName(name)).toBe(name);
      expect(isPlaceholderPlaceName(name)).toBe(false);
    }
  });

  it('read naturally inside sentences already written', () => {
    expect(placeWordsKo('숲 위치 90으로 가다 호수/강 위치 188을 지나 산맥 위치 12에 닿았어요.')).toBe('이름 없는 숲으로 가다 이름 없는 호수를 지나 이름 없는 산에 닿았어요.');
    expect(placeWordsKo('mark_1786000000000에서 할머니의 숲로')).toBe('이름 없는 곳에서 할머니의 숲로');
    expect(appLineKo('이동: 숲 위치 90')).toBe('이동: 이름 없는 숲');
  });

  it('can be told apart where several stand in one list', () => {
    const row = (id: string, x: number, y: number, name = '이름 없는 숲') => ({ id, name, x, y });
    const names = tellPlacesApart([row('n', 5, 1), row('e', 9, 5), row('ee', 12, 5), row('t', 6, 6, 'Noonhill')], { x: 5, y: 5 });
    expect(Object.fromEntries(names)).toEqual({ n: '북쪽의 이름 없는 숲', e: '동쪽의 이름 없는 숲', ee: '동쪽의 이름 없는 숲 (2번째로 가까운 곳)', t: 'Noonhill' });
    expect(tellPlacesApart([row('n', 5, 1)], { x: 5, y: 5 }).get('n')).toBe('이름 없는 숲');
  });

  it('reach no page as they are stored', () => {
    const raw = appSource.split('\n').filter(line => />\s*[^<]*\{(?:state|s)\.currentLocationName\}/.test(line) || /\{(?:cl|clinic|barrow|entry)\.locationName\}/.test(line))
      // Written into the almanac, where it is a key; the page itself shows `shownName`.
      .filter(line => !/^\s*name: `\$\{clinic\.locationName\} 약제소`,$/.test(line));
    expect(raw).toEqual([]);
  });

  it('are listed once in the almanac, under the name the player gave since', () => {
    const shown = appFunction<(rows: object[], placeOf: (raw: string) => string) => Array<Record<string, string>>>('almanacAsShown', {
      placeWordsKo, isPlaceholderPlaceName, getLocalizedLocationName: (name: string) => name
    });
    const entry = (name: string, more: object = {}) => ({ category: 'notable', name, locationName: name, region: 'Forest', notes: '', ...more });
    const placeOf = (raw: string) => raw === 'mark_1786' ? '안개 숲' : placeDisplayName(raw);
    const rows = shown([
      entry('mark_1786'), entry('안개 숲'), entry('숲 위치 12'),
      entry('숲 위치 12 ↔ mark_1786', { category: 'landmark', locationName: '숲 위치 12', notes: '숲 위치 12에서 mark_1786로 이어지는 저장된 지도 경로입니다.' }),
      entry('숲 위치 12 약제소', { category: 'clinic' })
    ], placeOf);
    expect(rows.map(row => row.shownName)).toEqual(['안개 숲', '이름 없는 숲', '이름 없는 숲 ↔ 안개 숲', '이름 없는 숲 약제소']);
    expect(rows[2].shownNotes).toBe('이름 없는 숲에서 안개 숲으로 이어지는 저장된 지도 경로입니다.');
    expect(rows[1].name).toBe('숲 위치 12');
  });
});
