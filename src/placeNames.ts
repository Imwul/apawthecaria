/**
 * Places the player never named still carry a name the app needs to find them again: "숲 위치 157",
 * "초원 추가 표시 4518", "loc_104", "mark_1786…". Those stay in the save and on the map's records;
 * only what is shown changes. A name the player gave is always shown as it is.
 */
const UNNAMED: ReadonlyArray<[pattern: RegExp, word: string]> = [
  [/^(?:호수\/강|호수·강|호수|강|Loch)$/, '호수'], [/^(?:수렁|늪지|습지|Bog)$/, '늪지'], [/^(?:숲|Forest)$/, '숲'],
  [/^(?:초원|Meadow)$/, '초원'], [/^(?:산맥|산|Mountain)$/, '산'], [/^(?:티탄 유적|Titan)$/, '티탄 유적']
];
const KINDS: Record<string, string> = {
  settlement: '정착지', city: '도시', ruin: '티탄 유적', 'titan ruin': '티탄 유적', barrow: '큰짐승 고분', 'behemoth barrow': '큰짐승 고분'
};
const GENERATED = '(호수/강|호수·강|호수|강|수렁|늪지|습지|숲|초원|산맥|산|티탄 유적|야생) (?:위치|추가 표시) \\d+';
const INTERNAL = '(?:mark|loc)_\\d+';
const WHOLE = new RegExp(`^(?:${GENERATED}|${INTERNAL})$`, 'i');

export const isPlaceholderPlaceName = (name: string | undefined): boolean => WHOLE.test((name || '').trim());

const wordFor = (value: string | undefined): string => UNNAMED.find(([pattern]) => pattern.test((value || '').trim()))?.[1] || '';

/** The name to show. What kind of place it is comes first, then its region, then what the old name says. */
export const placeDisplayName = (name: string | undefined, about: { kind?: string; region?: string } = {}): string => {
  const clean = (name || '').trim();
  const match = clean.match(WHOLE);
  if (!match) return clean;
  return `이름 없는 ${KINDS[(about.kind || '').toLowerCase()] || wordFor(match[1]) || wordFor(about.region) || '곳'}`;
};

/** What the name box holds: only a name somebody typed. */
export const typedPlaceName = (name: string): string => isPlaceholderPlaceName(name) ? '' : name;
/** A mark changed in some other way keeps the name it is found by. */
export const renamedPlace = (typed: string | undefined, current: string): string => typed?.trim() || !isPlaceholderPlaceName(current) ? typed ?? current : current;

const PARTICLES: Record<string, [open: string, closed: string]> = {
  은: ['는', '은'], 는: ['는', '은'], 이: ['가', '이'], 가: ['가', '이'], 을: ['를', '을'], 를: ['를', '을'], 과: ['와', '과'], 와: ['와', '과'], 으로: ['로', '으로'], 로: ['로', '으로']
};
const IN_TEXT = new RegExp(`(?:${GENERATED}|${INTERNAL})(?![\\d_])(?:(으로|[은는이가을를과와로])(?![가-힣]))?`, 'gi');

/** The same inside a sentence the app wrote, with the particle after the name put right. */
export const placeWordsKo = (text: string, nameOf: (raw: string) => string = placeDisplayName): string => text.replace(IN_TEXT, (whole, _region: string | undefined, particle: string | undefined) => {
  const shown = nameOf(particle ? whole.slice(0, -particle.length) : whole);
  return shown + (particle ? PARTICLES[particle][(shown.charCodeAt(shown.length - 1) - 0xac00) % 28 > 0 ? 1 : 0] : '');
});

export interface PlacedName { id: string; name: string; x: number; y: number }
const DIRECTIONS = ['동쪽', '남동쪽', '남쪽', '남서쪽', '서쪽', '북서쪽', '북쪽', '북동쪽'];

/** In one list, places that would read the same say where they lie from here, nearest first. */
export const tellPlacesApart = (places: readonly PlacedName[], from: { x: number; y: number } | undefined): Map<string, string> => {
  const away = (place: PlacedName) => from ? Math.hypot(place.x - from.x, place.y - from.y) : 0;
  const towards = (place: PlacedName) => from ? `${DIRECTIONS[(Math.round(Math.atan2(place.y - from.y, place.x - from.x) / (Math.PI / 4)) + 8) % 8]}의 ` : '';
  const shared = (labels: ReadonlyMap<string, string>) => {
    const count = new Map<string, number>();
    labels.forEach(label => count.set(label, (count.get(label) || 0) + 1));
    return (id: string) => (count.get(labels.get(id)!) || 0) > 1;
  };
  const plain = new Map(places.map(place => [place.id, place.name]));
  const twice = shared(plain);
  const placed = new Map(places.map(place => [place.id, twice(place.id) ? `${towards(place)}${place.name}` : place.name]));
  const still = shared(placed);
  const seen = new Map<string, number>();
  const told = new Map(placed);
  [...places].sort((left, right) => away(left) - away(right)).forEach(place => {
    if (!still(place.id)) return;
    const label = placed.get(place.id)!;
    const turn = (seen.get(label) || 0) + 1;
    seen.set(label, turn);
    if (turn > 1) told.set(place.id, `${label} (${turn}번째로 가까운 곳)`);
  });
  return told;
};
