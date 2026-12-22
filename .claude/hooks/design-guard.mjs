#!/usr/bin/env node
// 플레이어가 반복해서 지적한 디자인 문제가 새로 들어오면 에이전트에게 알려 주는 훅.
// 규칙 설명: CLAUDE.md, DESIGN_SYSTEM.md. 알리기만 하고 작업을 막지는 않는다.
//
//   node .claude/hooks/design-guard.mjs --check             기준선보다 늘어난 위반 출력 (있으면 exit 1)
//   node .claude/hooks/design-guard.mjs --update-baseline   지금 상태를 새 기준선으로 저장
//
// 이미 있던 위반은 design-baseline.json에 적혀 있어 무시한다. 코드를 다른 파일로 옮기는 것도
// 위반으로 치지 않는다(파일이 아니라 앱 전체의 개수를 비교한다).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASELINE = join(ROOT, '.claude', 'design-baseline.json');
const APP_GROWTH_ALLOWANCE = 30;

const RULES = {
  dropdown: '드롭다운(<select>) 추가. 선택지는 열지 않아도 보여야 한다 → src/components/ChoiceList.tsx (원칙 1)',
  stickyClear: 'position: sticky 요소에 불투명한 배경이 없음. 아래 글자가 비쳐 겹친다 → 같은 블록에 불투명 배경 지정 (원칙 1)',
  rawDialog: '대화상자를 직접 만듦 → src/components/FocusDialog.tsx 재사용. 먼저 창이 꼭 필요한지 확인 (원칙 1, 2)',
  important: '!important 추가. 덮어쓰지 말고 원래 규칙을 고친다',
  rounded: '6px보다 둥근 모서리 추가. "AI 티가 난다"고 한 모양 → var(--btn-radius) / var(--box-radius)',
  font: '승인되지 않은 글꼴 직접 지정 → var(--font-base) / var(--font-tag)',
  bannedArt: '쓰지 말라고 한 파노라마 그림(woodland-bear-and-owl) 사용',
};

function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.(tsx|css)$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name) ? [path] : [];
  });
}

