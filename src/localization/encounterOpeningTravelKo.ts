/**
 * Korean opening lines that were printed in the title column of the travel
 * encounter tables. The legacy table extraction stores these lines in
 * `EncounterDefinition.title`, while the play UI deliberately reduces that
 * field to the short encounter title. Keeping the missing opening keyed by the
 * stable encounter id lets the UI restore it without changing saved encounter
 * transactions or inferring sentence boundaries at runtime.
 *
 * An empty string is intentional: the corresponding printed row keeps its
 * complete player-facing opening in `prompt` rather than `title`.
 */
export const ENCOUNTER_OPENING_TRAVEL_KO: Record<string, string> = {
  // Bog travel, pp.74–77
  'travel-bog-a-2': '해 질 녘인지 동틀 녘인지, 어스름 속을 터벅터벅 걸어갑니다.',
  'travel-bog-3-4': '길가에서 동물 하나가 썩어 가는 부스러기와 이끼를 색깔별로 가지런히 쌓고 있습니다.',
  'travel-bog-5-6': '물을 잔뜩 먹어 썩은 나무들이 사나운 바람을 이기지 못하고 쓰러져 있습니다.',
  'travel-bog-7-8': '날씨가 느닷없이 뒤바뀝니다.',
  'travel-bog-9-10-spring': '늪지는 때로 으스스하고 쓸쓸합니다.',
  'travel-bog-9-10-summer': '얕은 물을 헤치고 나와 보니 징그러운 Leech(거머리) 한 마리가 몸에 찰싹 붙어 있습니다! 어떻게 떼어 내나요?',
  'travel-bog-9-10-autumn': '생쥐, 쥐, 들쥐 같은 조그만 동물들이 커다란 호박을 임시 카페로 꾸몄습니다. 온갖 마실 것과 먹을 것을 내고 있습니다.',
  'travel-bog-9-10-winter': '황야 저편에 큰짐승이 지나간 자국이 보이고, 바람에 갓 흘린 피 냄새가 실려 옵니다.',
  'travel-bog-j-spring': '명랑한 공예가 길드원들이 도예 교실을 열고 있습니다.',
  'travel-bog-j-summer': '개구리 한 마리가 젖은 진흙 속에 몸을 파묻고, 가느다란 갈대 대롱으로 숨을 쉬고 있습니다.',
  'travel-bog-j-autumn': '썩은 나무껍질과 질척한 이탄을 밟으며 가다가 한 번도 본 적 없는 버섯을 발견합니다.',
  'travel-bog-j-winter': '가까운 나무 사이에서 어린 동물 하나를 발견합니다.',
  'travel-bog-m-spring': '겨울의 마지막 서리가 아직 이곳에 남아 있습니다.',
  'travel-bog-m-summer': '브리슬리 숲의 늪지를 즐겨 찾는 동물은 공예가 길드원과 약제사 정도뿐입니다.',
  'travel-bog-m-autumn': '',
  'travel-bog-m-winter': '',

  // Forest travel, pp.78–81
  'travel-forest-a-2': '',
  'travel-forest-3-4': '숲에 들어선 지 얼마 안 되어 어느 여행자가 피워 놓은 모닥불이 보입니다.',
  'travel-forest-5-6': '길가에 동물 여럿이 모여 수군수군 소문을 나누고 있습니다.',
  'travel-forest-7-8': '길에서 조금 벗어난 곳에 동물들이 모여 웅성거립니다.',
  'travel-forest-9-10-spring': '기분 좋은 바람이 나무 사이로 불어와, 숲이 몇 달 만에 처음으로 살아난 듯합니다.',
  'travel-forest-9-10-summer': '날씨가 사나워져 하룻밤 몸을 피할 곳을 찾아야 합니다.',
  'travel-forest-9-10-autumn': '숲을 거니는데 지나가던 여행자가 커다란 날개를 흔들어 인사합니다.',
  'travel-forest-9-10-winter': '북쪽 추운 땅에서 철 따라 옮겨 오던 동물이 걸음을 멈추고, 짐을 다시 채울 수 있는 가장 가까운 도시가 어디냐고 묻습니다.',
  'travel-forest-j-spring': '겁에 질린 동물들이 앞을 막아서며 이 길로는 더 가지 말라고 합니다.',
  'travel-forest-j-summer': '뜨거운 숯 위에서 생선 기름이 지글거리는 냄새가 풍겨 옵니다.',
  'travel-forest-j-autumn': '짜증스럽게도 앞길이 질척해서 발을 들이기가 싫습니다.',
  'travel-forest-j-winter': '질척한 땅에 찍힌 어마어마한 발자국을 보니, 얼마 전 큰짐승이 이곳을 지나간 것이 틀림없습니다.',
  'travel-forest-m-spring': '알록달록한 옷을 입고 흥겨운 노래를 부르는 동물 무리와 마주칩니다.',
  'travel-forest-m-summer': '어린 동물들이 머리 위 우거진 나뭇가지 사이에 재주 겨루기 코스를 짓고 있습니다.',
  'travel-forest-m-autumn': '어느 딱한 동물이 떨어뜨린 장신구가 진흙에 반쯤 묻혀 있습니다.',
  'travel-forest-m-winter': '굶주린 동물들이 겨울 추위를 버틸 무언가를 찾아 나무 뒤에서 슬며시 나옵니다.',

  // Loch travel, pp.82–85
  'travel-loch-a-2': '물살이 너무 세서 도저히 버틸 수 없습니다.',
  'travel-loch-3-4': '물속에서 무언가의 끝이 몸을 스칩니다.',
  'travel-loch-5-6': '커다란 물고기 한 마리가 발아래를 지나갑니다.',
  'travel-loch-7-8': '갑자기 물이 크게 부풀어 올라 몸을 싣고 갑니다! 물살은 도와줄까요, 훼방을 놓을까요?',
  'travel-loch-9-10-spring': '물과는 거리가 먼 동물 하나가, 천천히 가라앉는 나무토막에 매달려 있습니다.',
  'travel-loch-9-10-summer': '거친 밧줄로 통나무를 엮은 뗏목이 비버들을 태우고 느긋하게 떠내려갑니다.',
  'travel-loch-9-10-autumn': '운이 다했나 봅니다. 물길이 Hornweed(마름풀)로 꽉 막혀 있습니다.',
  'travel-loch-9-10-winter': '아무도 깨뜨리지 않은 얼음판 위에 스케이트 자국이 이리저리 엇갈려 있습니다.',
  'travel-loch-j-spring': '뽐내기 좋아하는 물새 한 마리가 제 무리가 지켜보는 앞에서 경주를 하자고 덤빕니다.',
  'travel-loch-j-summer': '해골 깃발을 단 배 한 척이 왁자지껄 고함치는 동물들을 가득 싣고 다가옵니다.',
  'travel-loch-j-autumn': '커다란 말벌 한 마리가 정신이 흐려진 채 죽어 가며 물 위까지 나와 헤맵니다.',
  'travel-loch-j-winter': '살을 에는 바람과 얼음장 같은 물에 점점 지쳐 갑니다.',
  'travel-loch-m-spring': '눈부시게 아름다운 배가 동물 선원들을 태우고 곁을 지나갑니다.',
  'travel-loch-m-summer': '푸른빛 도는 녹조가 수면 가득 피어 있습니다.',
  'travel-loch-m-autumn': '병사 둘이 탄 작은 배가 다가와, 이 물에서 위험한 동물을 보지 못했느냐고 묻습니다.',
  'travel-loch-m-winter': '먼 나라에서 온 기러기들이, 이곳 호수와 강을 건너려는 동물이 추워 보이면 누구에게나 따뜻한 음료를 따라 줍니다. 왜 이런 일을 하고 있나요? 어느 추운 나라에서 왔나요? 음료는 어떤 맛인가요?',

  // Meadow travel, pp.86–89
  'travel-meadow-a-2': '',
  'travel-meadow-3-4': '지나가던 제빵사가 길에서 먹으라며 구운 빵과 과자를 건네고, 값은 한사코 받지 않습니다.',
  'travel-meadow-5-6': '석공들이 부지런히 일하는 소리가 초원 너머까지 울려 퍼집니다.',
  'travel-meadow-7-8': '지나가던 정오 전령의 가방에서 소포 하나가 떨어집니다. 전령은 알아채지 못한 듯합니다. 소포는 어떤 모양이고 어떻게 싸여 있나요? 누구에게 가는, 누가 보낸 소포인가요?',
  'travel-meadow-9-10-spring': '장난감 검을 든 어린 들쥐가 길을 막고 서서, 장난스럽게 통행세를 내라고 요구합니다.',
  'travel-meadow-9-10-summer': '어마어마하게 큰 멧돼지들이 이 풀밭을 휘젓고 다니며, 정성껏 일군 밭을 파헤치고 굴을 무너뜨립니다.',
  'travel-meadow-9-10-autumn': '비가 쉬지 않고 퍼부어 온몸이 흠뻑 젖고 흙은 진창이 됩니다.',
  'travel-meadow-9-10-winter': '동물 몇이 쓰러진 통나무 위에서 ‘나뭇가지 위의 큰짐승’ 놀이를 하고 있습니다.',
  'travel-meadow-j-spring': '겨울을 나러 남쪽으로 떠났던 새 가족이 날개를 쉬려고 이곳에 내려앉았습니다.',
  'travel-meadow-j-summer': '붕붕거리며 느릿느릿 나는 벌 떼에 다가가자 다정한 벌집지기가 인사를 건넵니다.',
  'travel-meadow-j-autumn': '마차 몇 대와 홀로 다니는 여행자들이 앞쪽에 야영 자리를 잡았습니다.',
  'travel-meadow-j-winter': '누군가 길가에 눈으로 동물을 빚어 놓은 듯합니다.',
  'travel-meadow-m-spring': '크고 작은 온갖 동물이 씨를 뿌리고 땅을 고르느라 바쁩니다.',
  'travel-meadow-m-summer': '떠돌이 장터 마을 Baile bò가 이 초원에 멈춰 섰습니다. 커다란 하일랜드 소가 이 한가로운 마을을 안장 위에 통째로 싣고 다닙니다. 소가 풀을 뜯는 동안, 쥐 상인들은 물건과 손님이 오르내리도록 소 옆구리로 밧줄과 사다리를 내립니다. 이 작은 마을에서는 어떤 소리가 들리고 어떤 냄새가 나나요? 몸집이 커서 들어갈 수 없다면 소는 어떻게 반응하나요? 상인들은 물건을 어떻게 보여 주나요?',
  'travel-meadow-m-autumn': '가을걷이가 한창이라, 밭 가장자리에 채소와 곡식 상자가 높이 쌓여 있습니다.',
  'travel-meadow-m-winter': '들판에 눈이 두껍게 쌓였고, 발자국 하나 없습니다.',

  // Mountain travel, pp.90–93
  'travel-mountain-a-2': '날씨가 느닷없이 뒤바뀝니다.',
  'travel-mountain-3-4': '',
  'travel-mountain-5-6': '이곳에 오래된 티탄의 표지가 서 있습니다.',
  'travel-mountain-7-8': '길이 고되어, 머지않아 약제사든 길동무든 쉬어야 할 때가 옵니다.',
  'travel-mountain-9-10-spring': '산비탈이 온통 빽빽한 Gorse(가시금작화) 덤불로 뒤덮였습니다.',
  'travel-mountain-9-10-summer': '산비탈 길의 다음 모퉁이 너머에서 흥겨운 콧노래가 들려옵니다.',
  'travel-mountain-9-10-autumn': '움푹한 골짜기 곁을 지나다가, 도적 무리가 가장 가까운 정착지에 못된 짓을 벌이려고 꾸미는 소리를 엿듣습니다.',
  'travel-mountain-9-10-winter': '',
  'travel-mountain-j-spring': '거칠고 씩씩한 동물 한 무리가 산길 위쪽에서 다가옵니다.',
  'travel-mountain-j-summer': '물, 물, 사방이 물인데 마실 물은 한 방울도 없습니다.',
  'travel-mountain-j-autumn': '',
  'travel-mountain-j-winter': '썰매를 든 동물 하나가 잔뜩 긴장한 얼굴로 가까운 비탈 아래를 내려다보고 있습니다.',
  'travel-mountain-m-spring': '봄눈 녹은 물이 길가로 흘러갑니다.',
  'travel-mountain-m-summer': '수레를 고치느라 애먹는 길드원을 만납니다.',
  'travel-mountain-m-autumn': '갓 돋은 약초밭에서 킁킁 냄새를 맡고 있는 이 고장 채집꾼과 마주칩니다.',
  'travel-mountain-m-winter': '굵은 눈보라가 산비탈을 휩쓸어, 좁은 길이 가파르고 흰 비탈에 묻혀 거의 보이지 않습니다.',

  // Soar travel, pp.94–97
  'travel-soar-a-2': '갑작스러운 옆바람이 날개 밑으로 파고들어, 가려던 곳에서 점점 멀리 밀어냅니다.',
  'travel-soar-3-4': '빠른 바람이 힘들이지 않아도 몸을 실어 목적지 쪽으로 밀어 줍니다.',
  'travel-soar-5-6': '날갯짓을 할 때마다 무언가가 덜그럭거리며 점점 헐거워지는 것이 느껴집니다.',
  'travel-soar-7-8': '마침 알맞은 상승기류를 타고 미끄러지듯 날다가, 저 아래에서 붉고 갈색인 깃털 덩어리가 기를 쓰고 퍼덕이는 모습을 봅니다.',
  'travel-soar-9-10-spring': '공기는 차갑고, 낮게 깔린 구름은 기름을 잘 먹인 옷까지 축축이 적셔 댑니다.',
  'travel-soar-9-10-summer': '',
  'travel-soar-9-10-autumn': '',
  'travel-soar-9-10-winter': '',
  'travel-soar-j-spring': '하늘을 미끄러지듯 나는데, 눈가에 걸린 짙은 잿빛 점 하나가 점점 커집니다.',
  'travel-soar-j-summer': '햇살이 느릿한 안개 자락을 구름 낮게 깔린 하늘로 끌어 올립니다.',
  'travel-soar-j-autumn': '숲과 산 위로 높이 오르니, 빙 둘러선 지평선이 이제껏 본 적 없이 훤히 펼쳐집니다.',
  'travel-soar-j-winter': '',
  'travel-soar-m-spring': '방향을 확인하려고 땅을 흘끗 내려다보다가, 무언가 심상치 않은 일이 벌어지는 것을 봅니다.',
  'travel-soar-m-summer': '방향을 확인하려고 땅을 흘끗 내려다보다가, 무언가 심상치 않은 일이 벌어지는 것을 봅니다.',
  'travel-soar-m-autumn': '울부짖는 바람이 정면으로 들이칩니다.',
  'travel-soar-m-winter': '',

  // Titan travel, pp.98–99
  'travel-titan-a-2': '이 기묘한 티탄 유적의 벽을 타고 오르다 상자 하나를 넘어뜨리는 바람에, 사납고 무시무시한 것이 튀어나옵니다! 이빨을 딱딱 부딪치며 쫓아오더니… 멈춰 서네요? 가만 보니 나름대로 귀엽습니다. 이 조그만 녀석은 어떤 곤충을 닮았나요? 이름은 뭐라고 지어 주나요?',
  'travel-titan-3-4': '유적 바깥에서 어마어마하게 큰 천막을 발견합니다.',
  'travel-titan-5-6': '무슨 까닭인지 티탄은 먹을 것을 쇠로 만든 통에 넣어 두기를 좋아했습니다.',
  'travel-titan-7-8': '',
  'travel-titan-9-10': '',
  'travel-titan-j': '',
  'travel-titan-m': ''
};

/**
 * Exact English prompt prefixes already absorbed into a complete Korean
 * opening above. A caller should remove only these verified prefixes before
 * passing the remainder through the ordinary prompt localization path.
 */
export const ENCOUNTER_OPENING_TRAVEL_PROMPT_PREFIX: Record<string, string> = {
  'travel-bog-9-10-summer': '. How do you store it?',
  'travel-bog-9-10-autumn': "(mice, rats, voles, and such) have turned a large pumpkin into a temporary cafe; they're serving all manner of drinks and meals.",
  'travel-loch-m-winter': '. Why are they doing this? What cold land are they from? What does their drink taste like?',
  'travel-meadow-7-8': 'Something falls out of a passing Noonmessenger’s satchel.',
  'travel-meadow-m-summer': 'ò has stopped in this meadow. The great highland cow that carries this pastoral settlement upon its saddle is grazing while rat merchants lower ropes and ladders down its sides for goods and guests. What sounds and smells are there in the little town? If you are too big to enter, how does the cow react to you? How do the merchants show you their wares?',
  'travel-titan-a-2': "... it stops? Now that you're looking at it, it's cute, in a way. What insect does this tiny critter look like? What do you name it?"
};
