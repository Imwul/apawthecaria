# 레포 정리안

2026-12-23 작성. **아직 아무것도 옮기거나 지우지 않았다.** `src/` 안의 구조는 `PROBLEMS.md` 3-1에서 정한 것을 그대로 따른다.

## 지금 상태

| 자리 | 상태 |
|---|---|
| 맨 바깥 폴더 | 문서 42개, 데이터 JSON 13개, 이미지 3장이 한데 섞여 있음 |
| `output/` | 옛 검사 스크린샷과 보고서 481개, 104MB |
| `Vector Cards (Version 3.2)/` | 카드 그림 원본 139개, 54MB. 앱은 `public/cards`를 씀 |
| `src/` 바로 아래 | 파일 119개 (테스트 66개 포함) |
| `src/App.tsx` | 32,302줄 |

## 시작 조건

- 지금 하는 작업(수정 중인 파일 68개, 새 파일 5개)을 커밋한 뒤 시작한다.
- 다른 작업 폴더(`apawthecaria-apo`)에 커밋되지 않은 변경 22개가 있다. `.claude/launch.json`을 뺀 21개는 커밋 `fec1984`와 내용이 같다. 두 폴더에서 동시에 정리하지 않는다.
- 한 단계를 커밋 하나로 한다. 옮기기와 내용 수정을 섞지 않는다.

## 1단계: 문서

맨 바깥에는 `README.md`, `CLAUDE.md`, `PROBLEMS.md`, `DESIGN_SYSTEM.md`, `TERMS.md`만 남기고 37개를 옮긴다.

| 옮길 곳 | 문서 |
|---|---|
| `docs/rules/` | `RULE_*`, `RULEBOOK_TRANSPLANT_*`, `RULESET_MATRIX`, `PRINTED_EFFECT_*`, `DATA_*`, `SOURCE_AMBIGUITIES` |
| `docs/release-1.0/` | `RELEASE_*`, `RC_REPORT`, `GOLDEN_MASTER`, `KNOWN_LIMITATIONS`, `MAINTENANCE_POLICY`, `MIGRATION_NOTES`, `PRODUCTION_HEALTH_CHECK` |
| `docs/history/` | `PHASE*_REPORT`, `GRAND_EXPERIENCE_REPORT`, `JOURNAL_INFORMATION_ARCHITECTURE`, `NATIVE_DIALOG_AUDIT`, `VISUAL_QA`, `WOODLAND_REVIEW_*` |

함께 고칠 곳:
- `src/rules/goldenMaster.test.ts`: `RULE_TRACEABILITY.md`를 직접 읽음
- `scripts/build_rulebook_transplant_audit.py`: `RULEBOOK_TRANSPLANT_AUDIT.md`를 맨 바깥에 만듦
- `README.md`를 비롯한 문서끼리의 링크

## 2단계: 룰북 데이터와 추출 도구

| 지금 | 옮길 곳 | 주의 |
|---|---|---|
| `parsed_preps_list.json` | `src/data/` | **앱이 쓰는 유일한 바깥 데이터.** `App.tsx`의 import도 수정 |
| `extracted_rulebook.json` | `data/rulebook/` | `CLAUDE.md`의 경로도 수정 |
| 나머지 `extracted_*`, `parsed_*`, `clean_preps_mapping.json`, `travel_raw.txt` | `data/extraction/` | 앱은 쓰지 않음 |
| `scratch/*.py` 20개 | `scripts/extraction/` | 읽는 데이터 경로 수정 |
| `symbols/` | `data/map-symbols/` | 지도 기호 캡처 10장 |
| `Apawthecaria Character Sheet V1.jpg` | `data/rulebook/` | `public/art/sheet/README.md`에 언급됨 |

## 3단계: 중복과 옛 결과물 지우기

| 대상 | 근거 | 판단 |
|---|---|---|
| 맨 바깥의 `Map Back.jpg`, `Map Front.jpg` | `public/`에 똑같은 파일이 있음 | 삭제 |
| `extracted_reagent_availabilities 3.json` | 숫자 없는 파일과 내용이 같음 | 삭제 |
| `tmp/pdfs/` | 룰북 5쪽을 캡처한 임시 이미지 | 삭제 |
| `output/` 중 `design-archive/` 외 | 지난 검사 기록. 새 검사 결과는 `qa/report/`에 생김 | **확인 필요** |
| `Vector Cards (Version 3.2)/` | 앱이 쓰지 않는 원본. 지우더라도 라이선스와 저작자 파일은 `public/cards/`로 옮김 | **확인 필요** |
| `_bmad/`, `_bmad-output/` | 예전 작업 도구. 설정이 `output/` 안의 폴더를 가리킴 | **확인 필요** |

- `output/design-archive/`는 `docs/history/design-archive/`로 옮기고 `DESIGN_SYSTEM.md`의 경로를 고친다.
- 지운 파일도 커밋 기록에서 되찾을 수 있다. 그래서 작업 폴더는 가벼워지지만 기록 저장소(128MB)는 줄지 않는다. 기록까지 지우는 일은 하지 않는다.
- `public/Apawthecaria Map Front.jpg`는 앱 코드에서 쓰는 곳을 찾지 못했다. 실제 화면을 확인한 뒤 정한다.

## 4단계: 앱 코드

한 번에 옮기지 않는다. 화면을 고칠 때 그 화면의 파일을 `src/features/<화면>/`으로 함께 옮긴다.

1. **화면과 무관한 파일부터:** `firebase.ts`는 `src/persistence/`로, CSS 5개는 `src/styles/`로. CSS는 불러오는 순서를 바꾸지 않는다.
2. **`src/` 바로 아래의 기능별 파일:** `foraging*`은 `features/foraging/`, `encounter*`는 `features/encounter/`, `patient*`·`treatment*`는 `features/clinic/`, `journey*`는 `features/journey/`. 테스트도 함께 옮긴다.
3. **`App.tsx` 나누기:** 영약재·질환·기록 보관 → 캐릭터 만들기 → 지도 → `PlayView`(약 11,350줄) 순서.

- 테스트 33개 파일이 `App.tsx`를 글자 그대로 읽는다. 옮길 화면에 걸린 것부터 동작을 확인하는 테스트로 바꾼다.
- `SeasonSprig.tsx`, `encounterJournal.ts`, `manualEffectJournal.ts`, `patientArrivalPreview.ts`는 앱에서 불러오는 곳이 없다. 연결이 빠진 것인지 안 쓰는 것인지 확인한 뒤 정한다.

## 단계마다 확인할 것

`npx tsc -b --pretty false`, `npm run lint`, `npm test`, `npm run build`. 2단계와 4단계는 `npm run qa:ui`로 정리 전후 화면도 비교한다.
