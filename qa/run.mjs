#!/usr/bin/env node
// 화면 검사: 앱을 실제 브라우저로 열어 장면마다 스크린샷을 찍고 글자 넘침·겹침 등을 잰다.
//   npm run qa:ui                         전체
//   npm run qa:ui -- --only=채집,진료      이름에 이 말이 들어간 장면만
//   npm run qa:ui -- --widths=375,1440    폭 지정 (기본 375, 1100, 1440, 2560)
//   npm run qa:ui -- --list               장면 목록
// 결과: qa/report/index.html (스크린샷 모음), qa/report/result.json
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { build, preview } from 'vite';
import { measure } from './measure.mjs';
import { scenes } from './scenes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const REPORT = join(HERE, 'report');
const OUT = join(ROOT, 'node_modules', '.cache', 'qa-ui');
const HEIGHTS = { 375: 812, 768: 1024, 1100: 800, 1440: 900, 1920: 1080, 2560: 1300, 3440: 1300 };
const DEFAULT_WIDTHS = [375, 1100, 1440, 2560];
const WORKERS = 10;

const arg = name => process.argv.find(item => item.startsWith(`--${name}=`))?.split('=')[1];
const only = arg('only')?.split(',');
const widths = (arg('widths')?.split(',') || DEFAULT_WIDTHS).map(Number);
const chosen = scenes.filter(scene => !only || only.some(word => scene.name.includes(word)));
if (process.argv.includes('--list')) { console.log(scenes.map(scene => scene.name).join('\n')); process.exit(0); }
if (!chosen.length) { console.error('맞는 장면이 없습니다. --list로 이름을 확인하세요.'); process.exit(2); }

const json = name => JSON.parse(readFileSync(join(HERE, 'states', `${name}.json`), 'utf8'));
const map = json('_map'), officialMap = JSON.stringify(json('_official-map'));

async function launch() {
  try { return await chromium.launch(); } catch { return chromium.launch({ channel: 'chrome' }); }
}

/** 브라우저마다 새 저장 공간을 쓰고, 글꼴 말고는 바깥으로 나가는 연결을 모두 막는다. */
async function openPage(browser, url, scene, width) {
  const context = await browser.newContext({ viewport: { width, height: HEIGHTS[width] || 900 }, locale: 'ko-KR', reducedMotion: 'reduce', hasTouch: width < 800 });
  await context.route(target => target.origin !== new URL(url).origin && !/^fonts\.(googleapis|gstatic)\.com$/.test(target.hostname), route => route.abort());
  let save = null;
  if (scene.state) { save = { ...json(scene.state), ...structuredClone(map) }; scene.change?.(save); }
  await context.addInitScript(([state, official]) => {
    if (!sessionStorage.getItem('qa')) {
      if (state) localStorage.setItem('apawthecaria_rpg_state', state);
      localStorage.setItem('apawthecaria.official-map.v1', official);
      sessionStorage.setItem('qa', '1');
    }
    // 카드가 매번 똑같이 나오도록 고정한다.
    let seed = 5;
    Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }, [save && JSON.stringify(save), officialMap]);
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !/ERR_|Failed to load|Firestore|WebChannel|Firebase/.test(message.text())) errors.push(message.text().slice(0, 200)); });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.locator('.station-app').first().waitFor({ timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  return { context, page, errors };
}

async function check(browser, url, scene, width) {
  const result = { scene: scene.name, width, problems: [], shots: [] };
  let opened;
  try {
    opened = await openPage(browser, url, scene, width);
    const { page } = opened;
    let step = 0;
    const look = async (note = '') => {
      await page.waitForTimeout(350);
      const file = `${scene.name.replace(/\s+/g, '-')}-${width}-${step += 1}.png`;
      // 창이 열려 있으면 보이는 화면만, 아니면 페이지 전체를 찍는다.
      const inDialog = await page.locator('[role=dialog]:visible, [role=alertdialog]:visible').count();
      await page.screenshot({ path: join(REPORT, file), fullPage: !inDialog, timeout: 30000 });
      result.shots.push({ file, note });
      for (const problem of await page.evaluate(measure, { keeps: scene.keeps })) {
        if (!result.problems.some(old => old.type === problem.type && old.where === problem.where && old.text === problem.text)) result.problems.push({ ...problem, shot: file });
      }
    };
    /** 창을 조금씩 내리며 다시 잰다. 고정된 머리글과 겹치는지, 판단 정보가 계속 보이는지 본다. */
    const scrollThrough = async note => {
      for (const part of [0.35, 0.7, 1]) {
        await page.evaluate(ratio => {
          const dialog = [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].filter(el => el.getClientRects().length).at(-1);
          const scrollers = dialog ? [dialog, ...dialog.querySelectorAll('*')].filter(el => el.scrollHeight > el.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(el).overflowY)) : [document.scrollingElement];
          const target = scrollers.sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
          if (target) target.scrollTop = (target.scrollHeight - target.clientHeight) * ratio;
        }, part);
        await look(`${note} · 아래로 ${Math.round(part * 100)}%`);
      }
    };
    await scene.go({ page, look, scrollThrough, width });
  } catch (error) {
    result.failed = error.message.split('\n')[0].slice(0, 200);
    await opened?.page.screenshot({ path: join(REPORT, `실패-${scene.name.replace(/\s+/g, '-')}-${width}.png`) }).catch(() => {});
  }
  for (const message of new Set(opened?.errors)) result.problems.push({ type: '오류', where: '콘솔', text: message, detail: '' });
  await opened?.context.close();
  return result;
}

