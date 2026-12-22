// scenes.mjs의 장면은 Playwright로 쓰여 있다. 같은 장면을 사람이 보는 창에서도 열 수 있도록
// 장면이 쓰는 기능만 같은 이름으로 흉내 낸다. 없는 기능을 쓰면 오류가 화면에 표시된다.
const TIMEOUT = 9000;
const sleep = ms => new Promise(done => setTimeout(done, ms));
const clean = text => (text || '').replace(/\s+/g, ' ').trim();
const matches = (text, want, exact) => want instanceof RegExp ? want.test(clean(text))
  : exact ? clean(text) === clean(want) : clean(text).toLowerCase().includes(clean(want).toLowerCase());
const visible = el => el.getClientRects().length > 0 && el.ownerDocument.defaultView.getComputedStyle(el).visibility !== 'hidden';
const ROLES = { button: 'button, [role=button], input[type=button], input[type=submit]' };

function css(root, selector) {
  if (!selector.includes(':visible')) return [...root.querySelectorAll(selector)];
  return [...root.querySelectorAll(selector.replaceAll(':visible', ''))].filter(visible);
}
function byText(root, want, exact) {
  const hit = el => !/^(SCRIPT|STYLE)$/.test(el.tagName) && matches(el.textContent, want, exact);
  return [...root.querySelectorAll('*')].filter(el => hit(el) && ![...el.children].some(hit));
}

function locator(find) {
  const one = async () => {
    for (const end = Date.now() + TIMEOUT; Date.now() < end; await sleep(80)) { const el = find()[0]; if (el) return el; }
    throw new Error('이 장면에서 눌러야 할 곳을 찾지 못했습니다.');
  };
  const inside = pick => locator(() => [...new Set(find().flatMap(pick))]);
  return {
    first: () => locator(() => find().slice(0, 1)),
    last: () => locator(() => find().slice(-1)),
    nth: n => locator(() => find().slice(n, n + 1)),
    count: async () => find().length,
    filter: ({ hasText }) => locator(() => find().filter(el => matches(el.textContent, hasText))),
    locator: selector => inside(el => css(el, selector)),
    getByText: (want, { exact } = {}) => inside(el => byText(el, want, exact)),
    getByRole: (role, { name, exact } = {}) => inside(el => css(el, ROLES[role] || `[role=${role}]`).filter(item =>
      visible(item) && (name === undefined || matches(item.getAttribute('aria-label') || item.textContent, name, exact)))),
    isVisible: async () => { const el = find()[0]; return Boolean(el && visible(el)); },
    isEnabled: async () => !(await one()).disabled,
    innerText: async () => (await one()).innerText,
    inputValue: async () => (await one()).value,
    evaluate: async (fn, value) => fn(await one(), value),
    scrollIntoViewIfNeeded: async () => (await one()).scrollIntoView({ block: 'center' }),
    waitFor: async () => { for (const end = Date.now() + TIMEOUT; Date.now() < end; await sleep(80)) if (find().some(visible)) return; throw new Error('기다리던 창이 열리지 않았습니다.'); },
    async click() {
      for (const end = Date.now() + TIMEOUT; Date.now() < end; await sleep(80)) { const el = find()[0]; if (el && visible(el) && !el.disabled) { el.click(); return; } }
      throw new Error('이 장면에서 눌러야 할 버튼이 없거나 꺼져 있습니다.');
    },
    async fill(value) {
      const el = await one(), view = el.ownerDocument.defaultView;
      const proto = el.tagName === 'TEXTAREA' ? view.HTMLTextAreaElement : view.HTMLInputElement;
      Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, value);
      el.dispatchEvent(new view.Event('input', { bubbles: true }));
    },
  };
}

export function framePage(frame) {
  const root = locator(() => [frame.contentDocument].filter(Boolean));
  return { locator: root.locator, getByText: root.getByText, getByRole: root.getByRole, waitForTimeout: sleep };
}