// 주석은 지우되 줄 번호는 유지한다.
const blankComments = text => text.replace(/\/\*[\s\S]*?\*\//g, match => match.replace(/[^\n]/g, ' '));
const tooRound = value => [...value.matchAll(/([\d.]+)(px|rem|em)\b/g)].some(([, n, unit]) => Number(n) * (unit === 'px' ? 1 : 16) > 6);

function scan() {
  const hits = [];
  let appLines = 0;
  for (const path of sources(join(ROOT, 'src'))) {
    const file = relative(ROOT, path);
    const css = path.endsWith('.css');
    const text = blankComments(readFileSync(path, 'utf8'));
    const lines = text.split('\n');
    if (file === join('src', 'App.tsx')) appLines = lines.length;
    lines.forEach((raw, index) => {
      const line = raw.trim();
      const hit = rule => hits.push({ rule, key: line.slice(0, 200), at: `${file}:${index + 1}` });
      if (line.includes('woodland-bear-and-owl')) hit('bannedArt');
      if (css) {
        for (const [, value] of line.matchAll(/(?<![\w"-])border(?:-(?:top|bottom)-(?:left|right))?-radius:([^;}]+)/g)) if (tooRound(value)) hit('rounded');
        for (const [, value] of line.matchAll(/(?<![\w-])font-family:([^;}]+)/g)) if (!/var\(|inherit|Paperlogy|Josefin/.test(value)) hit('font');
        for (const _ of line.matchAll(/!important/g)) hit('important');
      } else {
        for (const _ of line.matchAll(/<select\b/g)) hit('dropdown');
        for (const _ of line.matchAll(/role="(?:alert)?dialog"(?!\])/g)) if (!file.endsWith('FocusDialog.tsx')) hit('rawDialog');
        for (const [, value] of line.matchAll(/borderRadius:\s*(['"`]?[^,}]+)/g)) {
          if (tooRound(value) || Number(value) > 6) hit('rounded');
        }
        for (const [, value] of line.matchAll(/fontFamily:\s*(['"`][^'"`]+)/g)) if (!/var\(|inherit|Paperlogy|Josefin/.test(value)) hit('font');
      }
    });
    if (css) for (const block of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/position:\s*sticky/.test(block[2])) continue;
      const background = block[2].match(/background(?:-color)?:([^;]+)/)?.[1] ?? 'transparent';
      if (!/transparent|none|rgba\(|\/\s*[\d.]+%?\s*\)/.test(background)) continue;
      const lead = block[1].length - block[1].trimStart().length;
      hits.push({ rule: 'stickyClear', key: block[1].trim().replace(/\s+/g, ' ').slice(0, 200), at: `${file}:${text.slice(0, block.index + lead).split('\n').length}` });
    }
  }
  return { hits, appLines };
}

function tally(hits) {
  const counts = {};
  for (const { rule, key } of hits) {
    counts[rule] ??= {};
    counts[rule][key] = (counts[rule][key] || 0) + 1;
  }
  return counts;
}

function findNew() {
  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const { hits, appLines } = scan();
  const problems = [];
  const counts = tally(hits);
  for (const [rule, keys] of Object.entries(counts)) {
    const total = Object.values(keys).reduce((sum, n) => sum + n, 0);
    const before = Object.values(baseline.hits[rule] || {}).reduce((sum, n) => sum + n, 0);
    // 기존 줄을 고쳐 쓴 것뿐이면(총 개수가 그대로면) 새 위반이 아니다.
    if (total <= before) continue;
    const added = hits.filter(hit => hit.rule === rule && keys[hit.key] > (baseline.hits[rule]?.[hit.key] || 0));
    problems.push({
      id: `${rule}:${total}`,
      text: `- ${RULES[rule]}\n  ${before}곳 → ${total}곳. 볼 곳: ${added.slice(0, 5).map(hit => hit.at).join(', ')}`,
    });
  }
  if (appLines > baseline.appLines + APP_GROWTH_ALLOWANCE) problems.push({
    id: `appSize:${Math.floor(appLines / 100)}`,
    text: `- src/App.tsx가 ${baseline.appLines}줄 → ${appLines}줄로 늘었다. 새 화면·창은 src/components/ 아래 새 파일로 만든다`,
  });
  return problems;
}

function runHook() {
  const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
  if (!existsSync(BASELINE)) return;
  const problems = findNew();
  const seenPath = join(tmpdir(), `apawthecaria-design-guard-${String(input.session_id || 'none').replace(/[^\w-]/g, '')}.json`);
  const seen = existsSync(seenPath) ? JSON.parse(readFileSync(seenPath, 'utf8')) : [];
  // 같은 문제는 한 세션에 한 번만 말한다.
  const fresh = problems.filter(problem => !seen.includes(problem.id));
  if (!fresh.length) return;
  writeFileSync(seenPath, JSON.stringify([...seen, ...fresh.map(problem => problem.id)]));
  const message = `디자인 규칙 검사: 플레이어가 전에 불편하다고 한 것이 새로 들어왔다.\n${fresh.map(problem => problem.text).join('\n')}\n`
    + '이번 작업에서 생긴 것이면 고친다. 플레이어가 직접 요청한 것이거나 이번 작업과 무관하면 그대로 두고 답변에 한 줄로 밝힌다. 기준선(design-baseline.json)은 플레이어가 동의했을 때만 갱신한다.';
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: message } }));
}

if (process.argv.includes('--update-baseline')) {
  const { hits, appLines } = scan();
  const counts = tally(hits);
  writeFileSync(BASELINE, `${JSON.stringify({ appLines, hits: counts }, null, 1)}\n`);
  for (const rule of Object.keys(RULES)) console.log(rule, hits.filter(hit => hit.rule === rule).length);
  console.log('App.tsx', appLines);
} else if (process.argv.includes('--check')) {
  const problems = findNew();
  console.log(problems.length ? problems.map(problem => problem.text).join('\n') : '새로 늘어난 위반 없음');
  process.exitCode = problems.length ? 1 : 0;
} else {
  // 검사기 자체의 오류로 작업을 막지는 않는다.
  try { runHook(); } catch (error) { console.error(`design-guard: ${error.message}`); process.exitCode = 1; }
}