const esc = value => String(value).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function writeReport(results) {
  writeFileSync(join(REPORT, 'result.json'), JSON.stringify(results, null, 1));
  const sections = chosen.map(scene => `<h2>${esc(scene.name)}</h2>${results.filter(r => r.scene === scene.name).map(r => `
    <h3>${r.width}px ${r.failed ? '· <b>열지 못함</b>' : `· 문제 ${r.problems.length}개`}</h3>
    ${r.failed ? `<p>${esc(r.failed)}</p>` : ''}
    <ul>${r.problems.map(p => `<li><b>${esc(p.type)}</b> ${esc(p.text)} <small>${esc(p.detail)} · ${esc(p.where)}</small></li>`).join('')}</ul>
    <div>${r.shots.map(s => `<figure><a href="${encodeURI(s.file)}"><img loading="lazy" src="${encodeURI(s.file)}"></a><figcaption>${esc(s.note)}</figcaption></figure>`).join('')}</div>`).join('')}`).join('');
  writeFileSync(join(REPORT, 'index.html'), `<!doctype html><meta charset="utf-8"><title>화면 검사</title><style>body{font:15px/1.6 sans-serif;margin:24px}div{display:flex;flex-wrap:wrap;gap:12px}figure{margin:0;width:320px}img{width:100%;max-height:420px;object-fit:cover;object-position:top;border:1px solid #999}small{color:#666}</style><h1>화면 검사</h1>${sections}`);
}

const started = Date.now();
rmSync(REPORT, { recursive: true, force: true });
mkdirSync(REPORT, { recursive: true });
await build({ root: ROOT, logLevel: 'error', build: { outDir: OUT, emptyOutDir: true } });
const server = await preview({ root: ROOT, logLevel: 'error', build: { outDir: OUT }, preview: { port: 0, host: '127.0.0.1' } });
const url = `http://127.0.0.1:${server.httpServer.address().port}/`;
const browser = await launch();
const jobs = chosen.flatMap(scene => widths.filter(width => !scene.widths || scene.widths(width)).map(width => [scene, width]));
const results = [];
await Promise.all(Array.from({ length: WORKERS }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) results.push(await check(browser, url, ...job));
}));
await browser.close();
await server.close();
const order = result => chosen.findIndex(scene => scene.name === result.scene) * 10000 + result.width;
results.sort((a, b) => order(a) - order(b));
writeReport(results);

const total = results.reduce((sum, r) => sum + r.problems.length, 0), failed = results.filter(r => r.failed);
for (const r of results) {
  const counts = Object.entries(Object.groupBy(r.problems, p => p.type)).map(([type, list]) => `${type} ${list.length}`).join(', ');
  console.log(`${r.failed ? '✗' : r.problems.length ? '!' : '✓'} ${r.scene} ${r.width}px ${r.failed ? `열지 못함: ${r.failed}` : counts}`);
}
console.log(`\n장면 ${chosen.length}개, 화면 ${results.length}개, 문제 ${total}개, 열지 못한 화면 ${failed.length}개 (${Math.round((Date.now() - started) / 1000)}초)\nqa/report/index.html 을 열어 스크린샷을 직접 확인하세요.`);
process.exit(total || failed.length ? 1 : 0);
