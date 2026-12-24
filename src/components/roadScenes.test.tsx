import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { appFunction } from '../appFunctionTestkit';
import { isWholeRoadMap } from '../map/roadMap';
import { confirmedRouteSummariesFrom } from '../map/routeComposer';
import { distancesToGoal, roadEdges, type RoadGraph } from '../roadAhead';
import NewRoadScene from './NewRoadScene';
import RoadAhead, { type RoadAheadProps } from './RoadAhead';
import RoadScene, { type RoadSceneProps } from './RoadScene';

const status = { days: '남은 날 9일', road: '오늘 4경로까지 · 목적지까지 16경로', bag: { text: '가방 2/3', urgent: false } };
const html = (node: ReactElement) => renderToStaticMarkup(node);
const readsInOrder = (markup: string, parts: string[]) => {
  const page = markup.replace(/<link[^>]*>| aria-label="[^"]*"/g, '');
  const at = parts.map(part => page.indexOf(part));
  parts.forEach((part, index) => expect(at[index], part).toBeGreaterThan(-1));
  expect([...at].sort((a, b) => a - b)).toEqual(at);
};
const noPaperCards = (page: string) => expect(page).not.toMatch(/<select|type="number"|뽑은 카드 입력|랜덤 뽑기|실물/);

describe('before a Move', () => {
  const page = (more: Partial<RoadAheadProps> = {}) => html(createElement(RoadAhead, {
    status, title: 'Spoutneck', here: ['숲의 정착지예요.', '오늘은 4경로까지 갈 수 있어요.'], told: [], chores: [],
    question: '오늘 어디까지 갈까요?', note: '누르면 바로 떠나요.',
    groups: [{ title: '목적지에 가까워지는 곳', places: [{ id: 'odoak', label: 'Odoak · 숲의 도시, 4경로', lines: [{ when: '젖어요', then: '물에 약한 물건 5개를 잃어요' }] }] }, { title: '그 밖의 곳', places: [] }],
    onGo: vi.fn(), map: () => createElement('i', null, '지도'), ...more
  }));

  it('walks the two of them beside the place name as decoration, and gives a long name the whole line', () => {
    expect(page()).toMatch(/<h3>Spoutneck<\/h3><img class="mascot-art road__walkers" src="\/art\/mascots-walking\.webp" alt="" aria-hidden="true"/);
    expect(page({ title: 'Elderflower Flux' })).toContain('road__walkers--wide-only');
    expect(page({ title: '아주 길게 고쳐 적은 우리 마을 이름' })).not.toContain('road__walkers');
  });

  it('reads: what limits me, the map, then where to go and what it costs', () => {
    const markup = page();
    readsInOrder(markup, ['남은 날 9일', '오늘 4경로까지', 'Spoutneck', '오늘은 4경로까지', '지도', '오늘 어디까지 갈까요?', 'Odoak', '숲의 도시, 4경로', '물에 약한 물건 5개를 잃어요']);
    expect(markup).toMatch(/<button[^>]*data-choice="odoak"/);
    expect(markup).not.toContain('그 밖의 곳');
    noPaperCards(markup);
  });

  it('puts what can still be done, and what may be left behind, before the choice it changes', () => {
    readsInOrder(page({
      told: ['‘낡은 솥’이 가방에서 빠졌어요.'], onUndo: vi.fn(),
      chores: [{ title: '천막이 찢어졌어요', acts: [{ label: '장신구 2개로 고치기', blocked: '정착지나 도시에서 고칠 수 있어요.', onPress: vi.fn() }] }],
      drop: { title: '무엇을 두고 갈까요?', note: '이대로 1경로만 가도 괜찮아요.', items: [{ value: 'rock', label: '돌멩이 · 무게 2' }], onDrop: vi.fn() }
    }), ['가방에서 빠졌어요', '되돌리기', '천막이 찢어졌어요', '정착지나 도시에서 고칠 수 있어요.', '무엇을 두고 갈까요?', '돌멩이', '오늘 어디까지 갈까요?']);
  });

  it('opens a road picked place by place where it was left, and says why it cannot end there', () => {
    const walk = {
      begun: true, soFar: 'Spoutneck → 호수. 4경로 가운데 1경로를 썼어요.', next: [{ value: 'wood', label: '숲 · 육로, 모두 2경로' }], onStep: vi.fn(), onBack: vi.fn(),
      finish: { label: '호수로 떠나기', blocked: '물 위에서는 묵을 수 없어요.', onPress: vi.fn() }, unmapped: [], onUnmapped: vi.fn()
    };
    const markup = page({ walk });
    expect(markup).toMatch(/<details class="[^"]*road__walk" open=""/);
    readsInOrder(markup, ['지나갈 길을 한 곳씩 고르기', '1경로를 썼어요', '호수로 떠나기', '물 위에서는 묵을 수 없어요.', '한 곳 되돌리기', '더 갈까요?', '모두 2경로']);
    expect(page({ walk: { ...walk, begun: false } })).not.toContain('open=""');
  });
});

