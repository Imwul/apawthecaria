// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { readFileSync, readdirSync } from 'node:fs';
// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { fileURLToPath } from 'node:url';
// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { ENGINE_MESSAGE_TRANSLATION_COUNT, localizeGameplayMessage } from './engineMessagesKo';
import { commissionWagon, WAGON_BASE_COST } from '../rules/mobilityEngine';

const rulesDirectory = fileURLToPath(new URL('../rules', import.meta.url));
const localizationFile = fileURLToPath(new URL('./engineMessagesKo.ts', import.meta.url));

const fixedEngineTranslations = () => {
  const source = ts.createSourceFile(
    localizationFile,
    readFileSync(localizationFile, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS
  );
  const results: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node)
      && node.name.getText(source) === 'exactEngineMessages'
      && node.initializer
      && ts.isObjectLiteralExpression(node.initializer)) {
      for (const property of node.initializer.properties) {
        if (ts.isPropertyAssignment(property) && ts.isStringLiteral(property.initializer)) {
          results.push(property.initializer.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return results;
};

const auditedEngineStrings = () => {
  const results: Array<{ file: string; line: number; text: string }> = [];
  const propertyNames = new Set(['messages', 'title', 'text', 'journalPrompt', 'message']);
  const add = (source: ts.SourceFile, file: string, node: ts.Node) => {
    if (!ts.isStringLiteral(node) && !ts.isNoSubstitutionTemplateLiteral(node)) return;
    if (!/[A-Za-z]{2}/.test(node.text) || /[가-힣]/.test(node.text)) return;
    results.push({ file, line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, text: node.text });
  };
  for (const relative of readdirSync(rulesDirectory, { recursive: true }) as string[]) {
    if (!relative.endsWith('.ts') || relative.endsWith('.test.ts') || relative.startsWith('data/')) continue;
    const file = join(rulesDirectory, relative);
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const visit = (node: ts.Node) => {
      if (ts.isPropertyAssignment(node)) {
        const name = ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : '';
        if (propertyNames.has(name)) {
          if (ts.isArrayLiteralExpression(node.initializer)) node.initializer.elements.forEach(child => add(source, relative, child));
          else add(source, relative, node.initializer);
        }
      }
      if (ts.isNewExpression(node) && node.expression.getText(source) === 'Error' && node.arguments?.[0]) add(source, relative, node.arguments[0]);
      if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'push'
        && /(messages|blockers)/i.test(node.expression.expression.getText(source))) node.arguments.forEach(child => add(source, relative, child));
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left)
        && ['title', 'text'].includes(node.left.text)) add(source, relative, node.right);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return results;
};

describe('gameplay message Korean presentation layer', () => {
  it('covers every audited fixed engine message', () => {
    expect(ENGINE_MESSAGE_TRANSLATION_COUNT).toBe(502);
  });

  it('preserves canonical tags while localizing player-facing names and instructions', () => {
    expect(localizeGameplayMessage('Glass Alembic is required to CATALYSE.')).toBe('CATALYSE에는 유리 증류기가 필요합니다.');
    expect(localizeGameplayMessage('Brave requires a local Reagent with Base Rarity 6 or lower.')).toContain('용감한 길동무');
    expect(localizeGameplayMessage('Brave requires a local Reagent with Base Rarity 6 or lower.')).toContain('현지 영약재');
    expect(localizeGameplayMessage('Bad Idea cannot be treated with a Remedy containing FOUL.')).toContain('FOUL');
  });

  it('translates dynamic engine message formats and multiline alerts', () => {
    expect(localizeGameplayMessage('Route exceeds Speed 3.')).toBe('경로가 속도 3을 초과합니다.');
    expect(localizeGameplayMessage('Unknown ailment: ailment-17')).toBe('알 수 없는 질환입니다: ailment-17');
    expect(localizeGameplayMessage('Not enough Trinkets.\nTreatment requires a transaction ID.')).toBe('장신구가 부족합니다.\n치료 처리 정보가 없습니다.');
    expect(localizeGameplayMessage('One of: FUR 2 (provided 0) OR FEATHER 2 (provided 1)'))
      .toBe('다음 중 하나 필요: FUR 2 필요 · 현재 0 또는 FEATHER 2 필요 · 현재 1');
    expect(localizeGameplayMessage('Required Tool is not selected: paws'))
      .toBe('필요한 도구가 선택되지 않았습니다: 앞발/발톱');
    expect(localizeGameplayMessage('Missing Tool for Leaves: camp-kettle, glass-alembic'))
      .toBe('Leaves에 필요한 도구가 없습니다: 낡은 캠프 주전자, 유리 증류기');
    expect(localizeGameplayMessage('Card 1 is below Rarity 5. Foraging failed and gained 0 Foraging Points.'))
      .toBe('카드 1의 값이 희귀도 5보다 낮습니다. 채집에 실패하여 채집 포인트를 얻지 못했습니다.');
    expect(localizeGameplayMessage('Card 1 is below Rarity 5. Foraging failed and gained 2 Foraging Points.'))
      .toBe('카드 1의 값이 희귀도 5보다 낮습니다. 채집에 실패하고 채집 포인트 2점을 얻었습니다.');
    expect(localizeGameplayMessage('No Reagent is available for this draw; gained 0 Foraging Points.'))
      .toBe('이번 카드로 얻을 수 있는 영약재가 없습니다. 채집 포인트를 얻지 못했습니다.');
    expect(localizeGameplayMessage('BR 8; paid 2 Trinkets and 1 Reputation.'))
      .toBe('거래 희귀도 8; 장신구 2개, 길드 명성 1점을 냈습니다.');
    // The current barterEngine wording (comma, optional printed items) must not leak as English.
    expect(localizeGameplayMessage('This purchase requires 10 Trinkets.'))
      .toBe('이 물품을 구입하려면 장신구 10개가 필요합니다.');
    expect(localizeGameplayMessage('BR 0; paid 0 Trinkets, 0 Reputation.'))
      .toBe('거래 희귀도 0; 따로 치른 값은 없습니다.');
    expect(localizeGameplayMessage('BR 6; paid 1 Trinkets, 2 Reputation, and 1 printed Barter item(s).'))
      .toBe('거래 희귀도 6; 장신구 1개, 길드 명성 2점, 거래 물품 1개를 냈습니다.');
    expect(localizeGameplayMessage('guaranteed-adjacent in Mountain; every active Timer decreased by 2.'))
      .toBe('산악에서 인접 위치의 약효 강도 2 이하 부위 획득을 하느라 진행 중인 모든 타이머가 2 줄었습니다.');
    expect(localizeGameplayMessage('guaranteed-current in Forest; every active Timer decreased by 3.'))
      .toBe('숲에서 현재 위치의 약효 강도 2 이하 부위 획득을 하느라 진행 중인 모든 타이머가 3 줄었습니다.');
  });

  it('keeps engine implementation jargon out of fixed player-facing messages', () => {
    const forbiddenKoreanJargon = /트랜잭션|정식|인쇄된|인쇄 효과|인쇄 결과|인쇄 무게/;
    const untranslatedGenericTerms = /\b(?:Social Encounter|Travel Encounter|Foraging Encounter|Passenger|Wagon|Soar|City|Settlement|Wilds|Titan Ruins?|Behemoth Barrows?|Inventory|Waterways|Mailbox|Base Unit)\b/;
    expect(fixedEngineTranslations().filter(text => forbiddenKoreanJargon.test(text))).toEqual([]);
    expect(fixedEngineTranslations().filter(text => untranslatedGenericTerms.test(text))).toEqual([]);
  });

  it('uses natural Korean in dynamic validation and journal formats', () => {
    expect(localizeGameplayMessage('Move must use Speed 3; route costs 4.'))
      .toBe('이 이동의 속도는 3이어야 하며 경로 비용은 4입니다.');
    expect(localizeGameplayMessage('Every active Timer must have at least 2 remaining.'))
      .toBe('진행 중인 모든 타이머가 2시간 이상 남아 있어야 합니다.');
    expect(localizeGameplayMessage('Commissioning or expanding a Wagon requires a City and 20 Trinkets.'))
      .toBe('마차 제작 또는 확장에는 도시와 장신구 20개가 필요합니다.');
    expect(localizeGameplayMessage('Forecast completed. Forecast protection remaining: 2.'))
      .toBe('날씨 예보 완료. 날씨 예보는 앞으로 2번 더 이동할 때까지 도움이 돼요.');
    expect(localizeGameplayMessage('Mossmilk acquired through forage; BR 12, Weight 2/3, target PAIN, source REMEDY-003.'))
      .toBe('Mossmilk를 채집으로 획득했습니다. 기본 희귀도 12, 무게 2/3, 목표 태그 PAIN.');
    expect(localizeGameplayMessage('3 Plant Part(s) became weightless Powder or Tea.'))
      .toBe('식물 부위 3개를 무게 없는 가루 또는 차로 만들었습니다.');
  });

  it('never says that zero Trinkets were spent', () => {
    expect(localizeGameplayMessage('Skipped Winter with 2 occupant(s); spent 30 Trinkets.')).toBe('2명과 겨울을 건너뛰고 장신구 30개를 사용했습니다.');
    expect(localizeGameplayMessage('Skipped Winter with 2 occupant(s); spent 0 Trinkets.')).toBe('2명과 겨울을 건너뛰었습니다.');
    expect(localizeGameplayMessage('0 Trinkets spent. Bark Coracle recycled.')).toBe('나무껍질 배를 부품으로 썼습니다.');
    expect(localizeGameplayMessage('basic-replacement; Trinkets spent: 0.')).toBe('장터에서 값을 치르지 않고 받았습니다.');
  });

  it('translates generated journal events without changing proper names', () => {
    expect(localizeGameplayMessage('Guild Services ready for Journey')).toBe('여정용 길드 서비스 준비');
    expect(localizeGameplayMessage('Guild Services ready for 여정')).toBe('여정용 길드 서비스 준비');
    expect(localizeGameplayMessage('Journey started')).toBe('여정 시작');
    expect(localizeGameplayMessage('여정 started')).toBe('여정 시작');
    expect(localizeGameplayMessage('Barter: Nettles')).toBe('물물교환: Nettles');
    expect(localizeGameplayMessage('Spring to Summer')).toBe('봄에서 여름으로');
    expect(localizeGameplayMessage('Downtime: self-improvement')).toBe('휴식기 활동: 자기 계발');
    expect(localizeGameplayMessage('Downtime: relax-tool')).toBe('휴식기 활동: 친구들과 휴식하기 · 도구 선물');
    expect(localizeGameplayMessage('Downtime: lend-a-paw')).toBe('휴식기 활동: 도움의 손길');
    expect(localizeGameplayMessage('Beetle stays at the Clinic.')).toBe('딱정벌레를 약제소에 맡겼습니다.');
    expect(localizeGameplayMessage('Wagon expansion installed: Sealed Carriage and Sails')).toBe('마차 확장 설치: 밀폐식 마차와 돛');
  });

  it('localizes canonical Barrow titles, challenges, and generated failure journals', () => {
    expect(localizeGameplayMessage('Uneasy Sleep: Challenge')).toBe('불안한 잠: 도전');
    expect(localizeGameplayMessage('The Bellies of Many: Attempt')).toBe('수많은 허기: 시도');
    expect(localizeGameplayMessage('Inside Job: Failed')).toBe('내부 소행: 실패');
    expect(localizeGameplayMessage('Soporific Incense')).toBe('수면 향');
    expect(localizeGameplayMessage('The Behemoth wakes and pursues the apothecary.')).toBe('큰짐승이 깨어나 약제사를 뒤쫓습니다.');
    expect(localizeGameplayMessage('The banquet was incomplete when its Timer reached 0.')).toBe('잔치 준비를 마치지 못한 채 타이머가 0이 되었습니다.');
    expect(localizeGameplayMessage('The plot happens before the concoction is finished.')).toBe('조제물을 완성하기 전에 음모가 실행되었습니다.');
    expect(localizeGameplayMessage('Pilfer Unnoticed: Escaped')).toBe('들키지 않고 훔치기: 탈출');
    expect(localizeGameplayMessage('Pilfer Unnoticed: Journey Ended')).toBe('들키지 않고 훔치기: 여정 종료');
    expect(localizeGameplayMessage('Potent Poison Failed')).toBe('맹독 실패');
  });

  it('covers rare engine failures and persisted journal formats', () => {
    const samples = [
      'Reconnect destination is not a nearest canonical City.',
      'Pantry Hibernation requires 30 Trinkets for 2 occupant(s).',
      'Nettles was gathered; all active Ailment Timers were reduced by 1.',
      'BR 8; paid 2 Trinkets and 1 Reputation. Juicy Gossip was discarded to automatically obtain the Reagent.',
      'camp-kettle retained its identity and was upgraded for 3 Trinkets.',
      'Spoutneck to Odoak. Reason: 왕진. Goal: Responsibility.'
    ];
    for (const sample of samples) {
      expect(localizeGameplayMessage(sample)).not.toBe(sample);
      expect(localizeGameplayMessage(sample)).toMatch(/[가-힣]/);
    }
  });

  it('tells the price of a Wagon in Korean, at the price the engine asks', () => {
    const wagon = { commissioned: false, expansionIds: [], clayPotReagentId: null, clayPotMoves: 0 };
    let refusal = '';
    try { commissionWagon({ wagon, isCity: true, trinkets: 0 }); } catch (error) { refusal = (error as Error).message; }
    expect(localizeGameplayMessage(refusal)).toBe(`마차 제작에는 도시와 장신구 ${WAGON_BASE_COST}개가 필요하며 이미 보유한 마차가 없어야 합니다.`);
  });

  it('keeps every fixed user-facing engine string behind the Korean presentation layer', () => {
    const uncovered = auditedEngineStrings()
      .filter(row => localizeGameplayMessage(row.text) === row.text)
      .map(row => `${row.file}:${row.line} ${row.text}`);
    expect(uncovered).toEqual([]);
  }, 30_000);
});
