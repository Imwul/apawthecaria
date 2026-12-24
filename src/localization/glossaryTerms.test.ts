// @ts-expect-error Only Vitest loads this file, in Node; the app build intentionally exposes browser types only.
import { readFileSync, readdirSync } from 'node:fs';
import * as ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { ailmentDisplayRecord } from '../ailmentPresentation';
import { formatReagentName } from '../foragingInventoryPresentation';
import { createManualEffectDraft, PRINTED_EFFECT_REGISTRY } from '../rules';
import { AILMENTS } from '../rules/data/ailments';
import { ENCOUNTERS } from '../rules/data/encounters';
import { REAGENTS } from '../rules/data/reagents';
import { readableReference, referenceChoices } from '../rulebook/readingPresentation';
import { RULEBOOK_REFERENCE_ENTRIES } from '../rulebook/referenceRegistry';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import LocalizedManualEffectText from '../components/LocalizedManualEffectText';
import { localizeGameplayMessage } from './engineMessagesKo';
import { formatRulebookDetailValue } from '../components/rulebookPresentation';
import { setManualEffectEncounterChoice } from '../manualEffectDraftState';
import { localizeSeverityLabel, severityWordsKo } from './gameplayKo';
import printedEffectKo from './printedEffectKo.generated.json';
import { localizeEncounterDisplayText, localizeEncounterTitle, localizeManualEffectLine, localizeManualEffectOption, localizeManualEffectText, localizeManualEffectValue, localizeManualJournalText } from './manualEffectKo';

/**
 * TERMS.md, "쓰지 않을 말". '검은 짐승' is the name of one ailment, not a resident of the wood; 돌무덤 is a
 * cairn; 습지 may describe scenery, so it is only wrong as the name of the region (a text of its own).
 */
const RETIRED = new RegExp([
  '야수', '맹수', '거수(?!익)', '베헤모스', '(?<!큰|검은 )짐승', '(?<!돌)무덤', '(?<!영)약재(?!상)', '영약(?!재)', '질병', '병증', '인카운터', '흥정', '동반자',
  '다운타임', '타이탄', '^습지$', '배낭', '길드 명예', '명예(?!의 전당)', 'Guild Reputation', '부산물', '사역마', '슬롯', '동기화', '메타데이터', '캠페인 (?:본문|파일)',
  // words of the machine, and second names for one person or scene
  '강제 계절', '대체 저장소', '디스크', '수동 보정', '앱 밖 판정', '봉합사', '곰 군주', '교류 조우', '채집점수', '실패점수', '허리칼'
].join('|'), 'u');

/** Files that hold the retired words only to read saves written before the glossary, and never show them. */
const READS_OLD_SAVES = ['src/localization/currentTermsKo.ts', 'src/localization/legacyTerminology.ts'];
/** Texts kept because something is recognised by them: saved goal names, a saved default name, search words. */
const KEPT_TO_RECOGNISE = new Map([
  ['src/gameData.ts', ['영약 보충', '동반자 우대', '용감한 동반자']], // names saved in journeys and characters; shown through journeyGoalName and familiarBenefitLabel
  ['src/App.tsx', ['영약 보충', '동반자 우대', '동반자']], // the same names, and what the player may have written in a journal
  ['src/trinketNaming.ts', ['강제 계절 휴식 · 약제소 수입']], // the label older saves gave a trinket nobody has named yet
  ['src/shownNames.ts', ['이름을 정하지 않은 야수']],
  ['src/rulesEngine.ts', ['용감한 동반자 (Brave)']] // a Familiar's help is saved by this name; shown through familiarBenefitLabel
]);

const sourceFiles = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((row: { name: string; isDirectory(): boolean }) => {
  const path = `${folder}/${row.name}`;
  if (row.isDirectory()) return sourceFiles(path);
  return /\.tsx?$/.test(row.name) && !/\.test\.|Testkit|\.d\.ts$/.test(row.name) ? [path] : [];
});

/** Every Korean text written in a source file: strings, templates and the words between tags. */
const textsIn = (path: string): string[] => {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isJsxText(node)
      || node.kind === ts.SyntaxKind.TemplateHead || node.kind === ts.SyntaxKind.TemplateMiddle || node.kind === ts.SyntaxKind.TemplateTail) {
      found.push((node as ts.LiteralLikeNode).text);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  return found.filter(text => /[가-힣]/.test(text)).map(text => text.replace(/\s+/g, ' ').trim());
};

const retiredWordsIn = (texts: readonly string[]): string[] => texts.filter(text => RETIRED.test(text));

