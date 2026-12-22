/**
 * Korean scene openings for Foraging encounters whose source-table title cell
 * contains both the encounter title and its opening narration.
 *
 * Source of truth: Apawthecaria v1.3, pp.154–187. Keys are canonical
 * `FORAGING_ENCOUNTERS` ids; encounters whose title cell contains only the
 * short title intentionally have no entry here.
 */
export const ENCOUNTER_OPENING_FORAGING_KO: Record<string, string> = {
  // Bog · pp.154–159
  'foraging-bog-2': '조금 앞, 이탄 사이에서 금속 조각 하나가 반짝입니다.',
  'foraging-bog-3': '누군가 커다랗고 끈적이는 늪을 건널 수 있도록 다리를 놓아두었습니다.',
  'foraging-bog-5': '다른 약제사와 마주칩니다. 그 약제사는 등에를 쫓는 비법 연고를 조금 나눠 줍니다.',
  'foraging-bog-6': '큰짐승의 뼈가 놓여 있습니다. 아무리 큰 존재도 이 위험한 땅에서는 안전하지 않다는 흔적입니다.',
  'foraging-bog-7': '깊은 이탄 웅덩이를 땅으로 착각해 허리까지 빠졌습니다.',
  'foraging-bog-8': '빽빽한 수풀 너머에서 누군가의 신음과 고함이 들립니다.',
  'foraging-bog-9-spring': '기묘한 동물이 풀무와 속 빈 관, 유리창 달린 커다란 구리 투구로 만든 장치를 들고 있습니다.',
  'foraging-bog-9-summer': '피를 노리는 등에 떼가 윙윙거리며 머리 위에서 쏟아집니다.',
  'foraging-bog-9-autumn': '낯익지만 뜻밖인 곡괭이 소리가 습지 너머로 메아리칩니다.',
  'foraging-bog-9-winter': '모닥불 연기와 짙고 구수한 냄새를 따라가니 개구리와 무족도마뱀이 불가에 앉아 있습니다.',
  'foraging-bog-10-spring': '머리 위로 구름이 모이고 굵은 빗줄기가 쏟아지기 시작합니다.',
  'foraging-bog-10-summer': '속 빈 통나무를 기어가던 중, 거미줄 한가운데 앉은 아름다운 거미를 발견합니다.',
  'foraging-bog-10-autumn': '마지막까지 살아남은 등에들이 주위를 맴돕니다. 겨울이 와 죽기 전에 피 한 모금이라도 더 얻으려는 것입니다.',
  'foraging-bog-10-winter': '반쯤 언 늪이 발밑에서 깨지며 차디찬 물속으로 빠집니다.',
  'foraging-bog-j-spring': '낯선 나비 한 마리가 날아갑니다. 빛을 받은 화려한 날개가 거의 반짝이는 듯합니다.',
  'foraging-bog-j-summer': '전령새 무리가 촘촘한 브이자 대형으로 머리 위를 지나갑니다.',
  'foraging-bog-j-autumn': '먹구름이 머리 위로 모여들며 불길하게 웅웅거립니다.',
  'foraging-bog-j-winter': '낙인이 찍힌 동물과 마주칩니다.',
  'foraging-bog-m-spring': '습지에 반쯤 잠긴 높은 탑을 발견합니다.',
  'foraging-bog-m-summer': '피에 굶주린 등에 떼가 악의를 품은 듯 달려듭니다.',
  'foraging-bog-m-autumn': '유난히 위엄 있는 사슴이 조금 떨어진 곳에 멈춰 서서 거만한 눈길을 보냅니다.',

  // Forest · pp.160–165
  'foraging-forest-2': '무례한 새가 머리 위 가지에 내려앉아 다짜고짜 놀려 댑니다.',
  'foraging-forest-3': '자신의 수집품을 보여 주고 싶어 안달 난 열성 채집가와 마주칩니다.',
  'foraging-forest-4': '버섯 하나를 두고 먹어도 되는지 다투는 채집꾼 둘과 마주칩니다.',
  'foraging-forest-5': '비버들이 댐을 지으려고 이곳의 나무를 베어 놓았습니다.',
  'foraging-forest-6': '지나가던 수사슴이 썩은 통나무를 쓰러뜨리고, 그 아래 가득 숨은 벌레들이 드러납니다.',
  'foraging-forest-7': '나무를 돌아서자 덩치 큰 동물 둘이 싸우고 있습니다.',
  'foraging-forest-8': '버섯 주변을 킁킁거리며 살피다가 다른 약제사와 마주칩니다.',
  'foraging-forest-9-spring': '겨울을 가까스로 견딘 듯한 추방자와 마주칩니다.',
  'foraging-forest-9-summer': '나무뿌리 주변을 살피다가 열성 채집가가 교묘히 숨겨 둔 저장고를 발견합니다.',
  'foraging-forest-9-winter': '칼처럼 날카로운 고드름이 가지마다 떨어질 듯 매달려 있습니다.',
  'foraging-forest-10-spring': '달콤한 향과 맛이 공기 중에 감돕니다.',
  'foraging-forest-10-summer': '따뜻하고 포근한 햇살이 온몸을 감쌉니다.',
  'foraging-forest-10-autumn': '낙엽 더미를 뒤지다가, 보자마자 정이 든 듯한 벌레 한 마리를 만납니다.',
  'foraging-forest-10-winter': '눈이 반짝이는 굵은 송이로 쏟아집니다.',
  'foraging-forest-j-spring': '다른 세상으로 떠난 이를 기리는 추모지를 지납니다.',
  'foraging-forest-j-summer': '햇빛을 피해 눈을 가늘게 뜨고 안전한 길을 찾던 중, 가방 안에서 무언가 움직이는 느낌이 듭니다.',
  'foraging-forest-j-autumn': '다람쥐 한 마리가 숲의 동물들을 모아 막바지 견과 찾기 대회를 부산하게 준비합니다.',
  'foraging-forest-j-winter': '화려하게 장식된 집이 앞에 보입니다.',
  'foraging-forest-m-spring': '겨울잠에서 깨어난 곰이 몹시 굶주려 있습니다.',
  'foraging-forest-m-summer': '어린 동물 한 마리가 무성한 쐐기풀밭 한가운데 갇혀 도움을 부릅니다.',
  'foraging-forest-m-autumn': '분명한 버섯 냄새가 숲 사이로 흘러옵니다.',
  'foraging-forest-m-winter': '굶주린 낙인 추방자와 코앞에서 마주칩니다.',

  // Loch · pp.166–171
  'foraging-loch-2': '작은 배를 온갖 자투리로 가득 채운 물고기잡이가 곁을 지나갑니다.',
  'foraging-loch-3': '동물이 만든 것이 분명한 반짝이는 물건 하나가 물 위로 떠내려옵니다.',
  'foraging-loch-4': '근처 바위에서 몸을 풀고 있는 동물을 발견합니다.',
  'foraging-loch-5': '이곳의 물은 유난히 맑아, 물속을 훤히 들여다볼 수 있습니다.',
  'foraging-loch-6': '안개가 호수 위로 밀려와 앞을 거의 볼 수 없습니다.',
  'foraging-loch-7': '아주 오래 산 거대한 연어가 물속 깊은 곳에서 솟구쳐 공중으로 몸을 뒤집습니다.',
  'foraging-loch-8': '두꺼비 기사단이 세상을 떠난 벗이나 가족을 물 위로 떠나보내며 ‘검은 물로 보내기’라는 의식을 치르고 있습니다.',
  'foraging-loch-9-spring': '물에는 개구리알이 가득하고, 돌보미 개구리들은 곧 태어날 올챙이 이야기를 들려주고 싶어 합니다.',
  'foraging-loch-9-summer': '불안한 부모가 올챙이들의 상태를 살펴봐 달라고 부탁합니다.',
  'foraging-loch-9-autumn': '산에서 내려온 안개가 두꺼운 담요처럼 물 위를 덮습니다. 소리가 잦아들고 방향 감각마저 흐려집니다.',
  'foraging-loch-9-winter': '기적처럼 찾던 영약재가 바로 앞에 있습니다. 하지만 얇은 얼음이 그 사이를 가로막습니다.',
  'foraging-loch-10-spring': '식어 가는 얕은 물을 뒤지던 중, 무언가 가방을 스치더니 빠르게 물살을 가릅니다. 도둑입니다!\n\n되찾기 — 카드 한 장을 뽑습니다.',
  'foraging-loch-10-autumn': '거대한 배 한 척이 물 위를 미끄러지듯 지나갑니다.',
  'foraging-loch-10-winter': '얼음 위에서 씩씩하게 낚시 중인 물고기잡이를 발견합니다.',
  'foraging-loch-j-spring': '녹은 눈과 얼음이 물을 불려, 길과 굴이 물에 잠겼습니다.',
  'foraging-loch-j-autumn': '올해 마지막일지도 모를 따뜻한 날을 누리려 동물들이 물가로 몰려듭니다.',
  'foraging-loch-m-spring': '앞쪽 물속에서 커다란 강꼬치고기의 흔적을 알아봅니다.',
  'foraging-loch-m-summer': '까치들이 진흙투성이 물가를 뒤져 잡동사니를 더러운 수레에 쌓고 있습니다.',
  'foraging-loch-m-autumn': '무언가 거대한 것이 발밑을 지나갑니다.',
  'foraging-loch-m-winter': '얼어붙은 물 한가운데 웅장한 비버 집을 발견합니다.',

  // Meadow · pp.172–177
  'foraging-meadow-2': '풀숲에 버려진 부서진 농기구에 발이 걸립니다.',
  'foraging-meadow-3': '덤불 사이를 걷다가 풀잎에 붙어 있던 진드기 한 마리를 건드립니다.',
  'foraging-meadow-4': '독수리가 머리 위를 지나며 초원 위로 짙은 그림자를 드리웁니다.',
  'foraging-meadow-5': '벌레와 아이들, 심지어 큰짐승까지 농작물을 훔쳐 가지 못하게 하려고 농부가 마련한 별난 방법을 발견합니다.',
  'foraging-meadow-6': '주변을 살피다가 수천 마리 일개미가 영약재를 나르는 개미 군락을 발견합니다.',
  'foraging-meadow-7': '가늘게 피어오르는 연기, 군침 도는 냄새, 멀리서 들리는 신나게 먹는 소리. 가까이에서 누군가 굉장한 것을 굽고 있다는 신호입니다.',
  'foraging-meadow-8': '다정한 새가 앞에 내려앉아 말을 겁니다.',
  'foraging-meadow-9-spring': '사방에서 모여든 동물들이 이곳 장인발 길드원의 새 발명품이 공개되기를 기다립니다.',
  'foraging-meadow-9-summer': '고지대 소 떼가 이 초원에서 뛰놀고 발을 굴렀습니다.',
  'foraging-meadow-9-autumn': '짐을 가득 실은 수레바퀴 자국과 수확물 흔적이 비에 젖은 길을 끈적한 진창으로 만들어 놓았습니다.',
  'foraging-meadow-9-winter': '축 늘어진 초록 모자를 쓴 뇌조가 선물 더미와 터진 자루를 정리하려 애쓰고 있습니다.',
  'foraging-meadow-10-summer': '바람 한 점 불지 않는 가운데, 태양이 높고 무겁게 떠 있습니다.',
  'foraging-meadow-10-autumn': '이른 아침 안개가 가까운 산비탈을 타고 내려와, 앞뒤를 분간하기 어려울 만큼 시야와 후각을 흐립니다.',
  'foraging-meadow-10-winter': '소리 없이 쌓인 눈이 초원을 뒤덮어, 간신히 살아남은 식물마저 감춥니다.',
  'foraging-meadow-j-spring': '이맘때의 초원은 모두가 바삐 오가며 분주합니다.',
  'foraging-meadow-j-summer': '알록달록한 들꽃 사이를 지나던 중, 땅에 쓰러져 어리둥절해하는 벌 한 마리를 발견합니다.',
  'foraging-meadow-j-autumn': '불안한 울림이 발밑의 부드러운 흙을 타고 전해지더니, 무언가 땅을 뚫고 솟아오릅니다!',
  'foraging-meadow-j-winter': '짧은 겨울날의 좋은 날씨를 즐기는 동물들과 마주칩니다.',
  'foraging-meadow-m-summer': '초원 너머로 쇠 부딪히는 소리가 울립니다. 갑옷을 입은 동물 둘이 싸우고 있습니다.',
  'foraging-meadow-m-autumn': '죽어 가는 풀 사이에 돋은 별미를 찾으려 버섯 채집꾼들이 초원으로 몰려왔습니다.',
  'foraging-meadow-m-winter': '운이 좋습니다! 누군가 눈으로 동물 모양 눈사람을 만들고, 짙은 숯으로 눈을, 털갈이 뭉치로 머리털을 꾸며 놓았습니다.',

  // Mountain · pp.178–183
  'foraging-mountain-2': '거대한 독수리가 머리 위를 지나갑니다. 그 그림자만으로도 본능적인 공포가 온몸을 훑습니다.',
  'foraging-mountain-3': '바위 턱을 기어오르자 발밑이 무너집니다.',
  'foraging-mountain-4': '위로, 위로, 아래로, 아래로, 기어오르고 종종걸음 치고, 또 기어오르고 종종걸음 치고, 꿈틀꿈틀 올라갑니다.',
  'foraging-mountain-5': '이 언덕 꼭대기에서 동물들이 쌓아 올린 돌무더기를 발견합니다.',
  'foraging-mountain-6': '쉬어 가는 등산객 무리를 지나칩니다.',
  'foraging-mountain-7': '먹이를 찾아 낮은 곳에서 올라온 양 떼가 갑자기 산비탈을 가득 메웁니다.',
  'foraging-mountain-8': '위험한 눈빛의 무장한 동물이 길을 막습니다.',
  'foraging-mountain-9-spring': '산에 남은 눈이 녹아, 비탈의 개울이 거센 물줄기로 불어났습니다.',
  'foraging-mountain-9-summer': '염소들이 충돌하는 천둥 같은 소리를 따라가 보니 천연 소금터 주변에 염소 셋이 모여 있습니다. 이들은 철학적 원칙 하나를 두고 말 그대로 머리를 맞부딪치며 논쟁 중입니다.',
  'foraging-mountain-9-autumn': '이슬 맺힌 봉우리에서 짙은 안개가 흘러내려 길을 찾기 어렵습니다. 산을 건너려면 평소와 다른 감각에 의지해야 합니다……',
  'foraging-mountain-9-winter': '밀랍 먹인 종이 연이 든 상자가 바위 그늘 아래 안전하게 놓여 있습니다.',
  'foraging-mountain-10-spring': '동물 둘이 헤더 줄기로 가는 여과망을 짜고, 밀랍을 바른 물주머니에 샘물을 받고 있습니다.',
  'foraging-mountain-10-summer': '배려심이 깊거나 어쩌면 장사 수완이 좋은 동물이 산 중턱 쉼터에 시원한 음료 수레를 끌고 와, 오늘 길을 오르는 이들에게 음료를 나눠 줍니다.',
  'foraging-mountain-10-autumn': '멀리 지평선 가까이에 보름달이 떠오릅니다.',
  'foraging-mountain-10-winter': '매서운 바람이 산비탈을 훑어 뼛속까지 차갑게 만듭니다.',
  'foraging-mountain-j-spring': '채집하는 동안 어린 양 한 마리가 다가옵니다.',
  'foraging-mountain-j-summer': '산 정상에 오르자 바위 위에 아주 기묘한 자세로 앉아 있는 동물을 발견합니다.',
  'foraging-mountain-j-autumn': '뒤틀린 고목에서 기묘한 노랫소리가 흘러내립니다.',
  'foraging-mountain-j-winter': '걷는 동안 콧속에서 지독한 재채기가 차오릅니다.',
  'foraging-mountain-m-spring': '구름이 갈라지며 상쾌하고 따뜻한 햇살이 비칩니다.',
  'foraging-mountain-m-summer': '약한 산들바람은 햇볕을 막아 주지 못하고, 드문드문한 그늘도 별 도움이 되지 않습니다.',
  'foraging-mountain-m-autumn': '구름이 갈라져 차갑고 거센 비를 쏟아내며 땅을 질척하게 만듭니다.',
  'foraging-mountain-m-winter': '가까운 동굴에서 낮고 무거운 신음이 들립니다.',

  // Titan Ruins · pp.184–187
  'foraging-titan-2': '이 유적의 일부는 티탄 문양이 새겨진 금속 단추 자물쇠로 잠겨 있습니다.',
  'foraging-titan-3': '따갑고 불쾌한 연무가 공기 중에 감돕니다.',
  'foraging-titan-4': '유적 깊숙이 들어가다가 실수로 벽을 무너뜨리자, 새로운 방이 통째로 드러납니다.',
  'foraging-titan-5': '모든 것이 조용합니다. 지나칠 만큼 조용합니다.',
  'foraging-titan-6': '기묘한 유적를 살피다가 의도적으로 파 놓은 듯한 홈을 발견합니다.',
  'foraging-titan-7': '동물 한 마리의 유해를 발견합니다.',
  'foraging-titan-8': '유적 어딘가에서 끔찍하고 위험한 소리가 납니다.',
  'foraging-titan-9-spring': '티탄을 모시는 제단처럼 보이는 곳을 발견합니다.',
  'foraging-titan-9-summer': '티탄을 모시는 제단처럼 보이는 곳을 발견합니다.',
  'foraging-titan-9-autumn': '티탄을 모시는 제단처럼 보이는 곳을 발견합니다.',
  'foraging-titan-9-winter': '티탄을 모시는 제단처럼 보이는 곳을 발견합니다.',
};

