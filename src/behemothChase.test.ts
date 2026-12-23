import { describe, expect, it } from 'vitest';
import { appFunction, appSource } from './appFunctionTestkit';
import { resolveCrossbowProtection } from './rules';
import { applyForcedJourneyAbandonment } from './rules/journeyEngine';
import { chaseAfterMove, chaseCaughtStory, chaseLines, chaseMoveStory, chaseNote, escapeFromChase, type ChaseEscape } from './behemothChase';

const chase = { headStart: 2 };
const walk = (paths: number, city = false) => ({ mode: 'move' as const, paths, city });

describe('a Behemoth on the trail (p.118)', () => {
  it('counts every Path beyond the third as head start', () => {
    expect(chaseAfterMove(chase, walk(5))).toEqual({ headStart: 4 });
    expect(chaseAfterMove(chase, walk(3))).toEqual(chase);
  });

  it('takes what a short Move lacks off the head start', () => {
    expect(chaseAfterMove(chase, walk(2))).toEqual({ headStart: 1 });
    expect(chaseAfterMove(chase, walk(1))).toEqual({ headStart: 0 });
  });

  it('catches whoever has no head start left to lose', () => {
    expect(chaseAfterMove({ headStart: 0 }, walk(2))).toBe('caught');
    expect(chaseAfterMove({ headStart: 1 }, walk(1))).toBe('caught');
    expect(chaseAfterMove({ headStart: 0 }, walk(3))).toEqual({ headStart: 0 });
  });

  it('is over in a City, however short the way there', () => {
    expect(chaseAfterMove(chase, walk(3, true))).toBeNull();
    expect(chaseAfterMove({ headStart: 0 }, walk(1, true))).toBeNull();
    expect(chaseAfterMove(null, walk(5))).toBeNull();
  });

  it('neither gains nor loses ground in the air, where no Paths are walked', () => {
    expect(chaseAfterMove({ headStart: 0 }, { mode: 'soar', paths: 0, city: false })).toEqual({ headStart: 0 });
  });
});

describe('what gets the player away once caught (p.118: “Tools like the Crossbow or other benefits”)', () => {
  const have = { crossbow: true, bolts: true, contraption: true, blanket: true };
  it('spends the least first, and a Crossbow is no use without Bolts', () => {
    expect(escapeFromChase(have)).toBe('crossbow');
    expect(escapeFromChase({ ...have, bolts: false })).toBe('contraption');
    expect(escapeFromChase({ ...have, bolts: false, contraption: false })).toBe('blanket');
    expect(escapeFromChase({ crossbow: true, bolts: false, contraption: false, blanket: false })).toBeNull();
  });
});

describe('what the road page says before a place is chosen', () => {
  it('says what each place does to the head start', () => {
    expect(chaseNote(chase, walk(1), null)).toBe('1경로만 가서 앞선 거리가 2에서 0으로 줄어요');
    expect(chaseNote(chase, walk(5), null)).toBe('앞선 거리가 2에서 4로 늘어요');
    expect(chaseNote(chase, walk(3), null)).toBe('앞선 거리는 2경로 그대로예요');
    expect(chaseNote(chase, walk(1, true), null)).toContain('더는 쫓기지 않아요');
  });

  it('says that the Journey ends there, or what will be spent instead', () => {
    const last = (way: ChaseEscape | null) => chaseNote({ headStart: 0 }, walk(2), way);
    expect(last(null)).toBe('붙잡혀 잡아먹혀요. 여정이 여기서 끝나요');
    expect(last('crossbow')).toContain('볼트 하나');
    expect(last('contraption')).toContain('기계장치');
    expect(last('blanket')).toContain('담요');
  });

  it('explains what moving short costs with the numbers of right now', () => {
    const lines = chaseLines(chase, null).join(' ');
    expect(lines).toContain('2경로 앞서');
    expect(lines).toContain('2경로만 가면 1, 1경로만 가면 0');
    expect(lines).not.toContain('앱이 대신 정하지 않아요');
    expect(chaseLines({ headStart: 1 }, null).join(' ')).toContain('2경로만 가면 0, 1경로만 가면 붙잡혀요');
    expect(chaseLines({ headStart: 0 }, null).join(' ')).toContain('3경로보다 덜 가면 바로 붙잡혀요');
  });
});

describe('p.118: what the page does with it', () => {
  it('tells the Move afterwards, whichever way the head start went', () => {
    expect(chaseMoveStory(2, { headStart: 4 })).toEqual(['멀리 달아나 큰짐승보다 4경로 앞서게 됐어요.']);
    expect(chaseMoveStory(2, { headStart: 2 })).toEqual([]);
    expect(chaseMoveStory(2, { headStart: 1 })[0]).toContain('이제 1경로 앞서 있어요');
    expect(chaseMoveStory(2, { headStart: 0 })[0]).toContain('바로 뒤까지 따라왔어요');
    expect(chaseMoveStory(2, null)[0]).toContain('도시로 들어서자');
    expect(chaseCaughtStory('Noonhill', '이름 없는 숲')[0]).toBe('Noonhill을(를) 떠나 이름 없는 숲으로 가던 길에 큰짐승에게 따라잡혔어요.'.replace('을(를)', '을'));
  });

  it('leaves being caught to the rule, not to the player', () => {
    expect(appSource).not.toContain('붙잡혔는지는 앱이 대신 정하지 않아요');
  });

  it('spends one bolt to get away, and only then forgets the chase', () => {
    const tools = [{ instanceId: 'c', toolId: 'crossbow' }, { instanceId: 'b', toolId: 'bolts' }].map(tool => ({ ...tool, broken: false, consumed: false }));
    const state = { pursuedByBehemoth: { headStart: 0 }, trinkets: [], bag: [{ id: 'c' }, { id: 'b' }], appliedTransactionIds: [], journals: [], journeyActive: true, companionStates: [] };
    const canonicalToolsFromState = () => tools;
    const spend = appFunction<(s: object, way: string, id: string) => Record<string, unknown>>('spendChaseEscape', {
      resolveCrossbowProtection, canonicalToolsFromState, toEngineInventory: (bag: object[]) => bag, fromEngineInventory: (bag: object[]) => bag,
      appendEngineJournals: (rows: unknown[], added: unknown[]) => [...added, ...rows]
    });
    expect(spend(state, 'crossbow', 't')).toMatchObject({ pursuedByBehemoth: null, bag: [{ id: 'c' }], toolStates: [{ consumed: false }, { consumed: true }] });
    const way = appFunction<(s: object) => string | null>('chaseEscapeOf', { canonicalToolsFromState, escapeFromChase, blanketOf: () => undefined });
    expect(way(state)).toBe('crossbow');
    expect(way({ ...state, bag: [{ id: 'c' }] })).toBeNull();
  });

  it('is over with the Journey, however the Journey ends', () => {
    const ended = applyForcedJourneyAbandonment({ journeyActive: true, journey: null, pendingEnding: null, downtimeRequired: false, pursuedByBehemoth: { headStart: 1 } });
    expect(ended).toMatchObject({ journeyActive: false, downtimeRequired: true, pursuedByBehemoth: null });
  });
});
