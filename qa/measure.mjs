// 브라우저 안에서 실행되는 검사. 화면에 실제로 보이는 글자만 본다.
// 문제마다 { type, where, text, detail, box }를 돌려준다.
export function measure({ keeps }) {
  const problems = [];
  const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
  const vw = document.documentElement.clientWidth * zoom, vh = innerHeight;
  const dialogs = [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].filter(el => el.getClientRects().length);
  const root = dialogs.at(-1) || document.querySelector('.station-app') || document.body;
  const label = el => {
    const parts = [];
    for (let node = el; node && node !== document.body && parts.length < 3; node = node.parentElement) {
      const name = node.id && !/^[:«_]/.test(node.id) ? `#${node.id}` : [...node.classList].slice(0, 2).map(c => `.${c}`).join('');
      if (name) parts.unshift(name);
    }
    return parts.join(' ') || el.tagName.toLowerCase();
  };
  const add = (type, el, text, detail, r) => problems.push({ type, where: label(el), text: text.trim().replace(/\s+/g, ' ').slice(0, 60), detail,
    box: r && { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.right - r.left), h: Math.round(r.bottom - r.top) } });
  const styles = new Map();
  const css = el => { if (!styles.has(el)) styles.set(el, getComputedStyle(el)); return styles.get(el); };
  // rgb(…)는 불투명, rgba(…)와 color(… / a)는 마지막 값이 투명도다.
  const alpha = color => color === 'transparent' ? 0 : Number(color.match(/^rgba\(.*,\s*([\d.]+)\)$/)?.[1] ?? color.match(/\/\s*([\d.]+)\)$/)?.[1] ?? 1);
  const painted = el => alpha(css(el).backgroundColor) > 0.95 || css(el).backgroundImage.includes('url(');
  const bordered = el => ['Top', 'Right', 'Bottom', 'Left'].filter(s => parseFloat(css(el)[`border${s}Width`]) > 0 && css(el)[`border${s}Style`] !== 'none' && alpha(css(el)[`border${s}Color`]) > 0.1).length >= 3;
  const isBox = el => bordered(el) || painted(el);
  const shown = el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const srOnly = el => { const r = el.getBoundingClientRect(); return r.width <= 2 || r.height <= 2 || css(el).clipPath !== 'none' || css(el).clip !== 'auto'; };

  // 글자 조각과 그 글자가 담긴 칸
  const texts = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement;
    if (!node.data.trim() || !el || ['SCRIPT', 'STYLE', 'OPTION', 'TITLE'].includes(el.tagName) || el.closest('svg') || !shown(el) || srOnly(el)) continue;
    const range = document.createRange(); range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1);
    if (rects.length) texts.push({ node, el, text: node.data, rects });
  }

  const seen = new Set();
  const once = (key, run) => { if (!seen.has(key)) { seen.add(key); run(); } };
  for (const item of texts) {
    const right = Math.max(...item.rects.map(r => r.right)), left = Math.min(...item.rects.map(r => r.left));
    const top = Math.min(...item.rects.map(r => r.top)), bottom = Math.max(...item.rects.map(r => r.bottom));
    const whole = { left, right, top, bottom };
    let scrolls = false;
    for (let el = item.el; el && el !== root.parentElement; el = el.parentElement) {
      const c = css(el), r = el.getBoundingClientRect();
      if (c.position === 'fixed' && el !== root) break;
      if (r.width && c.display !== 'inline' && c.display !== 'contents') {
        const over = Math.max(right - r.right, r.left - left);
        const overY = Math.max(bottom - r.bottom, r.top - top);
        const clipX = /hidden|clip/.test(c.overflowX), clipY = /hidden|clip/.test(c.overflowY);
        if (clipX && over > 2 && c.textOverflow !== 'ellipsis') { once(`cut${label(el)}${item.text}`, () => add('잘림', el, item.text, `${Math.round(over)}px 가려짐`, whole)); break; }
        if (clipY && overY > 5 && c.webkitLineClamp === 'none') { once(`cut${label(el)}${item.text}`, () => add('잘림', el, item.text, `세로 ${Math.round(overY)}px 가려짐`, whole)); break; }
        if (/auto|scroll/.test(c.overflowX)) scrolls = true;
        if (!scrolls && isBox(el) && over > 2) { once(`out${label(el)}${item.text}`, () => add('칸 밖', el, item.text, `${Math.round(over)}px 넘침`, whole)); break; }
        if (scrolls || /auto|scroll/.test(c.overflowY)) break;
      }
    }
    const off = Math.max(right - vw, -left);
    if (!scrolls && off > 2) once(`page${item.text}`, () => add('화면 밖', item.el, item.text, `${Math.round(off)}px 넘침`, whole));
  }

  // 입력칸 안내 문구가 칸보다 길어 끝이 잘리는 경우
  const pen = document.createElement('canvas').getContext('2d');
  for (const el of root.querySelectorAll('input[placeholder]')) {
    if (!shown(el) || el.value) continue;
    const c = css(el); pen.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
    const over = pen.measureText(el.placeholder).width - (el.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight));
    if (over > 2) add('잘림', el, el.placeholder, `안내 문구 ${Math.round(over)}px 가려짐`, el.getBoundingClientRect());
  }

  // 쪼개짐: 칸이 좁아 짧은 낱말이 두 줄로 갈라지거나 글자가 세로로 서는 경우
  for (const item of texts) {
    const words = item.text.trim(), lines = new Set(item.rects.map(r => Math.round(r.top))).size;
    if (lines < 2) continue;
    const upright = lines >= 3 && words.length / lines < 3, split = words.length <= 6 && !/\s/.test(words);
    if (upright || split) once(`split${label(item.el)}${words}`, () => add('쪼개짐', item.el, words, `${words.length}글자가 ${lines}줄`, item.rects[0]));
  }

  // 겹침: 두 글자가 같은 자리에 있고, 위의 것이 아래 것을 가리지도 않는 경우
  const inView = [];
  for (const item of texts) for (const r of item.rects) if (r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw) inView.push({ ...item, r });
  inView.sort((a, b) => a.r.top - b.r.top);
  for (let i = 0; i < inView.length; i += 1) for (let j = i + 1; j < inView.length; j += 1) {
    const a = inView[i], b = inView[j];
    if (b.r.top > a.r.bottom) break;
    if (a.node === b.node) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
    const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    // 줄 높이 때문에 글자 상자끼리 살짝 닿는 것은 겹침이 아니다.
    if (w < 4 || h < Math.min(a.r.height, b.r.height) * 0.35) continue;
    const x = Math.max(a.r.left, b.r.left) + w / 2, y = Math.max(a.r.top, b.r.top) + h / 2;
    const stack = document.elementsFromPoint(x, y);
    const ia = stack.indexOf(a.el), ib = stack.indexOf(b.el);
    if (ia < 0 || ib < 0) continue;
    const upper = Math.min(ia, ib), lower = Math.max(ia, ib);
    if (stack.slice(upper, lower).some(el => !el.contains(stack[lower]) && painted(el))) continue;
    once(`lap${a.text}${b.text}`, () => add('겹침', stack[upper], `${a.text.trim().slice(0, 28)} ↔ ${b.text.trim().slice(0, 28)}`, `${Math.round(w)}×${Math.round(h)}px`, a.r));
  }

  // 붙음: 테두리가 있는 태그와 바로 옆 글자 사이에 틈이 없는 경우
  for (const el of root.querySelectorAll('.rule-tag, .part-chip, .part-method')) {
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    for (const item of texts) {
      if (el.contains(item.el) || !el.parentElement?.parentElement?.contains(item.el)) continue;
      const near = item.rects.find(t => t.top < r.bottom - 4 && t.bottom > r.top + 4 && ((t.left >= r.right - 1 && t.left - r.right < 3) || (r.left >= t.right - 1 && r.left - t.right < 3)));
      if (near) once(`touch${label(el)}`, () => add('붙음', el, `${el.textContent.trim()} | ${item.text}`, '간격 3px 미만', r));
    }
  }

  // 쏠림: 버튼과 태그 안 한 줄 글자가 가운데에서 벗어난 경우
  for (const el of root.querySelectorAll('button, .rule-tag__value')) {
    const inside = texts.filter(item => el.contains(item.el));
    if (inside.length !== 1 || inside[0].rects.length !== 1 || !isBox(el)) continue;
    const r = el.getBoundingClientRect(), t = inside[0].rects[0];
    const off = (t.top + t.bottom) / 2 - (r.top + r.bottom) / 2;
    if (Math.abs(off) > 3 * zoom && r.height < 90) once(`off${label(el)}`, () => add('쏠림', el, inside[0].text, `${off > 0 ? '아래' : '위'}로 ${Math.abs(off).toFixed(1)}px`, r));
  }

  // 곁에 남아야 하는 판단 정보가 지금 화면에서 실제로 보이는가
  for (const [name, selector] of Object.entries(dialogs.length && keeps || {})) {
    const visible = [...document.querySelectorAll(selector)].some(el => {
      if (!shown(el)) return false;
      const r = el.getBoundingClientRect();
      const x = (Math.max(r.left, 0) + Math.min(r.right, vw)) / 2, y = (Math.max(r.top, 0) + Math.min(r.bottom, vh)) / 2;
      if (r.bottom <= 0 || r.top >= vh || !r.width) return false;
      const hit = document.elementFromPoint(x, y);
      return Boolean(hit && (el.contains(hit) || hit.contains(el) && !hit.matches('[class*=backdrop]')));
    });
    if (!visible) problems.push({ type: '판단 정보 없음', where: dialogs.length ? label(root) : '화면', text: name, detail: '이 순간 화면에서 보이지 않음' });
  }
  return problems;
}
