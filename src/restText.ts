import { createPlayerMemorySemantic, type JournalSemanticData } from './journalSemantics';
import { localizeGameplayMessage } from './localization/engineMessagesKo';
import { numberIs, settleKoreanParticles, withKoreanParticle } from './localization/koreanRuleTerms';
import type { BarrowDelveId, BehemothClass } from './rules/data/barrows';
import type { CardSuit } from './rules/types';

/** Shop lists keep the printed name in brackets; the player reads the Korean one. */
export const plainName = (name: string): string => name.replace(/\s*\([^()]*\)\s*$/u, '');

export { numberIs };

/** ‘도시예요’, but ‘야생 구역이에요’. */
export const itIs = (word: string): string => {
  const last = word.charCodeAt(word.length - 1);
  return `${word}${last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 > 0 ? '이에요' : '예요'}`;
};

/** The player's words join the entry the app wrote, which keeps what happened. */
export const rememberInJournal = <T extends { id: string; semantic?: JournalSemanticData }>(journals: readonly T[], id: string, text: string): T[] =>
  journals.map(entry => entry.id === id ? { ...entry, semantic: { ...entry.semantic, ...createPlayerMemorySemantic(text) } } : entry);

/** A sentence the app had to hand the engine as a note is the app's, not the player's. */
export const withAppSentence = <S extends { journals: Array<{ id: string; text: string; semantic?: JournalSemanticData }> }>(state: S, journalId: string): S => ({
  ...state,
  journals: state.journals.map(entry => {
    if (entry.id !== journalId || entry.semantic?.origin === 'player') return entry;
    const row = { ...entry, semantic: { version: 1, category: 'gameplay-event', origin: 'engine', outcome: entry.text } as JournalSemanticData };
    delete (row as { authorship?: string }).authorship;
    delete (row as { playerMemory?: string }).playerMemory;
    return row;
  })
});

// ------------------------------------------------------------- p.40 rumours

const BEHEMOTHS: Record<CardSuit, { word: string; who: string; behemothClass: BehemothClass }> = {
  '♥': { word: '거대한', who: '곰이나 멧돼지처럼', behemothClass: 'Towering' },
  '♦': { word: '무리 지은', who: '늑대나 사슴처럼', behemothClass: 'Many' },
  '♣': { word: '난폭한', who: '독수리나 스라소니처럼', behemothClass: 'Violent' },
  '♠': { word: '까다로운', who: '고니나 염소처럼', behemothClass: 'Demanding' }
};
const DIRECTIONS: Record<CardSuit, string> = { '♥': '북쪽', '♦': '남쪽', '♣': '동쪽', '♠': '서쪽' };
const REGIONS: Record<CardSuit, string> = { '♥': '숲', '♦': '산맥', '♣': '늪지', '♠': '초원' };
const DISTANCES: Record<CardSuit, string> = { '♥': '1~2경로', '♦': '4~5경로', '♣': '7~10경로', '♠': '15경로 넘게' };

const NOTE_DIRECTIONS: Readonly<Record<string, string>> = { North: '북쪽', South: '남쪽', East: '동쪽', West: '서쪽' };
const NOTE_DISTANCES: Readonly<Record<string, string>> = { '1-2': '1~2경로', '4-5': '4~5경로', '7-10': '7~10경로', '15+': '15경로 넘게' };
/** The almanac keeps a Barrow as the cards named it; `null` when the note is something else. */
export const barrowNoteKo = (note: string): string | null => {
  const [, kind, barrow, direction, distance] = note.trim()
    .match(/^(Towering|Many|Violent|Demanding) (?:큰짐승|Behemoth)( 고분| Barrow)?(?:, ([^,]+), ([^,]+))?$/iu) || [];
  const row = Object.values(BEHEMOTHS).find(entry => entry.behemothClass.toLowerCase() === kind?.toLowerCase());
  if (!row) return null;
  return [
    `${row.word} 큰짐승${barrow ? '의 고분' : ''}`,
    ...(direction ? [NOTE_DIRECTIONS[direction] || direction, NOTE_DISTANCES[distance] || distance] : [])
  ].join(' · ');
};