describe('on the way', () => {
  const scene = (more: Partial<RoadSceneProps> = {}) => html(createElement(RoadScene, {
    title: 'Obridge로 가는 길', page: 22, status, told: ['Spoutneck을 떠났어요.'], cards: [], cardImage: (suit: string, value: number) => `${suit}${value}.svg`,
    prompt: null, onPrompt: vi.fn(), ...more
  }));
  const cards = [{ suit: '♥', value: 7, about: { title: '오늘 잡은 물고기', text: '선착장을 지나요.' } }, { suit: '♦', value: 12, about: { title: '갈대 엮는 이들', text: '물가에 둘러앉았어요.' } }];

  it('shows two drawn cards as pictures with what each would bring, and picking one decides', () => {
    const markup = scene({ cards, onPickCard: vi.fn() });
    readsInOrder(markup, ['Spoutneck을 떠났어요.', '어느 카드의 일을 겪을까요?', '♥7.svg', '오늘 잡은 물고기', '♦12.svg', '갈대 엮는 이들']);
    // With cards on the table there is no turning back.
    expect(markup).not.toContain('아직 떠나지 않기');
    noPaperCards(markup);
  });

  it('ends a road without an Encounter with a memory nobody has to write', () => {
    readsInOrder(scene({ told: ['초원까지 왔어요.', '하루가 지나 여정 4일째예요.'], onDone: vi.fn() }), ['초원까지 왔어요.', '하루가 지나', '기억해 둘 이야기', '안 써도 괜찮아요', '다음']);
  });
});

it('asks for a new road one end at a time with the map beside it', () => {
  const markup = html(createElement(NewRoadScene, {
    status, near: 'Aspengrace', places: [{ value: 'a', label: 'Aspengrace · 초원' }], joinable: () => [], map: () => createElement('i', null, '지도'), onDraw: vi.fn(), onClose: vi.fn()
  }));
  readsInOrder(markup, ['새 길 찾기', 'Aspengrace 가까이에서', '지도', '어디에서 시작하나요?', '초원', '길이 시작되는 곳을 골라 주세요', '이 길 그리기']);
  expect(markup).not.toMatch(/어디로 이어지나요|어떤 길인가요|<select/);
});

