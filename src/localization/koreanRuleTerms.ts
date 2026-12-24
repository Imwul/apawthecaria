import { formatReagentName } from '../foragingInventoryPresentation';
import { AILMENTS } from '../rules/data/ailments';
import { REAGENTS } from '../rules/data/reagents';
import { formatPreparationName, localizeCanonicalToolName, localizePreparationMethod } from './gameplayKo';

/**
 * Last pass over a line that is already Korean: rule words and item names that a
 * hand-written instruction left in English get their usual Korean name, and the
 * particle after them is corrected to match.
 *
 * Kept as printed on purpose: [TAG] words, Guild Reputation and its ranks, place
 * names, and any English name that already carries its Korean reading in brackets.
 */
const RULE_TERMS: Record<string, string> = {
  // Things that go in a bag
  'Handmade Pot': '수제 항아리',
  'Juicy Gossip': '흥미로운 소문',
  'Guild Note': '길드 기록',
  'Guild Rumour': '길드 소문',
  'Titan Tale': '티탄 이야기',
  Parcel: '소포',
  'Fresh Clams': '싱싱한 조개',
  Pearl: '진주',
  Sketch: '소묘',
  Cocoon: '고치',
  'Lumpy Blanket': '울퉁불퉁한 담요',
  'Knitted Blanket': '뜨개 담요',
  'Rock Salt': '암염',
  'Iris Oil': '붓꽃 기름',
  'Delicious Food': '맛있는 음식',
  'Steel Axe': '강철 도끼',
  'Hot Toddy': '따뜻한 토디차',
  'Silver Shards': '은 조각',
  'Iron Pebbles': '쇠 알갱이',
  'Titan Musk Scrapings': '긁어모은 티탄 사향',
  'All Parts of a Small Fish': '작은 물고기의 모든 부위',
  'All Parts of a Big Fish': '큰 물고기의 모든 부위',
  'piece of Dense Charcoal and Animal Sheddings': '단단한 숯과 털갈이 뭉치',
  'adapted Wagon': '개조한 마차',
  Coracle: '나무껍질 배',
  Bolt: '석궁 볼트',
  Weapon: '무기',
  Tent: '천막',
  Honey: '꿀',
  Wax: '밀랍',
  // Printed sentences that sit inside an otherwise Korean line
  'Add "All Parts of a Small Fish" to your Bags': '작은 물고기의 모든 부위를 얻습니다',
  'Add "All Parts of a Big Fish" to your Bags': '큰 물고기의 모든 부위를 얻습니다',
  'Treat as four ailments with four separate Timers': '타이머 넷을 따로 세며 네 환자를 치료합니다',
  'Treat as two ailments with separate Timers': '타이머 둘을 따로 세며 두 환자를 치료합니다',
  'Two remedy doses grant the Emergency Averted outcome': '치료제를 두 회분 만들면 이 결과를 얻습니다',
  'This food remains fresh until 3 Days have passed; 조우 즉시에 날짜를 늘리지 말고 3 Days 뒤 상하는 지속 조건을 기록합니다': '달력에 3일을 더 표시하면 상합니다',
  // Companions
  'Queen Bee Companion': '여왕벌 동행',
  'Honeybee Companion': '꿀벌 동행',
  'Honey Bee Companion': '꿀벌 동행',
  'Butterfly Companion': '나비 동행',
  'Wasp Companion': '말벌 동행',
  'Pond Skimmer': '소금쟁이',
  Caterpillar: '애벌레',
  Honeybee: '꿀벌',
  Cricket: '귀뚜라미',
  Damselfly: '실잠자리',
  Companion: '동행',
  // Rule words
  'Move/Forage': '이동·채집',
  'Patient / Treatment': '환자 치료',
  'Helping a Local Beast': '현지 동물 돕기',
  'Overstay Your Welcome': '머무는 시간이 초과',
  'Overstay your Welcome': '머무는 시간이 초과',
  'Taken Prisoner': '포로가 되다',
  'Meadow Social Encounter': '초원 사교 조우',
  'Lesser Ailment': '가벼운 질환',
  'Mushroom Reagent': '버섯 영약재',
  'Plant Reagent Part': '식물 영약재 부위',
  'FAIR Reagent': 'FAIR 영약재',
  'Rare Bog Reagent': '희귀한 늪지 영약재',
  'Titan Location': '티탄 위치',
  'COOKED Preparation': '요리 조제법',
  'ELSEWHERE Potency': 'ELSEWHERE 약효',
  'ELSEWHERE Tag': 'ELSEWHERE 태그',
  'Winter Journey': '겨울 여정',
  'all canonical Parts': '모든 부위',
  'Base Rarity': '기본 희귀도',
  'Move Speed': '이동 속도',
  'Move On': '이동',
  'No Weight': '무게 없음',
  'Mark Day': '하루 표시',
  Bartering: '물물교환',
  Barter: '물물교환',
  Common: '흔한',
  Carry: '소지 한도',
  Speed: '속도',
  Weight: '무게',
  Rarity: '희귀도',
  Reagent: '영약재',
  Remedy: '치료제',
  Trinkets: '장신구',
  Trinket: '장신구',
  Ailment: '질환',
  Settlement: '정착지',
  Season: '계절',
  Service: '서비스',
  Clinic: '진료소',
  Agenda: '수첩',
  Downtime: '휴식기',
  Stitcher: '바느질꾼',
  Craftspaws: '공예가 길드',
  Craftpaws: '공예가 길드',
  Knowers: '지식 길드',
  Hivewarden: '벌집지기',
  Unavailable: '구할 수 없음',
  Outcome: '결과',
  Consequence: '대가',
  Monarch: '군주 카드',
  Elsewhere: '저편',
  Tool: '도구',
  Move: '이동',
  Forage: '채집',
  Fruit: '과일',
  Iron: '철',
  PLANT: '식물',
  INSECT: '곤충',
  EARTH: '흙과 광물',
  BEAST: '동물',
  TITAN: '티탄',
  Mushroom: '버섯',
  Plant: '식물',
  Earth: '흙과 광물',
  Titan: '티탄',
  Bog: '늪지',
  Forest: '숲',
  Loch: '호수',
  Meadow: '초원',
  Mountain: '산맥',
  Spring: '봄',
  Summer: '여름',
  Autumn: '가을',
  Winter: '겨울'
};

