# Apawthecaria 1.0.0 Known Limitations

아래 1.0.0 인증 내용은 당시 검증 범위의 기록이며, 모든 규칙의 완전한 구현을 보증하지 않는다. 2026-09-27 재점검에서 실제 안내 오역과 서비스·보상 예외 누락을 발견해 수정했다. 최신 검증 범위는 [펜 드로잉 업데이트 검증](WOODLAND_REVIEW_2026-09-27.md)을 따른다.

## 2026-09-27 재점검에서 유지하는 한계

- 원문 220쪽은 추출 텍스트를 사용했다. 이번 검증은 원본 PDF의 표·도판을 육안으로 전수 대조한 검증이 아니다.
- 한국어 절차 안내와 도감은 제공하지만 원문 전체의 문장별 완역을 완료했다고 판정하지 않는다.
- 2026-11-14 갱신: 질환이 지도·세계에 남기는 효과는 `src/rules/ailmentWorldEffects.ts`가 적용한다. 판정 창에서 대상 위치를 고르면(가장 가까운 정착지가 기본값) 다음이 자동으로 반영된다.
  - `Snail Ails` 실패: 정착지 격리. 다음 계절 시작 때까지 경로에 넣을 수 없고 물물교환도 막힌다.
  - `Groundhog Syndrome` 실패: 봄·여름에는 현재 위치와 가장 가까운 정착지의 물물교환이, 가을·겨울에는 2경로 이내의 식물·곤충 채집이 다음 계절 끝까지 막힌다.
  - `Stingshock` 실패: 그 위치의 Beehive·Honeybees 채집·거래가 영구히 막힌다.
  - `Wingbreak` 실패: 이번 계절 물물교환 희귀도 +2. `Soured Dough` 전원 실패: 다음 치료제 보상이 장신구 0개다.
  - `Titan Touched`: 실패하면 다음 계절 끝까지 티탄 채집 희귀도 +1이다. 성공하면 고른 근처 위치가 티탄 유적이 되고 두 위치까지 경로가 생긴다.
  - `Trowel Troubles` 성공(약효 3): 현재 위치에서 고른 위치까지 경로가 생긴다.
  - `Tickbitten` 실패: 표시한 정착지의 다음 환자 접수가 진드기 물림 2건으로 바뀐다.
  - `Paw Rot` 실패: 이곳을 떠났다가 다시 오면, 그 방문 동안에는 발썩음 병 환자만 만난다.
  - `The Runs` 실패: 가장 가까운 정착지에 다음에 들르면 중간 질환 환자를 만난다.
  - `Herbivorous Tendencies` 실패: 그 정착지의 지역 서비스가 영영 사라진다. `Hunted` 실패: 위협 제거(Scare Tactics) 값이 1 내려간다.
  - `Titan Rash`: 나을 때까지 채집 포인트를 얻지 못한다. 치료를 그만두었어도 나중에 다시 시작할 수 있다.
- p.39 영구적 결과표 20칸을 여정 결말·휴식기 화면에서 고를 수 있다. 적용되는 것은 다음과 같다: 은퇴 이동, 장신구·동행 손실, 속도·짐 +1, 길동무 관계 종료, 길드 단계 강등·승급, ±5 명성, 정착지 제거, 지역 변경, 경로 추가, 경로 폐쇄, 출입 금지. 도구 획득, 길동무 혜택 변화, 서비스 금지, 할인, 진료소 개설은 원문에 수치가 없어 일지 기록으로 남긴다.
- p.56 장신구 영감표는 캐릭터 시트의 장신구 칸에서 세 번 뽑아 기록할 수 있다.
- `Woeful Waters`는 p.113에서 지시하지만 처방·타이머가 원문에 없다. 앱은 새 수치를 만들지 않고, 그 정착지에 다음에 들르면 중간 질환 표에서 하나를 뽑아 그 자리에 쓴다.
- `Crestfallen`, `Nervefright`, `Seasonshift`의 개별 항목과 뽑기 표 등급이 다르다. 뽑기 표를 유지하며 진료 수첩에 차이를 알린다. 마차 가격 p.43/p.68 충돌도 한국어 안내에 유지한다.
- 실제 Google 계정의 다중 기기 동기화 및 모바일 소프트웨어 키보드는 이번에 직접 재현하지 않았다. 관련 자동화 테스트나 좁은 브라우저 화면 검증을 이 실기 검증과 동일시하지 않는다.

## Non-blocking Digital Or Evidence Limitations (A 12)

