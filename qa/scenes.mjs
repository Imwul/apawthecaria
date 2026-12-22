// 검사할 장면 목록. 플레이어가 새 문제를 지적하면 그 상태를 여기에 추가한다.
// state: qa/states의 저장 파일 · change: 저장 내용을 장면에 맞게 조금 바꿈
// keeps: 창이 열려 있는 동안 계속 보여야 하는 판단 정보 · widths: 이 장면을 검사할 폭
const DIALOG = '[role=dialog]:visible, [role=alertdialog]:visible';
const clearPending = state => {
  for (const key of ['pendingBarter', 'pendingForaging', 'pendingEncounter', 'pendingManualEffect']) state[key] = null;
  state.manualEffectQueue = []; state.workflowDrafts = {};
};
const button = (page, name) => page.getByRole('button', { name });
const press = async locator => { await locator.first().scrollIntoViewIfNeeded(); await locator.first().click(); };
const goTab = async (page, id) => {
  const tab = page.locator(`.journal-tab--${id}`).first();
  if (!await tab.isVisible()) await press(page.getByText(/기록 더\s*보기/).first());
  await tab.click();
};
const openForaging = async page => {
  if (!await button(page, /채집하기/).count()) await press(button(page, /약효 조사/));
  await press(button(page, /채집하기/));
  await page.locator('.forage-discovery-surface').waitFor();
};
/** 열린 창에 답하며 다음 창으로 넘어간다. 창마다 찍고 잰다. */
const answerAll = async ({ page, look }, note, limit = 8) => {
  for (let i = 0; i < limit; i += 1) {
    await page.waitForTimeout(400);
    if (!await page.locator(DIALOG).count()) return;
    await look(`${note} ${i + 1}번째 창`);
    const dialog = page.locator(DIALOG).last(), next = dialog.locator('.app-dialog__primary');
    const options = dialog.locator('.encounter-choice-button:not([disabled]), .controlled-prompt__option-choice:not([disabled]), .controlled-prompt__search-option:not([disabled])');
    const input = dialog.locator('input[type=text], textarea');
    if (await input.count() && !await input.first().inputValue()) await input.first().fill('새 이름');
    if (await next.count() && !await next.isEnabled() && await options.count()) await options.first().click();
    await (await next.count() ? next : dialog.locator('button').last()).click();
  }
};
const LONG = '아주 멀리서 온 이름이 무척 긴 늙은 두더지 약제사 할아버지 바르톨로메우스';
const tab = (id, name, extra = {}) => ({ name: `탭 ${name}`, state: 'clinic', ...extra, async go({ page, look }) { await goTab(page, id); await look(name); } });

