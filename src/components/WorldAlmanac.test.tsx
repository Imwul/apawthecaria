import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { appFunction } from '../appFunctionTestkit';
import WorldAlmanac from './WorldAlmanac';

const row = (id: number, category: string, region = '') => ({ id: `${category}-${id}`, category, region, name: `곳 ${id}` });

describe('the world almanac', () => {
  it('opens as a short list of kinds instead of every entry at once', () => {
    const entries = [...Array.from({ length: 900 }, (_, i) => row(i, 'notable', i % 2 ? 'Bog' : 'Forest')), row(1, 'clinic'), row(2, 'odd')];
    const html = renderToStaticMarkup(<WorldAlmanac entries={entries} categories={{ clinic: '약제소', notable: '기억할 만한 장소' }}
      regionLabel={String} wordsOf={entry => entry.name} renderEntry={entry => <b key={entry.id}>{entry.name}</b>} />);
    expect(html).not.toContain('곳 1<');
    expect(html).toContain('기억할 만한 장소 <span>900가지</span>');
    expect(html).toContain('약제소 <span>1가지</span>');
    expect(html).toContain('그 밖의 기록 <span>1가지</span>'); // nothing falls out of the book
    expect(html).toContain('type="search"');
  });

  it('says where an entry came from in words, or says nothing', () => {
    const source = appFunction<(value: string) => string>('getLocalizedSource');
    expect(source('player-correction')).toBe('지도에 표시된 곳');
    expect(source('Visited location')).toBe('방문한 위치');
    expect(source('방문한 위치')).toBe('방문한 위치');
    expect(source('companion-wasp')).toBe('');
  });
});