describe('glossary (TERMS.md)', () => {
  it('shows no retired word in any encounter, ailment or ingredient name', () => {
    const shown = [
      ...ENCOUNTERS.flatMap(encounter => [
        localizeEncounterTitle(encounter.title, encounter.id),
        localizeEncounterDisplayText(encounter.title, encounter.prompt, encounter.id),
        ...encounter.choices.map(choice => localizeManualEffectOption(choice.label, encounter.id, choice.id))
      ]),
      ...AILMENTS.flatMap(row => Object.values(ailmentDisplayRecord(row)).map(String)),
      ...REAGENTS.map(formatReagentName)
    ].filter(text => /[가-힣]/.test(text));

    expect(retiredWordsIn(shown)).toEqual([]);
  });

  it('shows no retired word in what a printed effect asks or tells', () => {
    const shown = PRINTED_EFFECT_REGISTRY.flatMap(effect => effect.supportedTriggers.filter(trigger => effect.manualResolutionByTrigger[trigger] || effect.manualResolution).flatMap(trigger => {
      const draft = createManualEffectDraft(effect, trigger, { continuation: 'none' }, 1);
      return [
        localizeManualEffectText(draft.summary, draft.printedText),
        ...draft.actionTemplates.flatMap(action => [localizeManualEffectLine(action.label), localizeManualEffectLine(action.sourceText)]),
        ...draft.inputFields.flatMap(field => [localizeManualEffectLine(field.label), ...(field.options || []).map(option => localizeManualEffectOption(option))])
      ];
    }));
    expect([...new Set(retiredWordsIn(shown))]).toEqual([]);
  });

  it('shows no retired word in any row of the rulebook reader', () => {
    const shown = RULEBOOK_REFERENCE_ENTRIES.flatMap(entry => {
      const row = readableReference(entry);
      return [row.title, row.summary, ...row.details.map(detail => String(detail.value)), ...referenceChoices(entry)];
    });
    expect([...new Set(retiredWordsIn(shown))]).toEqual([]);
  });

  it('writes no retired word in any text of the app, wherever it is kept', () => {
    const files = sourceFiles('src').filter(path => !READS_OLD_SAVES.includes(path));
    expect(files.length).toBeGreaterThan(150);
    const caught = files.flatMap(path => retiredWordsIn(textsIn(path))
      .filter(text => !KEPT_TO_RECOGNISE.get(path)?.includes(text))
      .map(text => `${path}: ${text.slice(Math.max(0, text.search(RETIRED) - 30), text.search(RETIRED) + 30)}`));
    expect(caught).toEqual([]);
    // Reads every source file, which is slow while all the other tests run beside it.
  }, 30_000);

  /** A Familiar is 길동무, the friend of the first page. A Companion (p.70) is 동행, a bug met on the way. */
  const COMPANION_CALLED_OTHERWISE = /(?:곤충|벌레|말벌|꿀벌|여왕벌|나비|거미|실잠자리|소금쟁이|딱정벌레|귀뚜라미|기계장치|Butterfly|Honeybee|Bee|Wasp|Spider|Damselfly|Cricket|Contraption)(?:\([^)]*\))?(?:를|을)? (?:길동무|동료)/u;

  it('calls a Companion 동행 and keeps 길동무 for the Familiar', () => {
    const files = sourceFiles('src').filter(path => !READS_OLD_SAVES.includes(path));
    const named = files.flatMap(path => textsIn(path).filter(text => COMPANION_CALLED_OTHERWISE.test(text)).map(text => `${path}: ${text.slice(0, 120)}`));
    const translated = files.filter(path => path.startsWith('src/localization/')).flatMap(path => {
      const rows: string[] = [];
      const visit = (node: ts.Node) => {
        if (ts.isPropertyAssignment(node) && (ts.isStringLiteralLike(node.name) || ts.isIdentifier(node.name)) && ts.isStringLiteralLike(node.initializer)
          && /\bCompanions?\b/.test(node.name.text) && /길동무|동료/.test(node.initializer.text)) rows.push(`${path}: ${node.name.text.slice(0, 90)}`);
        ts.forEachChild(node, visit);
      };
      visit(ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true));
      return rows;
    });
    const generated = Object.values(printedEffectKo as Record<string, string>).filter(text => COMPANION_CALLED_OTHERWISE.test(text)).map(text => text.slice(0, 90));
    expect({ named, translated, generated }).toEqual({ named: [], translated: [], generated: [] });
  }, 30_000);

  /** Three or more English words in a row that are not a name: [TAG] words, places and glossed names stay. */
  const ENGLISH_SENTENCE = /\b[A-Za-z’']+(?:,? [a-z’']+){3,}/u;
  /** Tables whose English is the printed rule an effect or a reminder was made from. */
  const PRINTED_TABLES = ['src/rules/encounterConditionRuntime.ts', 'src/encounterOutcomeSpecs.ts', 'src/rules/data/printedEncounterOverrides.ts', 'src/manualEffectDraftState.ts', 'src/followUpCards.ts', 'src/ailmentAftermath.ts', 'src/rules/ailmentWorldEffects.ts'];

  it('reads every reminder of something still to come in Korean, wherever it is shown', () => {
    const reminders = PRINTED_EFFECT_REGISTRY.flatMap(effect => effect.supportedTriggers.filter(trigger => effect.manualResolutionByTrigger[trigger] || effect.manualResolution).flatMap(trigger => {
      const whole = createManualEffectDraft(effect, trigger, { continuation: 'none' }, 1);
      const branches = (ENCOUNTERS.find(row => row.id === effect.ownerId)?.choices || []).map(choice => setManualEffectEncounterChoice(choice.id, 1)(whole));
      return [whole, ...branches].flatMap(draft => draft.followUpRequirements);
    }));
    // A save from before the Queen was a Companion is given this one.
    reminders.push('Queen Bee follow-up: after a future re-home in a wild Meadow, Bog, or Forest, mark that Location as a new Beehive.');
    expect(new Set(reminders).size).toBeGreaterThan(80);
    const caught = [...new Set(reminders)].filter(text => [localizeManualEffectValue(text), localizeManualEffectLine(text), localizeManualJournalText(text)].some(shown => ENGLISH_SENTENCE.test(shown)));
    expect(caught).toEqual([]);
  });

  it('has Korean for every English sentence in the condition and follow-up tables', () => {
    const caught = PRINTED_TABLES.flatMap(path => {
      const found: string[] = [];
      const visit = (node: ts.Node) => {
        if (ts.isStringLiteralLike(node) && ENGLISH_SENTENCE.test(node.text) && ENGLISH_SENTENCE.test(localizeManualEffectValue(node.text))) found.push(`${path}: ${node.text.slice(0, 90)}`);
        ts.forEachChild(node, visit);
      };
      visit(ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true));
      return found;
    });
    expect(caught).toEqual([]);
  });

  it('names every severity in Korean, with the same word everywhere', () => {
    const severities = [...new Set(AILMENTS.map(row => row.severity))];
    expect(severities.map(localizeSeverityLabel)).toEqual(expect.arrayContaining(['가벼움', '중간', '중증', '위급']));
    expect(severities.map(value => formatRulebookDetailValue('Severity', value))).toEqual(severities.map(localizeSeverityLabel));
  });

  it('reads the severity in an old entry in Korean alone', () => {
    const saved = '중증도 판정: ♦ → 원래 Intermediate (중간) · 상한 Lesser (가벼움) · 최종 적용 Lesser (가벼움) (상한 적용).';
    const read = '중증도 판정: ♦ → 원래 중간 · 상한 가벼움 · 최종 적용 가벼움 (상한 적용).';
    expect(severityWordsKo(saved)).toBe(read);
    expect(localizeGameplayMessage(saved)).toBe(read);
    expect(renderToStaticMarkup(createElement(LocalizedManualEffectText, { kind: 'journal-text', text: saved }))).toBe(read);
    expect(severityWordsKo('PAGE 109 --- Lesser Ailments')).toBe('PAGE 109 --- Lesser Ailments');
  });

  it('never shows a severity as the rules store it', () => {
    /** These two are handed the Korean word by the app. */
    const givenWords = ['src/components/PatientArrivalScene.tsx', 'src/components/PatientClinic.tsx'];
    const caught = sourceFiles('src').filter(path => path === 'src/App.tsx' || path.startsWith('src/components/')).flatMap(path => {
      const rows: string[] = [];
      const visit = (node: ts.Node) => {
        const shown = ts.isTemplateSpan(node) || (ts.isJsxExpression(node) && !ts.isJsxAttribute(node.parent)) ? node.expression : undefined;
        if (shown && ts.isPropertyAccessExpression(shown) && shown.name.text === 'severity' && !givenWords.includes(path)) rows.push(shown.getText());
        if ((ts.isStringLiteralLike(node) || ts.isJsxText(node)) && /\b(Lesser|Intermediate|Severe|Dire)\b/.test(node.text)) rows.push(node.text.trim());
        ts.forEachChild(node, visit);
      };
      visit(ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
      return rows.map(text => `${path}: ${text}`);
    });
    expect(caught).toEqual([]);
  });
});
