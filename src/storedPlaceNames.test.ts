import { describe, expect, it } from 'vitest';
import { appFunction, partOf } from './appFunctionTestkit';
import { localizeLocationName } from './localization/gameplayKo';
import { isPlaceholderPlaceName } from './placeNames';

describe('opening a save', () => {
  const storedLocationName = appFunction<(name: string) => string>('storedLocationName', { isPlaceholderPlaceName, localizeLocationName });
  const entries = appFunction<(value: unknown) => string[]>('normalizeLocationEntries', { storedLocationName });

  it('keeps the names unnamed places are found by, so a Barrow there and the places visited are not lost', () => {
    expect(entries(['숲 위치 181', '숲 위치 206', 'loc_43', 'Odoak', 'Odoak'])).toEqual(['숲 위치 181', '숲 위치 206', 'loc_43', localizeLocationName('Odoak')]);
    expect(localizeLocationName('숲 위치 181')).toBe('이름 없는 숲');
    expect(partOf('migrateState')).toContain('storedLocationName(s.currentLocationName)');
  });
});