| Rule ID | Reason retained |
|---|---|
| `CORE-001` | 정상 canonical 판정은 M=12이며 잔여 범위는 compatibility helper 증거다. |
| `CHARACTER-003` | 시작 장비는 플레이 가능하고 남은 범위는 이후 구매와의 전체 identity-path 동치 증거다. |
| `CHARACTER-004` | 평판 소비자는 실행되며 단일 통합 resolver 증거만 남는다. |
| `PATIENT-005` | 복수 Timer 캠페인은 통과했고 드문 service-time adapter 증거만 남는다. |
| `CLINIC-004` | 전역 Agenda와 3 Paths service area는 실행되며 모든 표시 consumer의 동치 증거만 남는다. |
| `SERVICE-004` | canonical Service는 M=12이며 잔여 범위는 compatibility presentation이다. |
| `TABLE-006` | runtime 표는 존재하며 독립 분포 freeze validator만 남는다. |
| `SAVE-001` | 저장·reload·continue는 통과했고 browser storage 중단 주입 증거만 남는다. |
| `SAVE-006` | revision ordering은 실행되며 같은 revision의 자동 field merge는 디지털 한계다. |
| `SAVE-007` | 큰 save는 로컬 보존되며 cloud-limit 안내가 console 중심이다. |
| `OFFLINE-003` | canonical pending draw는 재현되며 legacy 임시 modal seed만 남는다. |
| `UX-002` | desktop/mobile은 통과했고 자동 visual regression 기반선만 남는다. |

## 이야기로는 알려 주지만 앱이 아직 대신 해 주지 않는 결과

2026-12-24에 일곱 가지(p.110 Paw Rot, p.113 The Runs, p.108 Herbivorous Tendencies, p.108 Hunted, p.99 Titan Rash, p.95 Talons, p.157 Fangs With Wings)를 모두 앱이 처리하게 했다. 지금 알려진 것은 없다. 룰북이 비워 둔 곳을 어떻게 읽었는지는 `RULE_DIFFERENCES.md`의 "조우 판정 해석"에 적었다.

## Intentional Narrative Or Player Choice (B 11)

| Rule ID | Reason retained |
|---|---|
| `CORE-002` | 원문이 서술, 플레이어 선택, 기록 여부 또는 manual printed outcome을 요구한다. 앱은 필요한 원문 맥락·입력·후속 상태를 제공하되 결론을 자동으로 만들지 않는다. |
| `CORE-003` | 원문이 서술, 플레이어 선택, 기록 여부 또는 manual printed outcome을 요구한다. 앱은 필요한 원문 맥락·입력·후속 상태를 제공하되 결론을 자동으로 만들지 않는다. |
| `CORE-004` | 원문이 서술, 플레이어 선택, 기록 여부 또는 manual printed outcome을 요구한다. 앱은 필요한 원문 맥락·입력·후속 상태를 제공하되 결론을 자동으로 만들지 않는다. |
| `CHARACTER-001` | 원문이 서술, 플레이어 선택, 기록 여부 또는 manual printed outcome을 요구한다. 앱은 필요한 원문 맥락·입력·후속 상태를 제공하되 결론을 자동으로 만들지 않는다. |
| `CHARACTER-007` | 원문이 서술, 플레이어 선택, 기록 여부 또는 manual printed outcome을 요구한다. 앱은 필요한 원문 맥락·입력·후속 상태를 제공하되 결론을 자동으로 만들지 않는다. |
| `TRAVEL-009` | 원문이 서술, 플레이어 선택, 기록 여부 또는 manual printed outcome을 요구한다. 앱은 필요한 원문 맥락·입력·후속 상태를 제공하되 결론을 자동으로 만들지 않는다. |
| `AILMENT-003` | 원문이 서술, 플레이어 선택, 기록 여부 또는 manual printed outcome을 요구한다. 앱은 필요한 원문 맥락·입력·후속 상태를 제공하되 결론을 자동으로 만들지 않는다. |
| `AILMENT-007` | 원문이 서술, 플레이어 선택, 기록 여부 또는 manual printed outcome을 요구한다. 앱은 필요한 원문 맥락·입력·후속 상태를 제공하되 결론을 자동으로 만들지 않는다. |
| `REMEDY-008` | 원문이 서술, 플레이어 선택, 기록 여부 또는 manual printed outcome을 요구한다. 앱은 필요한 원문 맥락·입력·후속 상태를 제공하되 결론을 자동으로 만들지 않는다. |
| `FORAGE-006` | 원문이 서술, 플레이어 선택, 기록 여부 또는 manual printed outcome을 요구한다. 앱은 필요한 원문 맥락·입력·후속 상태를 제공하되 결론을 자동으로 만들지 않는다. |
| `ALMANACK-003` | 원문이 서술, 플레이어 선택, 기록 여부 또는 manual printed outcome을 요구한다. 앱은 필요한 원문 맥락·입력·후속 상태를 제공하되 결론을 자동으로 만들지 않는다. |

## Source Ambiguity (C 1)

| Rule ID | Reason retained |
|---|---|
| `DOWNTIME-007` | p43의 Wagon commission 20 Trinkets와 p68의 Base Unit 15 Trinkets 충돌을 문서화하고, 디자이너의 공개 답변("Yeah just go with 20")에 따라 p43의 20을 일관되게 사용한다. |

전체 campaign replay의 외부 룰북 참조는 0회였다. 상세 판정 근거는 [RELEASE_1_0_CERTIFICATION.md](RELEASE_1_0_CERTIFICATION.md)에 보존한다.
