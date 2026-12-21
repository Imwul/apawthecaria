# 커스타드와 스콕스두바 새 그림 브리프

앱에 들어갈 두 마스코트 그림을 생성하기 위한 요청서입니다. 각 프롬프트를 이미지 생성 도구에 넣을 때
**인형 사진(커스타드 얼굴 근접 사진, 스콕스두바 정면 사진)과 숲 판화 한 장을 참고 이미지로 함께 첨부**하세요.
머리만 자르지 않고 온몸이 나오는 그림만 씁니다. 그림 바탕은 따뜻한 흰색 한 가지로 두면, 앱이 종이와 겹쳐
(곱하기 합성) 바탕이 자연스럽게 사라집니다. 그림을 손으로 고치지 않습니다(특히 스콕스두바).

2026-12-21 첫 세트는 Codex CLI 이미지 생성(`codex exec -m gpt-6-astra`, 참고 이미지 최대 5장)으로 만들었습니다.

| 파일 | 앱에서 쓰는 자리 | 장면 |
| --- | --- | --- |
| `mascots-walking.webp` | 오늘 화면의 진행 오솔길(지금 단계), 첫 시작 화면, 머리줄 로고 | 둘이 가방을 메고 오솔길을 함께 걷기 |
| `mascot-owl.webp` | 일지가 비었을 때 | 이끼 돌 위에서 첫 이야기를 기다리는 스콕스두바 |
| `mascot-bear.webp` | 영약재·질환·규칙 검색 결과가 없을 때 | 돋보기로 약초를 살펴보는 커스타드 |
| `mascots-resting.webp` | 휴식기 기록 | 등불 옆 나무 아래에서 기대어 쉬기 |
| `mascots-workbench.webp` | 환자 약제소(진료) | 막자사발과 약초 책이 놓인 작업대 |
| `/icon-192.png`, `/apple-touch-icon.png` | 브라우저 탭·홈 화면 아이콘 | 청록 바탕에 나란히 앉은 둘 |

## 공통 스타일 (모든 프롬프트 앞에 붙이기)

Original mid-century Nordic children's-book screenprint, the same series as the existing woodland prints of this
app: loose, slightly imperfect deep teal pen contours, spare small hatching, flat opaque colour fields, no gradients,
no realistic shading, no glossy vector look, no photorealism. Inks: deep teal #125b4e, pale moss #d5db94,
warm white #fff9e9, dusty pink #edb9cc, plus only what the characters need: sandy gold fur #c99a5b with darker
patches #9a6c3c, charcoal cloak #2b2b2e, teal-green trim #2f7a64, owl-eye yellow #f2c230, speckle brown #5a3d3a.
Real transparent alpha background. No text, labels, logos, emblems, crests, house badges or known franchise
characters. Both characters are soft plush toys come to life: cute, round and gentle.

## 두 캐릭터 (모든 프롬프트에 함께 넣기)

**Custard (teddy bear).** A soft teddy-bear plush. Shaggy sandy-gold fur with a few slightly darker patches.
Small shiny black bead eyes set deep in the fur. A broad, rounded white-cream muzzle with a large chocolate-brown
oval nose near its top. Absolutely no mouth, no smile, no line under the nose. He wears a charcoal-black hooded
cloak; the hood covers his ears completely, and its edge has a thin teal-green piping with a teal-green lining.
No emblem or badge anywhere on the cloak.

**Scoxduba (snowy owl).** A plush snowy owl, about the same height as Custard. Big round fluffy head, soft round
body. White plush with small scattered dark-brown speckles on the wings and lower body; the face stays clean white.
Round yellow eyes with gently drooping upper lids, a sweet sleepy look (never grumpy), small black pupils.
A tiny black beak. Long soft wings that hang down to the feet like sleeves. Small white plush feet with soft
rounded toes, no sharp talons. Toy-like proportions, never a realistic bird.

## 1. mascots-walking

Custard and Scoxduba walking side by side along a little winding pale path between wildflowers and moss,
seen in three-quarter view, full bodies, relaxed and happy. Custard carries a small satchel; Scoxduba wears a
tiny cross-body pouch. The path runs out to the right of the picture. Wide landscape composition with airy space
above. Transparent background.

## 2. mascot-owl

Scoxduba alone, full body, sitting on a low mossy stone with a small open notebook beside him, looking up
patiently as if waiting for the first story. Portrait composition, transparent
background.

## 3. mascot-bear

Custard alone, full body, standing on a patch of moss and peering through a small magnifying glass at a sprig
of herbs, as if searching for something. Portrait composition, transparent background.

## 4. mascots-badge

Custard and Scoxduba sitting close together, full bodies, filling a square, simple and bold enough to read at
32×32 pixels: big shapes, few lines. Square composition on a flat deep teal #125b4e background.