const TOOL_NAMES = [
  'Canvas Tent', 'Copper Frying Pan', 'Big Iron Cauldron', 'Bark Coracle', 'Basic Tools', 'Crossbow', 'Bolts',
  'Greenpaw Bandolier', 'Glass Alembic', 'Fine Spidersilk Net', 'Fairwind Spices', 'Fine-toothed Comb',
  'Knitting Needles', 'Instruments', 'Titan Thingamabob', 'Saddlebags', 'Waxed Satchel', 'Stilts'
];

/** Companions that share a name with an ingredient; a bare name on a sheet is the companion. */
const COMPANION_NAMES: Record<string, string> = {
  Butterfly: '나비', Beetle: '딱정벌레', Spider: '거미', Wasp: '말벌'
};

/** "Big Fish (큰 물고기)" in a list, "Big Fish(큰 물고기)" inside a sentence. */
const REAGENT_TERMS = Object.fromEntries(REAGENTS
  .map(reagent => [reagent.canonicalName, formatReagentName(reagent).replace(/ \(([^)]*[가-힣][^)]*)\)$/, '($1)')] as const)
  .filter(([name, shown]) => name !== shown));

const AILMENT_TERMS = Object.fromEntries(AILMENTS.map(ailment => [ailment.canonicalName, ailment.displayName] as const));

const TERMS: Record<string, string> = {
  ...REAGENT_TERMS,
  ...RULE_TERMS,
  ...COMPANION_NAMES,
  ...Object.fromEntries(TOOL_NAMES.map(name => [name, localizeCanonicalToolName(name)]))
};

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const byLength = (left: string, right: string): number => right.length - left.length;

const PART_LINE = new RegExp(
  `(${REAGENTS.map(row => row.canonicalName).sort(byLength).map(escapeRegExp).join('|')}) · ([A-Za-z][^·/\\n]*?) · ([A-Z][A-Z ]+)(?![A-Za-z])`,
  'g'
);
// A name followed by its Korean reading in brackets is already finished.
const TERM = new RegExp(
  `(?<![A-Za-z\\[(]|[A-Za-z'’] )(${Object.keys(TERMS).sort(byLength).map(escapeRegExp).join('|')})(?![A-Za-z]|['’][a-z]| [A-Z][a-z]|\\s?\\([^)]*[가-힣])(?:(을\\(를\\)|이\\(가\\)|을|를|이|가|은|는|과|와|으로|로)(?![가-힣]))?`,
  'g'
);
const PRINTED_DAY_ASIDE = /\(Mark \d+ Days?\)/g;
const BRACKETED_WEIGHT = /\((?:Weight (\d+(?:\/\d+)?)|No Weight)\)/g;

const hasFinalConsonant = (word: string): { final: boolean; rieul: boolean } => {
  const digit = word.match(/(\d)[^가-힣A-Za-z0-9]*$/u);
  const last = digit ? '영일이삼사오육칠팔구'[Number(digit[1])] : [...word.replace(/[^가-힣]+$/u, '')].pop();
  if (!last) return { final: false, rieul: false };
  const jong = (last.charCodeAt(0) - 0xac00) % 28;
  return { final: jong !== 0, rieul: jong === 8 };
};

