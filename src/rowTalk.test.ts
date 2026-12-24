import { describe, expect, it, vi } from 'vitest';
import { appFunction, partOf } from './appFunctionTestkit';
import { delvePartHelps, delveShortfall, delveStanding, type DelvePart } from './barrowParts';
import { barterPayments } from './barterPrice';
import { isRestEntry, itIs, numberIs, plainName, rememberInJournal, restMemoryQuestion, rumourWords, withAppSentence } from './restText';
import type { JournalSemanticData } from './journalSemantics';
import { RowTalk, type RowTalkView } from './rowTalk';

const question = (title: string, ...values: string[]) => ({ title, message: title, options: values.map(value => ({ value, label: `${value} · 설명` })) });

describe('a press and what follows from it', () => {
  const start = () => {
    const views: Array<RowTalkView | null> = [];
    return { views, talk: new RowTalk(view => { views.push(view); }) };
  };

  it('keeps each answer in sight while the next question is asked, all in the row that was pressed', async () => {
    const { talk } = start();
    const paid = vi.fn();
    talk.at('buy', async () => {
      const first = await talk.ask(question('무엇을', 'ㄱ', 'ㄴ'));
      const second = first && await talk.ask(question('어느 것을', 'ㄷ'));
      if (second) { paid(first, second); talk.tell(['샀어요.']); }
    });
    expect(talk.view).toMatchObject({ place: 'buy', trail: [], question: { title: '무엇을' } });
    talk.answer('ㄴ');
    await vi.waitFor(() => expect(talk.view?.question?.title).toBe('어느 것을'));
    expect(talk.view?.trail).toEqual(['ㄴ']);
    talk.answer('ㄷ');
    await vi.waitFor(() => expect(talk.view?.lines).toEqual(['샀어요.']));
    expect(talk.view?.place).toBe('buy');
    expect(paid).toHaveBeenCalledExactlyOnceWith('ㄴ', 'ㄷ');
  });

  it('pays for nothing when the player stops, or starts something else', async () => {
    const { talk } = start();
    const paid = vi.fn();
    const buy = async () => { if (await talk.ask(question('무엇을', 'ㄱ'))) paid(); };
    talk.at('buy', buy);
    talk.stop();
    expect(talk.view).toBeNull();
    talk.at('buy', buy);
    talk.at('other', () => talk.refuse('안 돼요'));
    await Promise.resolve();
    expect(talk.view).toMatchObject({ place: 'other', problem: '안 돼요' });
    // An answer that comes too late belongs to nothing.
    talk.answer('ㄱ');
    await Promise.resolve();
    expect(paid).not.toHaveBeenCalled();
  });

  it('counts what was picked more than once', async () => {
    const { talk } = start();
    talk.at('mix', async () => {
      await talk.askSeveral({ ...question('재료', 'ㄱ', 'ㄴ'), several: { tally: () => '', done: '정하기', repeat: true } });
      await talk.ask(question('다음', 'ㄷ'));
    });
    talk.answer(JSON.stringify(['ㄱ', 'ㄴ', 'ㄱ']));
    await vi.waitFor(() => expect(talk.view?.trail).toEqual(['ㄱ 2개, ㄴ']));
  });
});

describe('what the player writes and what the app writes', () => {
  const entry = { id: 'a', text: '앱이 적은 문장', title: 't' };

  it('keeps the player’s words exactly as written, beside what happened', () => {
    const kept = rememberInJournal<{ id: string; text: string; semantic?: JournalSemanticData }>([entry, { ...entry, id: 'b' }], 'a', '  두 칸 띄우고\n줄도 바꿨다  ');
    expect(kept[0]).toMatchObject({ text: '앱이 적은 문장', semantic: { origin: 'player', memory: '  두 칸 띄우고\n줄도 바꿨다  ' } });
    expect(kept[1]).toEqual({ ...entry, id: 'b' });
  });

  it('never claims an app sentence was the player’s, nor the other way round', () => {
    const own: { journals: Array<{ id: string; text: string; semantic?: JournalSemanticData }> } = { journals: [entry] };
    expect(withAppSentence(own, 'a').journals[0].semantic).toMatchObject({ origin: 'engine', outcome: '앱이 적은 문장' });
    const written = rememberInJournal([entry], 'a', '내 글');
    expect(withAppSentence({ journals: written }, 'a').journals[0]).toBe(written[0]);
  });
});

describe('words that fit what they stand beside', () => {
  it('ends a sentence the way it is read aloud', () => {
    expect([12, 13, 4, 21, 5].map(numberIs)).toEqual(['12예요', '13이에요', '4예요', '21이에요', '5예요']);
    expect([itIs('도시'), itIs('야생 구역')]).toEqual(['도시예요', '야생 구역이에요']);
    expect(plainName('캔버스 천막 (Canvas Tent)')).toBe('캔버스 천막');
  });

  it('knows the rest one looks back on, in a new save and in an old one', () => {
    for (const title of ['Downtime: lend-a-paw', '휴식기 활동: 도움의 손길']) {
      expect(isRestEntry(title)).toBe(true);
      expect(restMemoryQuestion(title)).toBe('누구와 어떤 일을 함께했나요?');
    }
    expect(['Wagon commissioned', '마차 제작', '마차 확장 설치: Clay Pots'].map(isRestEntry)).toEqual([true, true, true]);
    expect(isRestEntry('마을 일에 손 보태기')).toBe(false);
  });

  it('reads the four rumour cards of p.40 in order', () => {
    expect(rumourWords(['♦', '♥', '♣', '♠'])).toMatchObject({
      behemothClass: 'Many', sentence: '북쪽으로 15경로 넘게 떨어진 늪지에, 늑대나 사슴처럼 무리 지은 큰짐승의 고분이 있대요.'
    });
  });
});