describe('what a Move is worked out from', () => {
  /** A printed map of four places: here - near - far, and an island nobody drew a road to. */
  const place = (region = 'Forest') => ({ label: '', x: 0, y: 0, region, kind: 'wild', neighbors: [] as string[] });
  const printed = { here: { ...place(), neighbors: ['near'] }, near: { ...place(), neighbors: ['here', 'far'] }, far: { ...place(), neighbors: ['near'] }, island: place() };
  const mapEdgeKind = appFunction<(from: string, to: string, drawn: unknown[]) => string>('mapEdgeKind', { markerEdgeKind: () => 'path' });
  const buildMapGraphNodes = appFunction('buildMapGraphNodes', {
    MAP_GRAPH_NODES: printed, MARKER_BY_ID: new Map(), loadPlayerMarkers: () => [], REVIEWED_MAP_LOCATION_BY_ID: new Map(), mapLabelOrPlaceholder: (id: string) => id,
    isWholeRoadMap
  });
  const toTravelEngineGraph = appFunction('toTravelEngineGraph', { buildMapGraphNodes, mapEdgeKind, getBarterTypeForMapNode: () => '', playRegionOf: (region: string) => region });
  const graphOf = appFunction<(s: unknown, origin: string) => RoadGraph>('roadGraphOf', {
    toTravelEngineGraph, playRegionOf: () => 'Forest', canonicalLocationType: () => 'Wilds'
  });
  const drawnRoad = { customMapEdges: [{ id: 'x', from: 'here', to: 'island', kind: 'waterway' }] };

  it('keeps every printed road open when a new one is drawn', () => {
    expect(graphOf({}, 'here').here.edges).toEqual([{ to: 'near', kind: 'path' }]);
    const map = graphOf(drawnRoad, 'here');
    expect(map.here.edges).toEqual([{ to: 'near', kind: 'path' }, { to: 'island', kind: 'waterway' }]);
    expect(map.far.edges).toEqual([{ to: 'near', kind: 'path' }]);
    // A road drawn over a printed one says what it is made of.
    expect(graphOf({ customMapEdges: [{ id: 'y', from: 'near', to: 'here', kind: 'river' }] }, 'here').here.edges).toEqual([{ to: 'near', kind: 'river' }]);
    // Nobody is lost: a place the map does not know is still where the player stands.
    expect(graphOf({}, 'elsewhere').elsewhere.edges).toEqual([]);
  });

  it('counts a Journey on the same roads a Move is made on', () => {
    const routes = appFunction<(s: unknown, origin: string) => Map<string, { distance: number }>>('journeyRoutesFrom', { roadGraphOf: graphOf, roadEdges, confirmedRouteSummariesFrom })(drawnRoad, 'here');
    const walked = distancesToGoal(graphOf(drawnRoad, 'here'), 'here', 1);
    expect(['near', 'far', 'island'].map(id => routes.get(id)?.distance)).toEqual([1, 2, 1]);
    expect(['near', 'far', 'island'].map(id => walked.get(id))).toEqual([1, 2, 1]);
  });

  it('tells the Move again from the save, the walk first and only its own lines', () => {
    const lines = appFunction<(s: unknown, id: string) => string[]>('roadLeadLines', { presentJournalEntry: () => ({}), settleKoreanParticles: (text: string) => text });
    const journals = [
      { id: 'travel:1:soaked', text: '대황이 젖었어요.' }, { id: 'travel:1:journal', text: '길을 떠났어요.\n하루가 지났어요.' },
      { id: 'travel:1:encounter:resolved', text: '조우' }, { id: 'travel:0:journal', text: '어제' }
    ];
    expect(lines({ journals }, 'travel:1:encounter')).toEqual(['길을 떠났어요.', '하루가 지났어요.', '대황이 젖었어요.']);
    expect(lines({ journals }, 'forage:1:encounter')).toEqual([]);
  });

  it('says why wings are of no use today', () => {
    const reason = (state: Record<string, unknown>, more: Record<string, unknown> = {}) => appFunction<(s: unknown) => string | null>('cannotSoarReason', {
      pendingRideOf: () => state.ride || null, canonicalWagonFromState: () => ({ commissioned: Boolean(state.wagon) }), resolveWagonCapabilities: () => ({ canSoar: false }),
      isHouseRuleEnabled: () => false, getBagWeight: () => 1, getMaxCarry: () => 3, ...more
    })({ rulesetId: 'original-1e-3p', bio: { travelStyle: '' }, ...state });
    expect(reason({})).toBe('wingless');
    expect(reason({ bio: { travelStyle: '가볍고 신속하게' } })).toBeNull();
    expect(reason({ bio: { travelStyle: '가볍고 신속하게' }, wagon: true })).toContain('마차');
    // A taxi carries even those who normally cannot fly (p.60), but not an overfull Bag.
    expect(reason({ ride: { serviceId: 'taxi-service' }, wagon: true })).toBeNull();
    expect(reason({ ride: { serviceId: 'taxi-service' } }, { getBagWeight: () => 4 })).toContain('무거워서');
  });
});