/** The particle that fits the word it follows: 사과를 / 감을, 물로 / 숲으로. */
export const koreanParticle = (word: string, particle: string): string => {
  // “New Dam” has no Korean syllable to look at, so it goes by how the name is read aloud.
  const { final, rieul } = hasFinalConsonant(/[A-Za-z][’']?$/.test(word) ? latinNameEnding(word) || '' : word);
  if (/^(?:을|를|을\(를\))$/.test(particle)) return final ? '을' : '를';
  if (/^(?:이|가|이\(가\))$/.test(particle)) return final ? '이' : '가';
  if (/^(?:은|는)$/.test(particle)) return final ? '은' : '는';
  if (/^(?:과|와)$/.test(particle)) return final ? '과' : '와';
  if (/^(?:으로|로)$/.test(particle)) return final && !rieul ? '으로' : '로';
  return particle;
};

export const withKoreanParticle = (word: string, particle: string): string => `${word}${koreanParticle(word, particle)}`;

/** ‘21이에요’, but ‘12예요’. */
export const numberIs = (value: number): string => `${value}${/[2459]$/.test(String(value)) ? '예요' : '이에요'}`;

const DIGIT_READING = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const OPEN_PARTICLE = /([가-힣0-9]|[A-Za-z][A-Za-z'’]*)([)\]」』”’'"]*)(을\(를\)|은\(는\)|이\(가\)|과\(와\)|와\(과\)|\(으\)로)/gu;
/** “발썩음 병 (Paw Rot)이”: an English name in brackets is skipped, the Korean word before it decides. */
const GLOSSED_PARTICLE = /([가-힣])(\s?\([A-Za-z][^()가-힣]*\))(을\(를\)|은\(는\)|이\(가\)|과\(와\)|와\(과\)|\(으\)로)/gu;
const PLAIN_PARTICLE: Record<string, string> = {
  '을(를)': '을', '은(는)': '은', '이(가)': '이', '과(와)': '과', '와(과)': '과', '(으)로': '로'
};

/** A syllable that ends the way a Latin name is read aloud (Odoak → 악, Obridge → 지), or null when unsure. */
const latinNameEnding = (name: string): string | null => {
  const word = name.toLowerCase().replace(/[^a-z]/g, '');
  if (/^[ajqk]$/.test(word)) return '이'; // playing cards: 에이, 제이, 큐, 케이
  if (word.length < 3) return null;
  if (/(?:l|le)$/.test(word)) return '일';
  if (/(?:[mn]|ng|[mn]e|[aeiou][kp]|ck)$/.test(word)) return '안';
  if (/[aeiou]t$/.test(word)) return null;
  return '아';
};

/**
 * Messages are assembled around names, so they carry both forms: "숲(으)로", "꿀을(를)".
 * Close them once the name is in place. Both forms stay when the reading of a Latin name is unsure.
 */
export const settleKoreanParticles = (text: string): string => text.replace(
  GLOSSED_PARTICLE,
  (_whole, last: string, gloss: string, particle: string) => `${last}${gloss}${koreanParticle(last, PLAIN_PARTICLE[particle])}`
).replace(
  OPEN_PARTICLE,
  (whole, last: string, closing: string, particle: string) => {
    const ending = /\d/.test(last) ? DIGIT_READING[Number(last)] : /[A-Za-z]/.test(last) ? latinNameEnding(last) : last;
    return ending ? `${last}${closing}${koreanParticle(ending, PLAIN_PARTICLE[particle])}` : whole;
  }
);

const readPartLines = (text: string): string => text.replace(PART_LINE, (whole, name: string, part: string, method: string) => {
  const reagent = REAGENTS.find(row => row.canonicalName === name);
  const known = reagent?.preparations.some(row => row.name === part && row.method === method);
  return reagent && known
    ? `${formatReagentName(reagent)} · ${formatPreparationName(part)} · ${localizePreparationMethod(method)}`
    : whole;
});

export const finishKoreanRuleTerms = (text: string): string => {
  const compact = text.trim();
  if (AILMENT_TERMS[compact]) return AILMENT_TERMS[compact];
  const weighted = readPartLines(text).replace(PRINTED_DAY_ASIDE, '').replace(BRACKETED_WEIGHT, (_, weight?: string) => weight ? `(무게 ${weight})` : '(무게 없음)');
  // Whole English sentences need a real translation, not a patchwork of terms.
  if (!/[가-힣]/u.test(weighted) && !TERMS[compact] && !/^\d+(?:st|nd|rd|th)\b/.test(compact)) return weighted;
  // “Need For Speed” is a title, not a sentence about speed.
  return settleKoreanParticles(weighted.split(/(“[^”가-힣]*”)/u).map((piece, index) => index % 2 ? piece : piece.replace(TERM, (_, term: string, particle?: string) => (
    `${TERMS[term]}${particle ? koreanParticle(TERMS[term], particle) : ''}`
  ))).join(''));
};