export const scenes = [
  tab('play', '진행'), tab('map', '지도'), tab('bio', '약제사'), tab('reagents', '영약재'), tab('almanack', '규칙'), tab('journals', '일지'),
  tab('ailments', '질환 사전'), tab('patientArchive', '진료 기록'), tab('livingArchive', '발견과 기억'),
  { name: '긴 이름과 가득 찬 가방', state: 'clinic', change(state) {
    state.bio.name = LONG;
    for (const patient of state.patients) patient.name = LONG;
    const parts = state.bag.filter(item => item.type === 'reagent');
    state.bag = [...state.bag, ...Array.from({ length: 4 }, (_, n) => parts.map(item => ({ ...structuredClone(item), id: `${item.id}-${n}` }))).flat()];
    state.trinkets = Array.from({ length: 18 }, (_, i) => `길에서 주운 이름이 긴 장신구 ${i + 1}`);
  }, async go({ page, look }) { await look('진행'); await goTab(page, 'bio'); await look('약제사'); } },
  { name: '빈 기록', state: 'clinic', change(state) { state.bag = []; state.trinkets = []; state.journals = []; },
    async go({ page, look }) { await look('진행'); for (const id of ['bio', 'journals']) { await goTab(page, id); await look(id); } } },
  { name: '기록 설정 메뉴', state: 'clinic', async go({ page, look }) { await page.locator('details.adventure-settings > summary').click(); await look('열림'); } },
  { name: '규칙 서랍', state: 'clinic', async go({ page, look, scrollThrough }) { await press(page.getByText(/이 단계의 규칙/)); await page.locator('.rulebook-drawer').waitFor(); await look('열림'); await scrollThrough('규칙'); } },

  { name: '새 약제사', async go({ page, look }) {
    const start = button(page, /새 약제사|시작/); await look('첫 화면');
    if (await start.count()) await start.first().click();
    await look('만들기'); await press(button(page, '표에서 고르기')); await look('표에서 고르기');
  } },
  { name: '여정 준비', state: 'journey-start', async go({ look }) { await look('진행'); } },
  { name: '이동', state: 'travel', change: clearPending, async go({ look }) { await look('진행'); } },

  { name: '채집 창', state: 'clinic', keeps: { '필요한 약효': '[role=dialog] .needed-effects' }, async go({ page, look, scrollThrough }) {
    await openForaging(page); await look('열림'); await scrollThrough('채집'); } },
  { name: '채집 부위 선택', state: 'clinic', keeps: { '필요한 약효': '.app-dialog--multi-select .needed-effects' }, async go({ page, look, scrollThrough }) {
    await openForaging(page); await press(page.getByRole('button', { name: '부위 선택', exact: true }));
    await page.locator('.app-dialog--multi-select').waitFor(); await look('부위 선택'); await scrollThrough('부위 선택'); } },

  { name: '새 환자', state: 'clinic', change(state) { clearPending(state); state.activePatientId = null; state.activeAilment = null; state.patients = []; }, async go(ctx) {
    await ctx.look('환자를 만나기 전');
    await press(ctx.page.locator('#patient-clinic-panel').getByRole('button').filter({ hasText: /환자|진료|뽑/ }).last());
    await answerAll(ctx, '환자'); await ctx.look('환자를 만난 뒤'); } },
  { name: '조제', state: 'clinic', async go({ page, look }) { await press(button(page, /가방 확인/)); await look('조제'); } },
  { name: '약재 대체', state: 'clinic', keeps: { '필요한 약효': '[role=dialog] .needed-effects' }, async go(ctx) {
    await press(button(ctx.page, /가방 확인/)); const start = ctx.page.getByText('탐색 조건 정하기').first();
    await start.evaluate(el => { for (let node = el; node; node = node.parentElement) if (node.tagName === 'DETAILS') node.open = true; });
    await ctx.look('열기 전'); await press(start); await answerAll(ctx, '대체'); await ctx.look('정한 뒤'); } },
  { name: '진행 중인 거래', state: 'barter', async go({ page, look }) { await look('열기 전'); await press(button(page, /거래 이어가기/)); await look('거래 이어가기를 누른 뒤'); } },
  { name: '조우 결과', state: 'follow-up', async go({ page, look, scrollThrough }) {
    if (!await page.locator(DIALOG).count()) { await look('창 열기 전'); await press(button(page, /보류한 직접 판정/)); await page.locator(DIALOG).first().waitFor(); }
    await look('열림'); await scrollThrough('결과'); } },
  { name: '야생에서 다음 길', state: 'barrow', change: clearPending, async go({ look }) { await look('진행'); } },

  { name: '장신구 이름', state: 'journey-start', widths: width => width >= 1100, change(state) { state.trinkets = ['치료 보상 장신구']; }, async go({ page, look, scrollThrough }) {
    await press(button(page, '어떤 물건?')); await look('카드'); await press(button(page, '표에서 고르기')); await look('표'); await scrollThrough('장신구'); } },
  { name: '여정 결말', state: 'travel', change(state) {
    clearPending(state); const id = state.journey.destinationId, place = state.customMapLocations.find(item => item.id === id);
    Object.assign(state, { currentMapLocationId: id, currentLocationName: place.label, currentRegion: place.region, currentLocationType: place.kind === 'city' ? 'City' : 'Settlement', needsLocalHelpBeforeMove: false, calendarDays: 9 });
  }, async go(ctx) { await ctx.look('도착'); await press(ctx.page.locator('#journey-ending-panel button.btn-cozy-primary')); await answerAll(ctx, '결말', 12); await ctx.look('결말 뒤'); } },
  { name: '휴식기', state: 'downtime', async go({ page, look }) {
    await look('활동 목록'); const tabs = page.locator('.nav-tab-btn:visible');
    for (let i = 1; i < await tabs.count(); i += 1) { const name = await tabs.nth(i).innerText(); if (!await tabs.nth(i).isEnabled()) continue; await tabs.nth(i).click(); await look(name); } } },
  ...['일반 진료', '재고 보충', '자기 계발', '숲 탐험하기', '동료들과 재회하기', '친구들과 휴식하기', '도움의 손길'].map(name => ({
    name: `휴식기 ${name}`, state: 'downtime', async go({ page, look }) { await page.locator('.downtime-activity-card').filter({ hasText: name }).first().click({ position: { x: 60, y: 20 } }); await look(name); } })),
];