/**
 * Exact source-prompt prefixes already represented by the Korean opening.
 * Consumers must remove a value only with `prompt.startsWith(prefix)`; never
 * search for it later in the prompt. Most extracted rows put the opening's
 * final full stop at the beginning of the prompt column.
 */
const SPECIAL_PROMPT_PREFIXES: Record<string, string> = {
  'foraging-bog-9-spring': '; bellows, hollow tubes, and a massive copper helmet with a glass window.',
  'foraging-loch-5': ': you can get a clear view of what’s below.',
  'foraging-loch-8': '“going to the Blackwater”.',
  'foraging-meadow-j-autumn': '; something is bursting through the ground!',
  // The canonical runtime prompt has already stripped the parenthetical
  // “(quite literally)” that is preserved in the Korean opening above.
  'foraging-mountain-9-summer': 'butting heads over it.',
  'foraging-mountain-9-autumn': '...',
  'foraging-mountain-10-summer': 'beast has rolled up a cart full of cool drinks to a popular rest stop on this side of the mountain, serving all the beasts who are making the trek today.',
};

export const ENCOUNTER_OPENING_FORAGING_PROMPT_PREFIX: Record<string, string> = Object.fromEntries(
  Object.keys(ENCOUNTER_OPENING_FORAGING_KO).map(id => [id, SPECIAL_PROMPT_PREFIXES[id] || '.'])
);
