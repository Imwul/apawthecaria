// Social encounter extraction rows keep the printed heading and the opening
// narrative in the same `title` field. These hand-authored lines restore only
// that opening narrative; the remaining prompt and its rules stay untouched.
// Empty strings are intentional for the two rows whose title contains only the
// printed heading.
export const ENCOUNTER_OPENING_SOCIAL_KO: Record<string, string> = {
  'social-bog-settlement-♥': '굵고 무성한 갈대 다발이 땅 위로 푸른 창처럼 솟아 있습니다.',
  'social-bog-settlement-♦': '늪지 동물들은 “늪이 받은 것은 늪이 돌려준다”는 말을 자주 합니다.',
  'social-bog-noonhill-♥': '크고 요란한 윙윙 소리가 서서히, 그러나 분명히 가까워집니다.',
  'social-bog-noonhill-♦': '탁한 잿빛 점토 화분들이 질척한 흙에 반쯤 잠긴 채, 들꽃으로 뒤덮인 기둥 위 나무 오두막을 에워싸고 있습니다.',
  'social-bog-spring-♣': '이끼가 걸러 낸 작은 물줄기들이 흘러드는 연못이 소리도 없이 보글거립니다.',
  'social-bog-spring-♠': '',
  'social-bog-summer-♣': '주변 공기가 점점 눅눅해지더니, 기묘한 구리 그릇들을 돌보는 동물 앞에 다다릅니다. 어떤 그릇은 물에 잠겨 있고, 어떤 그릇은 작은 불 위에 놓여 있습니다.',
  'social-bog-autumn-♣': '정착지 가장자리에서 주민들이 폭신한 이끼 뭉치를 나무 말뚝에 묶고 있습니다.',
  'social-bog-summer-♠': '조금 앞에서 기분 좋게 끙끙대는 소리가 들립니다. 차갑고 축축한 진흙 위로 드물게 솟은 바위가 햇볕에 지글지글 달아올랐고, 그 위에서 도마뱀 하나가 볕을 쬐며 천천히 몸을 뒤집습니다.',
  'social-bog-autumn-♠': '앞길에서 들려온 짧은 환호에 눈길이 갑니다.',
  'social-bog-winter-♣': '질척한 진흙 벌판에서 주민 한 무리가 갈대 둑을 쳐내고 파헤치고 있습니다.',
  'social-bog-winter-♠': '커다란 왜가리 한 마리가 정착지를 둘러싼 반쯤 언 습지를 한 발 한 발 신중하게 거닙니다.',

  'social-forest-settlement-♥': '모든 동물이 나무껍질을 타고 재빨리 오르내릴 수 있는 것은 아닙니다.',
  'social-forest-settlement-♦': '나무들은 가지 끝이 이웃 나무에 살짝 닿을 만큼 자랍니다.',
  'social-forest-odoak-♦': '세계 각지에서 온 페어윈드 새들이 페들바우에 들러 이국의 물건을 팝니다.',
  'social-forest-odoak-♥': '오도악의 굵은 가지 아래마다 분주한 대장간이 있습니다.',
  'social-forest-spring-♣': '봄이 오면 새싹이 돋고 가지가 갈라지며 깃털 같은 꽃이 한꺼번에 피어납니다.',
  'social-forest-summer-♠': '장인발 길드 지부에서 온갖 장치를 시험하고 있습니다. 동물들이 숲을 날아다니는 방식을 완전히 바꿔 놓을 장치라고 장담합니다.',
  'social-forest-summer-♣': '숲에서는 작은 애벌레들을 경주시키는 놀이가 인기입니다. 어느 애벌레가 가장 멀리 기어가는지, 어느 애벌레가 고치를 가장 빨리 짓는지를 두고 내기를 겁니다.',
  'social-forest-spring-♠': '막 피어나는 꽃봉오리는 맛있는 간식이 됩니다. 겨우내 먹고 남은 저장 식량을 털어 쓰기에도 그만입니다.',
  'social-forest-autumn-♠': '가을이 오면 많은 풀과 나무가 잠들고 버섯이 돋기 시작합니다.',
  'social-forest-winter-♣': '겨울이면 동물들은 숲 바닥에 임시 한증막을 세웁니다.',
  'social-forest-winter-♠': '겨울에는 잎이 다 져서, 숲의 동물들은 대개 집 가까이에 머뭅니다.',
  'social-forest-autumn-♣': '가시덤불은 큰짐승을 막는 데 더없이 좋고, 새콤하고 실한 열매도 내어 줍니다.',

  'social-loch-settlement-♦': '물가에 갈대엮이 길드원들이 반원으로 둘러앉아 있습니다. 앞발 적시는 일을 마다하지 않기로 이름난 길드입니다.',
  'social-loch-settlement-♥': '선착장을 지나던 중 갓 손질한 생선 냄새와 열심히 일한 동물들의 땀 냄새가 풍깁니다.',
  'social-loch-newdam-♥': '망치 소리와 톱질 소리, 혀끝에 감도는 싱싱한 나뭇진 맛, 갓 자른 나무 냄새. 조선소를 지나는 동물은 누구나 이 감각에 휩싸입니다.',
  'social-loch-newdam-♦': '부두에서 둑 위로 올라가면 ‘화분들’이 나옵니다. 점토 벽을 두르고 지붕은 틔워 둔 커다란 건물들입니다.',
  'social-loch-vessel-♥': '베슬 안의 티탄 방들은 흰 자기 현관이 달린 금속 굴길로 편리하게 이어져 있습니다.',
  'social-loch-vessel-♦': '아득히 오래된 이 배 밖에는 ‘막대기들’이 있습니다. 부교와 선상 가옥, 다닥다닥 붙은 모임터가 들어찬 판자촌으로, 베슬의 그늘에서 살아가려는 동물들로 가득합니다.',
  'social-loch-spring-♣': '첨벙 소리와 헉 하는 숨소리에 깜짝 놀랍니다.',
  'social-loch-spring-♠': '근처 배의 뱃머리에 앉아 발을 물에 담근 동물 하나가 연어의 커다랗고 단단한 뼛조각을 깎고 있습니다.',
  'social-loch-summer-♠': '발걸음에 맞춰 ‘싹둑’ 소리가 규칙적으로 들립니다.',
  'social-loch-summer-♣': '장난스러운 비명과 환호, 첨벙대는 소리에 물 쪽을 돌아봅니다.',
  'social-loch-autumn-♣': '톡, 톡, 딱! 톡, 톡, 딱! 주민 하나가 가까운 너럭바위에서 민물조개를 차근차근 두드려 까고, 조갯살은 물이 담긴 나무 양동이에 발라 넣습니다.',
  'social-loch-autumn-♠': '참나무 타는 냄새와 생선 마르는 냄새가 진하게 풍겨 잠시 정신이 아득합니다.',
  'social-loch-winter-♠': '나무껍질 부교를 건너는데 발아래에서 여러 동물의 노랫소리가 들립니다.',
  'social-loch-winter-♣': '지금 서 있는 두꺼운 얼음을 타고 팅, 팅 하는 떨림이 규칙적으로 파고듭니다.',

  'social-meadow-settlement-♥': '알록달록한 겉옷을 걸친 동물이 손짓해 부릅니다.',
  'social-meadow-settlement-♦': '초원 정착지는 비바람을 막아 주는 자연 지형에 기대어 있어, 세월이 흘러도 좀처럼 자리를 옮기지 않습니다.',
  'social-meadow-summit-♥': '서밋의 굴길은 기름등의 금빛 불빛과, 환기 구멍으로 가늘게 꽂히는 잿빛 햇살로 밝혀져 있습니다.',
  'social-meadow-summit-♦': '굴길이 둘 넘게 만나는 곳마다 동물들이 북적입니다. 위로, 아래로, 또 건너편 굴길로 가려고 서로 밀치락달치락합니다.',
  'social-meadow-spring-♠': '여러해살이풀의 두툼한 잎 그늘에서 섬세하고 화려한 꽃봉오리 하나가 고개를 내밉니다.',
  'social-meadow-spring-♣': '벌집지기 하나가 벌들을 떼어 놓으려고 쩔쩔맵니다. 벌들은 윙윙대며 한데 뭉쳐 서로 침을 쏘아 댑니다.',
  'social-meadow-summer-♠': '길먼지가 얼룩덜룩 묻고 튼튼한 천을 수없이 덧댄 크림색 천막 하나가 정착지 공터에 보란 듯이 서 있습니다.',
  'social-meadow-summer-♣': '어린 동물 여럿이 근처 집 창문에 섬세한 거미줄을 짜는 풀거미를 유심히 바라보고 있습니다.',
  'social-meadow-autumn-♣': '',
  'social-meadow-autumn-♠': '나무껍질 가닥을 엮어 만든 가판대 곁을 지나칩니다.',
  'social-meadow-winter-♣': '나이 지긋한 동물 하나가 제 몸만 한 두꺼운 책을 넘기며 끙끙대고 발을 까딱거립니다.',
  'social-meadow-winter-♠': '앞길의 진창을 가로질러 갓 찍힌 발자국이 또렷이 이어집니다.',

  'social-mountain-settlement-♥': '산은 아래쪽의 울창한 숲이나 넉넉한 초원에 비하면 가진 것이 적은 곳입니다.',
  'social-mountain-settlement-♦': '산악 정착지의 집들은 서로 멀찍이 떨어져 따로 노는 듯 느껴질 때가 있습니다.',
  'social-mountain-spoolkeep-♥': '낮이면 아마 벗기기 길드 일꾼들이 거친 섬유를 두드리고, 크기와 굵기가 제각각인 리넨 실뭉치로 잣는 소리가 들립니다.',
  'social-mountain-spoolkeep-♦': '스풀킵에서 한참 북쪽, 독수리나 날아오를 엄두를 낼 높은 곳에 염소 부족들이 삽니다.',
  'social-mountain-spring-♣': '졸린 얼굴을 한 동물들이 마을 가장자리로 터덜터덜 걸어갑니다.',
  'social-mountain-summer-♣': '낮게 으르렁대는 듯한 울림이 발밑의 흙과 바위를 움켜쥡니다.',
  'social-mountain-spring-♠': '뾰족하게 튀어나온 바위가 알맞게 휘어 있어, 두 동물이 멀찍이 떨어져 소리쳐도 서로의 말이 또렷이 들립니다.',
  'social-mountain-summer-♠': '햇볕에 데워진 바위와 서풍이 만나, 절벽 끝과 산비탈 위로 기분 좋은 상승 기류가 생깁니다.',
  'social-mountain-autumn-♠': '공기가 맑고 서늘해서 일하는 몸이 달아오르지 않습니다.',
  'social-mountain-autumn-♣': '맑은 시냇물이 정착지를 졸졸 가로지릅니다.',
  'social-mountain-winter-♣': '동물 여럿이 가까운 돌 발코니에 모여, 저 아래 숲 언저리를 휘감으며 소용돌이치는 얼음 안개를 바라봅니다.',
  'social-mountain-winter-♠': '살을 에는 찬바람이 정착지의 돌 회랑을 휘돌며 울부짖습니다.',

  'social-glasswall-♥': '도시 밖 호숫가에 동물들이 손수 판 커다란 못이 있습니다.',
  'social-glasswall-♦': '어쩌면 낯익은 커다란 큰뇌조 하나의 그림자가 작은 왈라비 벌집지기 둘 위로 드리웁니다.',
  'social-glasswall-♣': '글래스월 북쪽에서는 거대한 티탄 유물이 햇빛을 빨아들여 도시의 기후를 지킵니다.',
  'social-glasswall-♠': '공중에 매단 나무다리들이 김이 자욱한 글래스월의 정원 사이로 여행자들을 이끕니다.'
};

// These source prefixes finish a sentence that begins in `title`. Consumers
// should remove the exact prefix before translating/rendering the remaining
// prompt so the hand-authored opening is not duplicated.
export const ENCOUNTER_OPENING_SOCIAL_PROMPT_PREFIX: Record<string, string> = {
  'social-bog-settlement-♦': ': "the Bogs gives what the Bog gets".',
  'social-bog-summer-♠': '— a sun- basking lizard slowly turns itself over on a sizzlingly hot rock, a rare feature to poke out of the cool wet mud around it.',
  'social-loch-newdam-♥': '; these senses overwhelm any beast moving through the dockyard.',
  'social-loch-newdam-♦': '; large clay-walled buildings with open roofs.',
  'social-glasswall-♦': 'capercaillie looms over two smaller wallaby Hivewardens.'
};