describe('making up what a Barter card fell short of (p.35)', () => {
  it('offers every exact price the player can pay, and what is left after it', () => {
    const ways = barterPayments(3, [], 2, 5);
    expect(ways.map(row => row.payment)).toEqual([
      { trinkets: 2, reputation: 1, inventoryItemIds: [] }, { trinkets: 1, reputation: 2, inventoryItemIds: [] }, { trinkets: 0, reputation: 3, inventoryItemIds: [] }
    ]);
    expect(ways[0]).toMatchObject({ words: '장신구 2개, 길드 명성 1', left: '남는 장신구 0개, 길드 명성 4' });
  });

  it('counts goods that are worth something in a trade, and offers nothing that cannot be paid', () => {
    const ways = barterPayments(3, [{ id: 'clam', name: '신선한 조개', value: 2 }], 1, 0);
    expect(ways).toEqual([{ payment: { trinkets: 1, reputation: 0, inventoryItemIds: ['clam'] }, words: '신선한 조개, 장신구 1개', left: '남는 장신구 0개' }]);
    expect(barterPayments(3, [], 2, 0)).toEqual([]);
  });
});

describe('what the Bag is worth to a Barrow', () => {
  const part = (id: string, tag: 'SLEEP' | 'STOMACH' | 'FOUL', value: number, reagentId = id, printed = 'Leaves'): DelvePart => ({ id, itemId: id, reagentId, part: printed, name: id, rarity: 3, tags: [{ tag, value }] });

  it('adds up Potency where the Challenge does (p.118, p.121)', () => {
    const parts = [part('a', 'SLEEP', 2), part('b', 'SLEEP', 3)];
    expect(delveShortfall('uneasy-sleep', parts)).toEqual(['[SLEEP 1]']);
    expect(delveShortfall('uneasy-sleep', [...parts, part('c', 'SLEEP', 1)])).toEqual([]);
    expect(delveStanding('uneasy-sleep', parts)).toBe('지금 가진 것: [SLEEP 5]/[SLEEP 6]');
    expect(delvePartHelps('uneasy-sleep', part('d', 'STOMACH', 3))).toBe(false);
  });

  it('names the seven poisons and nothing else (p.122)', () => {
    expect(delvePartHelps('potent-poison', part('x', 'FOUL', 3, 'reagent-nettles'))).toBe(true);
    expect(delvePartHelps('potent-poison', part('x', 'FOUL', 3, 'no-such-plant'))).toBe(false);
    expect(delvePartHelps('potent-poison', part('x', 'FOUL', 3, 'reagent-nettles', 'Stems'))).toBe(false);
  });
});

describe('the app around the rest, the market and the Barrow', () => {
  it('answers every press where it was made, not in a window of its own', () => {
    for (const name of [
      'handleBuyTool', 'hireGuildService', 'handleBuyWagonUpgrade', 'handleAdoptCompanion', 'handleTurnSeason', 'handleKeepSeason',
      'handleSoddenLogHarvest', 'handleGoodwillDonate', 'pilferMore', 'pilferNoMore', 'startBarter', 'drawBarterCard', 'settleBarterPrice',
      'restSeasonPage', 'marketPage', 'barrowPage', 'handleSetMappedCurrentLocation'
    ]) expect(partOf(name), name).not.toMatch(/showAlert\(|requestControlledPrompt\(|window\.(alert|confirm|prompt)/);
  });

  it('sells what belongs to New Dam in New Dam, however the map spells it (p.60, p.68)', () => {
    const printedPlaceName = appFunction<(name: string) => string>('printedPlaceName', { normalizeMapLocationName: appFunction('normalizeMapLocationName') });
    expect(['New Dam', 'Newdam', 'Odoak'].map(printedPlaceName)).toEqual(['Newdam', 'Newdam', 'Odoak']);
    const here = (currentLocationName: string) => ({ currentLocationName, currentLocationType: 'City', currentRegion: 'Loch' });
    const tool = appFunction<(tool: object, state: object) => boolean>('isToolAvailableAtLocation', { printedPlaceName });
    const service = appFunction<(service: object, state: object) => boolean>('isGuildServiceAvailableAtLocation', { printedPlaceName, isRegionalServiceLost: () => false });
    for (const offered of [tool, service]) expect(['New Dam', 'Odoak'].map(name => offered({ id: 'x', places: 'Newdam City' }, here(name)))).toEqual([true, false]);
  });

  it('leaves the place alone when the map is touched during a Journey', () => {
    const [updateState, persistRouteStop] = [vi.fn(), vi.fn()];
    appFunction<(place: object) => void>('handleSetMappedCurrentLocation', {
      useCallback: (act: unknown) => act, journeyUiContext: { active: true }, routeGraphNodes: {}, updateState, persistRouteStop
    })({ id: 'x', name: 'x' });
    expect(updateState).not.toHaveBeenCalled();
    expect(persistRouteStop).not.toHaveBeenCalled();
  });

  it('writes down what the player says about a trade untouched, and only when something is said', () => {
    const updateState = vi.fn();
    const setBarterTale = vi.fn();
    const close = appFunction<(note: string) => void>('closeBarter', { barterTale: { over: 'b:offer:journal' }, updateState, setBarterTale, rememberInJournal });
    close('   ');
    expect(updateState).not.toHaveBeenCalled();
    close(' 도토리 셋 ');
    const next = updateState.mock.calls[0][0]({ journals: [{ id: 'b:offer:journal', text: '물건을 바꿨어요.' }] });
    expect(next.journals[0]).toMatchObject({ text: '물건을 바꿨어요.', semantic: { origin: 'player', memory: ' 도토리 셋 ' } });
    expect(setBarterTale).toHaveBeenCalledTimes(2);
  });
});
