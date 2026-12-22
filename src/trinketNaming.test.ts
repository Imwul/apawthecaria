import { describe, expect, it } from 'vitest';
import source from './App.tsx?raw';
import { STARTING_MEMENTO, isUnnamedTrinket, mementoTrinketName, nameStartingMemento, renameTrinket } from './trinketNaming';

const record = (name: string, count = 1) => ({ id: `id:${name}`, sourceId: `source:${name}`, name, count, story: '이야기', spent: false });

describe('which trinkets still need a name', () => {
  it('recognises every label the app fills in when a trinket is received', () => {
    const labels = [
      ...[...source.matchAll(/resizeTrinkets\([^\n]*?, '([^']+)'\)/g)].map(match => match[1]),
      ...[...source.matchAll(/s\.trinkets\[index\] \|\| '([^']+)'/g)].map(match => match[1]),
      ...[...source.matchAll(/\? '([^']+ 장신구)' : '([^']+ 장신구)'\)\)/g)].flatMap(match => [match[1], match[2]]),
      ...[...source.matchAll(/Array\(amount\)\.fill\('([^']+)'\)/g)].map(match => match[1])
    ];
    expect(labels.length).toBeGreaterThan(20);
    expect(labels.filter(label => !isUnnamedTrinket(label))).toEqual([]);
    expect(isUnnamedTrinket('편지 배달 정산 장신구')).toBe(true);
  });

  it('leaves the player’s own names alone', () => {
    expect(['유리로 만든 순례 기념품', '할머니의 장신구', '은으로 만든 몸에 다는 장신구', '어미가 준 단추', undefined].filter(isUnnamedTrinket)).toEqual([]);
  });
});

describe('the keepsake written during character creation', () => {
  it('takes the first sentence as the name', () => {
    expect(mementoTrinketName('어미가 준 단추. 길을 잃을 때마다 만져 본다.')).toBe('어미가 준 단추');
    expect(mementoTrinketName('\n  녹슨 열쇠  \n어디에 쓰는지 모른다')).toBe('녹슨 열쇠');
    expect(mementoTrinketName('v1.5 나침반')).toBe('v1.5 나침반');
    expect(mementoTrinketName('가'.repeat(60))).toBe(`${'가'.repeat(40)}…`);
    expect(mementoTrinketName(' \n ')).toBe('');
  });

  it('becomes the trinket in the bag and its record, without a second entry', () => {
    const named = nameStartingMemento({ trinkets: [STARTING_MEMENTO], trinketArchive: [record('기념품')] }, '어미가 준 단추. 늘 주머니에 있다.');
    expect(named.trinkets).toEqual(['어미가 준 단추']);
    expect(named.trinketArchive).toEqual([{ ...record('기념품'), name: '어미가 준 단추', story: '어미가 준 단추. 늘 주머니에 있다.' }]);
    expect(isUnnamedTrinket(named.trinkets.at(-1))).toBe(false);
  });

  it('changes nothing when no note was written or the keepsake already has a name', () => {
    const blank = { trinkets: [STARTING_MEMENTO] };
    expect(nameStartingMemento(blank, '  ')).toBe(blank);
    const named = { trinkets: ['유리로 만든 순례 기념품'] };
    expect(nameStartingMemento(named, '어미가 준 단추')).toBe(named);
  });
});

describe('naming one of several trinkets received together', () => {
  it('splits its record from the rest', () => {
    const state = renameTrinket({ trinkets: ['치료 보상 장신구', '치료 보상 장신구', '치료 보상 장신구'], trinketArchive: [record('치료 보상 장신구', 3)] }, 2, '구리로 만든 악기');
    expect(state.trinkets).toEqual(['치료 보상 장신구', '치료 보상 장신구', '구리로 만든 악기']);
    expect(state.trinketArchive!.map(row => [row.name, row.count])).toEqual([['구리로 만든 악기', 1], ['치료 보상 장신구', 2]]);
    expect(new Set(state.trinketArchive!.map(row => row.id)).size).toBe(2);
  });
});