/** What the four cards say, in the order they were drawn. */
export const rumourWords = (suits: readonly CardSuit[]) => {
  const [who, direction, region, distance] = suits;
  const kind = BEHEMOTHS[who];
  return {
    sentence: `${DIRECTIONS[direction]}으로 ${DISTANCES[distance]} 떨어진 ${REGIONS[region]}에, ${kind.who} ${kind.word} 큰짐승의 고분이 있대요.`,
    labels: [`${kind.word} 큰짐승`, DIRECTIONS[direction], REGIONS[region], DISTANCES[distance]],
    kind: kind.word,
    behemothClass: kind.behemothClass
  };
};

// ------------------------------------------------------------- p.58–61 guild services

export const SERVICE_MEMORIES: Record<string, string> = {
  'send-package': '누구에게, 어떤 마음으로 보냈나요?',
  'rug-of-wonders': '그리프가 들려준 재료의 내력은 어땠나요?',
  forecast: '두꺼비들은 구름에서 무엇을 읽었나요?',
  shortcut: '숨은 길은 어떻게 감춰져 있었나요?',
  'hitch-a-ride': '농부의 마차에는 무엇이 실려 있었나요?',
  'catch-of-the-day': '어떤 물고기였나요?',
  smithing: '대장장이의 솜씨는 어땠나요?',
  'take-clippings': '온실에서 무엇이 눈에 들어왔나요?',
  'taxi-service': '하늘을 나를 이는 누구인가요?',
  'build-a-bridge': '다리는 어떤 모습인가요?',
  floodplain: '물이 차오른 자리는 어떻게 달라졌나요?',
  'survey-paths': '새 길에는 어떤 이름이 어울리나요?',
  'pick-of-the-deep': '깊은 물속에서 무엇을 건져 올렸나요?',
  'scare-tactics': '무엇으로 겁을 주어 쫓아냈나요?',
  'send-a-missive': '편지에 뭐라고 적었나요?'
};

/** What a service leaves waiting, for whoever has just paid. */
export const serviceAftermath = (serviceId: string, places: readonly string[]): string[] => {
  const [first, ...others] = places;
  const line = {
    'send-package': '소포는 오래 남을 변화에 적어 두었어요. 받은 이의 답장이 오면 거기서 마쳐 주세요.',
    'news-from-the-trail': '이번 여정에서 한 번, 이동 조우 카드를 두 장 뽑아 하나를 고를 수 있어요.',
    forecast: '앞으로 세 번 움직이는 동안 날씨 조우의 나쁜 일은 겪지 않아요.',
    shortcut: '나뭇잎에 덮인 숨은 길을 지나왔어요.',
    'hitch-a-ride': `다음에 길을 나서면 농부의 마차를 타고 ${withKoreanParticle(first || '초원', '으로')} 가요. 이동 조우는 뽑지 않아요.`,
    'taxi-service': '다음번에는 하늘을 날아서 갈 수 있어요.',
    'build-a-bridge': `이제 ${others.join('와 ')} 사이를 물에 젖지 않고 건너요.`,
    floodplain: `${first}은(는) 다음 봄까지 호수예요.`,
    'scare-tactics': '이제 지도에서 사라졌어요.',
    retrieval: `${first}에 가면 받을 수 있어요.`,
    'send-a-missive': `${places.join(', ')}에 닿으면 돌볼 질환을 직접 고를 수 있어요.`
  }[serviceId];
  return line ? [settleKoreanParticles(line)] : [];
};

/** Rows of the Wagon list and what the rules call them (p.68). */
export const WAGON_EXPANSION_IDS: Record<string, string> = {
  sealedCarriage: 'sealed-carriage', pedalMotor: 'pedal-motor', axelSprings: 'axel-springs', sideBrackets: 'side-brackets',
  hiveBrackets: 'hive-brackets', passengerBooth: 'passenger-booth', shadowCanvas: 'shadow-canvas',
  experimentalContraption: 'experimental-contraption', clayPots: 'clay-pots'
};

// ------------------------------------------------------------- p.41–43 looking back on the activity

/** The engine's titles are kept in Korean, but older saves still hold them as printed. */
export const isRestEntry = (title: string): boolean =>
  /^(?:Downtime:|휴식기 활동:|Wagon (?:commissioned|expansion)|마차 (?:제작|확장 설치))/i.test(title);

/** Read from the Journal title the engine writes, so it is there after a reload as well. */
export const restMemoryQuestion = (title: string): string => {
  if (/^(?:Wagon|마차)/.test(title)) return '마차는 어떤 모습인가요? 무엇으로 짓고, 어떻게 움직이나요?';
  const questions: Record<string, string> = {
    'general-practice': '누구를 돌보았고, 무엇을 새로 알게 되었나요?',
    replenish: '재료를 모으며 거닌 곳은 어땠나요?',
    'self-improvement': '무엇이 달라졌고, 왜 그러고 싶었나요?',
    explore: '새 길은 어떻게 찾았나요?',
    reconnect: '동료와 무슨 이야기를 나누었나요?',
    'relax-tool': '친구들과 무엇을 하며 쉬었나요?',
    'relax-familiar': '새 길동무는 어떻게 만났나요?',
    'lend-a-paw': '누구와 어떤 일을 함께했나요?'
  };
  const activity = Object.keys(questions).find(id => title === `Downtime: ${id}` || title === localizeGameplayMessage(`Downtime: ${id}`));
  return activity ? questions[activity] : '이번 휴식기는 어땠나요?';
};

// ------------------------------------------------------------- p.116–125 Barrows

export interface DelveTale {
  name: string;
  challenge: string;
  story: string;
  memory: string;
  /** What the Challenge asks. */
  task: string[];
  won?: string;
  lost?: string;
}

export const DELVE_TALES: Record<BarrowDelveId, DelveTale> = {
  'uneasy-sleep': {
    name: '불안한 잠', challenge: '수면 향',
    story: '어둑한 입구로 조심조심 들어서자 털이 곤두서요. 곳곳에 큰짐승 냄새가 짙게 배어 있어요. 안쪽 방에서 큰짐승이 자고 있지만, 내 냄새를 맡으면 곧 깰 거예요.',
    memory: '고분 안은 어떻게 꾸며져 있나요? 어떤 큰짐승이기에 지키는 이도 없이 잠들어 있을까요?',
    task: ['4시간 안에 [SLEEP]을 모두 합쳐 6이 되게 모아, 큰짐승이 더 깊이 잠들게 해요. 재료를 한 번 찾을 때마다 1시간이 지나고, 하나 더 담을 때마다 1시간이 더 지나요.', '해내면 소지 한도의 세 배만큼 장신구를 얻고 1경로 떨어진 곳으로 빠져나와요. 시간이 다 되면 큰짐승이 깨어나 뒤쫓아 와요.'],
    won: '향이 퍼지자 큰짐승이 더 깊이 잠들었어요. 보물을 한 아름 안고 고분을 빠져나왔어요. 깨어날 즈음이면 내 냄새는 바람에 흩어졌을 거예요.',
    lost: '큰짐승이 깨어났어요! 고분에서 도망쳐 나왔지만 뒤를 쫓아와요.'
  },
  'collapsed-entrance': {
    name: '무너진 입구', challenge: '활력 차',
    story: '고분 입구에서 노랫소리가 들려요. 동물 한 무리가 돌무더기에 막힌 고분을 파내는 중이에요. 안에 보물이 숨어 있을 거라고 믿고 있어요.',
    memory: '이 동물들은 어디에서 왔고, 서로 어떻게 아는 사이인가요?',
    task: ['차를 끓여 줄수록 땅을 더 빨리 파요. 카드를 한 장 뽑을 때마다 그 값만큼 파 들어가요.', '15에 닿으면 장신구 1개, 30에 닿으면 길드 명성 5, 50에 닿으면 장신구 10개를 받아요. 언제든 작별할 수 있고, 카드 네 장마다 하루가 지나요.'],
    won: '모두가 애쓴 끝에 가장 안쪽 침실이 드러났어요. 큰짐승의 뼈 아래 보물이 쌓여 있었고, 제 몫을 나눠 받았어요.',
    lost: '땅 파는 동물들과 작별하고 다시 길에 올랐어요.'
  },
  'bellies-of-many': {
    name: '수많은 허기', challenge: '조용한 시중',
    story: '비밀 길과 어두운 아치를 지나니 말끔히 치운 방이 나와요. 가구도 장식도 없고, 그늘 속에서 눈들만 빛나요. “초대한 적 없는데.” 큰짐승 하나가 으르렁거려요. “그래도 쓸모는 있겠군.”',
    memory: '큰짐승들은 왜 모였고, 무엇을 이루려고 하나요?',
    task: ['12시간 안에 오늘 밤 잔치에 올릴 재료를 모아요. 재료를 한 번 찾을 때마다 1시간이 지나고, 하나 더 담을 때마다 1시간이 더 지나요.', '해내면 티탄 유적을 찾아 주는 이상한 유물을 받고 하루가 지나요. 못 하면 쫓겨나 길을 잃고 이틀이 지나요.'],
    won: '큰짐승 하나가 이끼 덮인 구석을 턱으로 가리켰어요. “그 안에 가지고 놀 게 있을 거다. 이제 가라, 작은 것아.” 티탄 유적이 가까우면 삑삑대는 이상한 유물을 찾았어요.',
    lost: '재료가 모자라 볼품없는 상을 차렸어요. “썩 꺼져라, 성가신 것!” 정신없이 쫓기다 길을 잃었어요.'
  },
  'inside-job': {
    name: '내부 소행', challenge: '사악한 조제물',
    story: '“이리 와 봐, 작은 것아. 시킬 일이 있다.” 우거진 덩굴 뒤에서 커다란 큰짐승이 속삭여요. “저들의 모임이 잘되어선 안 돼. 분위기를 망칠 지독한 것을 가져와.”',
    memory: '이 큰짐승은 누구인가요? 왜 다른 큰짐승들을 미워하나요?',
    task: ['[SLEEP]을 합쳐 4, [FOUL]을 합쳐 8이 되게 모아요. 재료를 한 번 찾을 때마다 몇 개를 담든 1시간이 쌓이고, 10시간이 되면 기회를 놓쳐요. 조우가 타이머를 바꾸더라도 이 시간은 그대로예요.', '해내면 장신구 20개에서 걸린 시간만큼 뺀 수를 받아요.'],
    won: '“더럽게 오래 걸렸군.” 큰짐승은 만든 것을 단숨에 삼키고 반짝이는 보석 한 무더기를 남긴 채 떠났어요. 멀리서 독이라고, 배신이라고 외치는 소리가 들려요.',
    lost: '약속한 자리로 돌아갔지만 큰짐승은 없었어요. 무슨 꿍꿍이였든 나 없이 끝나 버렸어요. 모은 재료는 그대로 있어요.'
  },
  'potent-poison': {
    name: '맹독', challenge: '맹독',
    story: '고분이 보일 즈음, 누가 입을 막고 수풀로 끌어당겨요. “엎드려, 계획을 망칠 셈이야?” 고분에 사는 난폭한 큰짐승을 노리는 용병 무리예요.',
    memory: '용병들은 어떤 동물이고, 무엇을 들고 있나요? 누가 보냈나요?',
    task: ['4시간 안에 아래 일곱 가지를 하나씩 모아 줘요. 재료를 한 번 찾을 때마다 1시간이 지나고, 하나 더 담을 때마다 1시간이 더 지나요. 시간이 다 되면 용병들이 움직여요.', '그때 카드를 한 장 뽑아, 모아 온 재료 하나마다 2씩 더해요. 9 이상이면 이겨서 장신구 5개를 받고 소지 한도가 1 늘어요.'],
    won: '용병들이 큰짐승을 몰아냈어요! 보물을 나눠 받고 함께 잔치를 벌이다가 짐을 잘 꾸리는 법도 배웠어요.',
    lost: '용병들은 크게 다치고 물러났어요. 큰짐승을 다른 데로 이끌 테니 숨어 있으라고 손짓했어요.'
  },
  'pilfer-unnoticed': {
    name: '들키지 않고 훔치기', challenge: '모조리 훔치기',
    story: '큰짐승이 고분을 빠져나가요. 사냥을 하러 갔는지, 더 나쁜 일을 하러 갔는지는 몰라요. 지금 고분은 비어 있어요.',
    memory: '이 큰짐승은 얼마나 못됐나요? 보물을 훔치면서도 왜 조금도 미안하지 않은가요?',
    task: ['카드를 뽑을 때마다 값이 쌓여요. 언제든 멈추고 달아날 수 있어요.', '멈추면 쌓인 값의 절반만큼 장신구를 얻어요. 꼭 21이면 장신구 15개와 도구 하나를 얻어요. 21을 넘으면 붙잡혀요. 벗어날 도구나 동행이 없으면 여정이 여기서 끝나요.'],
    won: '큰짐승이 돌아오기 전에 보물을 챙겨 달아났어요.',
    lost: '입구에서 검은 그림자가 드리웠어요. 욕심이 지나쳤던 거예요.'
  },
  'building-trust': {
    name: '신뢰 쌓기', challenge: '연대의 힘',
    story: '소문만큼 무서운 곳이 아니에요. 꽃장식에 흙길, 입구 양옆에는 나무 마차까지 있어요. 이곳에 사는 동물들과 큰짐승은 길드와 큰 도시를 믿지 않아요.',
    memory: '이곳의 동물들은 큰짐승과 어떤 사이인가요? 서로 어떻게 돕고 사나요?',
    task: ['이곳에 사는 동물의 중간 질환 하나를 고쳐서 믿음을 얻어요.', '고치면 치료제 값으로 장신구 대신 같은 수의 길드 명성을 받고, 이 고분은 정착지가 돼요. 못 고쳐도 나쁜 일은 없지만 이들은 떠나고 하루가 지나요.'],
    won: '한참 입씨름을 하던 동물들이 그 길드라는 것을 한번 믿어 보기로 했어요. 고분은 이제 정착지가 되었어요.',
    lost: '애쓴 마음은 고맙지만 믿음이 가지는 않는대요. 이들은 짐을 꾸려 새 보금자리를 찾아 떠날 거예요.'
  },
  'suitable-furnishings': {
    name: '알맞은 가구', challenge: '집을 보금자리로',
    story: '깔끔하지만 휑한 고분이에요. 이제 막 이사를 온 걸까요? 집주인이 거들먹거리며 안으로 들여요. 빨리 자리를 잡으려면 일손이 필요하대요.',
    memory: '이 큰짐승은 어디에서 왔고, 왜 여기에 자리를 잡았나요?',
    task: ['카드 다섯 장을 뽑고, 기본 희귀도가 그 값과 같은 재료를 뽑은 순서대로 가져다줘요. 재료를 한 번 찾거나 물물교환할 때마다 1시간이 쌓여요. 빈손으로 돌아와도 똑같아요.', '10시간이 되기 전이면 장신구 10개와 길드 명성 5, 20시간이 되기 전이면 장신구 7개, 그 뒤로는 장신구 1개를 받고 이틀이 지나요.'],
    won: '큰짐승은 목록을 하나하나 지우고 나서 짤랑거리는 자루를 내주었어요.',
    lost: '더는 구할 길이 없어 그만두겠다고 했어요. 집주인은 콧방귀를 뀌며 문을 닫았어요. 빈손으로 고분을 나서 이틀을 흘려보낸 뒤 다시 길에 올랐어요.'
  }
};
