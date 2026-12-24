// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const appSource = readFileSync(fileURLToPath(new URL('./App.tsx', import.meta.url)), 'utf8');
const roadCss = readFileSync(fileURLToPath(new URL('./road.css', import.meta.url)), 'utf8');
// Keep the same cascade order as main.tsx when checking responsive overrides.
const cssSource = readFileSync(fileURLToPath(new URL('./index.css', import.meta.url)), 'utf8') + readFileSync(fileURLToPath(new URL('./feature-layout.css', import.meta.url)), 'utf8') + readFileSync(fileURLToPath(new URL('./workspace.css', import.meta.url)), 'utf8') + readFileSync(fileURLToPath(new URL('./cottage.css', import.meta.url)), 'utf8');
const clinicSource = readFileSync(fileURLToPath(new URL('./components/PatientClinic.tsx', import.meta.url)), 'utf8');
const careCss = readFileSync(fileURLToPath(new URL('./patient-care.css', import.meta.url)), 'utf8');
const restCss = readFileSync(fileURLToPath(new URL('./rest-season.css', import.meta.url)), 'utf8');
const foragingCss = readFileSync(fileURLToPath(new URL('./foraging-scene.css', import.meta.url)), 'utf8');

describe('mobile layout regression guards', () => {
  it('never hides save feedback and wraps long cloud/error states outside the title lane', () => {
    const rules = [...cssSource.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const hiddenSaveRules = rules.filter(([, selector, declarations]) =>
      selector.includes('.save-state') && /display\s*:\s*none\b/.test(declarations));
    expect(hiddenSaveRules).toEqual([]);
    expect(cssSource).toMatch(/\.journal-header \.journal-header__utilities\s*\{[^}]*position:\s*static;[^}]*flex-wrap:\s*wrap;/);
    expect(cssSource).toMatch(/\.journal-header \.save-state\s*\{[^}]*white-space:\s*normal;[^}]*overflow-wrap:\s*anywhere;/);
    expect(cssSource).toMatch(/\.journal-header \.save-state\s*\{[^}]*flex-basis:\s*auto;/);
    expect(appSource).toContain("saveStatus === 'error' || localSaveUnavailable ? 'error' : saveStatus");
    expect(appSource).toContain("role={saveStatus === 'error' || localSaveUnavailable ? 'alert' : 'status'}");
  });

  it('stops above the bottom tabs whenever something is brought into view on a phone', () => {
    const tabs = cssSource.match(/body\s*\{\s*padding-bottom:\s*(calc\([^;]+\));/)![1];
    expect(cssSource).toMatch(new RegExp(`html\\s*\\{\\s*scroll-padding-bottom:\\s*${tabs.replace(/[()+]/g, '\\$&')};`));
  });

  it('lets a small map grow with the note about a place instead of covering its buttons', () => {
    const fixed = [...cssSource.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector, declarations]) => /\.paper-map--companion\s*$/.test(selector.trim()) && /height/.test(declarations));
    expect(fixed).toEqual([]);
  });

  it('gives the map buttons and the note about a place room of their own instead of laying them over places', () => {
    const rules = [...cssSource.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const laidOver = rules.filter(([, selector, declarations]) =>
      /\.paper-map__(?:tools|controls|sheet)\s*$/.test(selector.trim()) && /position:\s*absolute/.test(declarations));
    expect(laidOver.map(([, selector]) => selector.trim())).toEqual([]);
  });

  it('keeps the large map and the buttons under it on one phone screen, so 현재 shows the place it goes to', () => {
    const phone = cssSource.match(/@media \(max-width: 760px\) \{\s*\.paper-map > \.paper-map__tools[\s\S]*?\n\}/)![0];
    const height = phone.match(/\.paper-map__viewport \{ max-height: calc\((\d+) \* var\(--dvh\)\); \}/);
    expect(Number(height?.[1])).toBeGreaterThan(0);
    expect(Number(height?.[1])).toBeLessThanOrEqual(55);
  });

  it('gives every outlined box a fill, so the paper grain never runs behind its words', () => {
    const rules = [...cssSource.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const unfilled = ['.sheet-box', '.sheet-calendar', '.sheet-familiar', '.sheet-guild', '.inventory-ledger-scroll'].filter(box =>
      !rules.some(([, selector, declarations]) => selector.trim() === box && /background:\s*var\(--/.test(declarations)));
    expect(unfilled).toEqual([]);
    // The two bag tables start on the same line.
    expect(cssSource).not.toMatch(/\+ div:has\(> \.inventory-ledger-scroll\) \{[^}]*padding(?:-inline)?: /);
  });

  it('lays out 직접 고치기 by the width of its own box, never by the width of the window', () => {
    const plain = cssSource.replace(/\/\*[\s\S]*?\*\//g, '');
    const inMedia = [...plain.matchAll(/@media[^{]*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)].map(([, body]) => body).join('\n');
    expect(inMedia).not.toMatch(/\.bio-manual-/);
    const rules = [...plain.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector]) => selector.includes('.bio-manual-'));
    expect(rules.length).toBeGreaterThan(0);
    // A column that may not shrink below a fixed width pushes the button after it out of the box.
    expect(rules.filter(([, , declarations]) => /minmax\((?!0,)/.test(declarations)).map(([, selector]) => selector.trim())).toEqual([]);
    const section = appSource.slice(appSource.indexOf('className="bio-manual-adjustments__grid"'), appSource.indexOf('Long-running records are reference material'));
    expect(section.match(/<form /g)).toHaveLength(7);
    expect(section).not.toMatch(/style=\{\{[^}]*width:/);
  });

  it('shows every row of the bag on the page itself, without a small scrolling box that cuts rows in half', () => {
    const boxes = [...appSource.matchAll(/<div className="inventory-ledger-scroll"([^>]*)>/g)].map(([, rest]) => rest.trim());
    expect(boxes).toEqual(['', '']);
    const rules = [...cssSource.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector]) => selector.trim().endsWith('.inventory-ledger-scroll'));
    expect(rules.length).toBeGreaterThan(0);
    expect(rules.filter(([, , declarations]) => /max-height|overflow-y|scrollbar-gutter/.test(declarations))).toEqual([]);
    // A long bag must not stretch the box beside it and pull its parts to the two ends.
    expect(cssSource).toMatch(/\.grid-bio-middle \{[^}]*align-items: start;/);
    const beside = appSource.slice(appSource.indexOf('{/* Journey & Calendar */}'));
    expect(beside.slice(0, beside.indexOf('>') + 1)).not.toContain('space-between');
  });

  it('allows multi-option ailment requirements to wrap inside the document gutter', () => {
    expect(appSource).toContain('className="tag-choice-group"');
    expect(appSource).toContain('className="ailment-card__outcomes"');
    expect(cssSource).toMatch(/\.tag-choice-group\s*\{[\s\S]*?flex-wrap:\s*wrap;[\s\S]*?max-width:\s*100%;/);
    expect(cssSource).toMatch(/\.ailment-card__outcomes\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s*!important;/);
  });

  it('caps responsive grid minimums at their container width', () => {
    expect(appSource).not.toMatch(/repeat\(auto-(?:fit|fill),\s*minmax\(\d+px/);
    expect(appSource).toContain('minmax(min(220px, 100%), 1fr)');
  });

  it('lets profile actions wrap below the heading on mobile', () => {
    expect(appSource).toContain('className="bio-page-header"');
    expect(cssSource).toMatch(/\.bio-page-actions\s*\{[\s\S]*?flex-wrap:\s*wrap/);
    expect(cssSource).toMatch(/\.bio-page-header\s*\{[\s\S]*?flex-direction:\s*column/);
  });

  it('reflows a choice between two cards', () => {
    // Searches and the road lay their two cards out with the same part.
    expect(foragingCss).toMatch(/\.foraging-scene__pick\s*\{[^}]*flex-wrap:\s*wrap/);
    expect(roadCss).toMatch(/\.road-scene__pick > button\s*\{[^}]*min-width:\s*0/);
  });

  it('keeps research then preparation in coherent DOM and keyboard order', () => {
    expect(appSource).toContain('id="route-planning-panel"');
    // The clinic is laid out in the order it is written; PatientClinic.test covers that order.
    expect(clinicSource).toContain('id="treatment-workspace"');
    expect(clinicSource).toContain('id="patient-acquisition-panel"');
    expect(careCss).not.toMatch(/(^|[\s;{])order:|row-reverse|column-reverse/);
  });

  it('keeps the five tabs directly visible on narrow screens', () => {
    const rules = [...cssSource.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    expect(rules.filter(([, selector, declarations]) => selector.includes('.direct-navigation') && /display\s*:\s*none\b/.test(declarations))).toEqual([]);
    expect([...cssSource.matchAll(/\.direct-navigation__main\s*\{[^}]*repeat\((\d)/g)].map(([, columns]) => columns)).toEqual(['5', '5']);
  });

  it('shows one page of play at a time', () => {
    const work = appSource.slice(appSource.indexOf('id="play-folio-work"'));
    for (const scene of ['barrow', 'journey-over', 'left-off', 'archive', 'ending', 'start', 'road', 'rest', 'clinic']) {
      expect(work.split(`{scene === '${scene}' && `), scene).toHaveLength(2);
    }
  });

  it('keeps readable controls, semantic copy, and visible keyboard focus', () => {
    expect(cssSource).toMatch(/\.main-content-panel :is\(button,input,select,textarea\)[^}]*font-size:\s*16px\s*!important/);
    expect(cssSource).toMatch(/\.main-content-panel :is\(p,li,dt,dd,label,td,th\)[^}]*font-size:\s*max\(1rem,1em\)/);
    expect(cssSource).toMatch(/body\s*\{[^}]*font:\s*18px\/1\.65/);
    expect(cssSource).toMatch(/:focus-visible\s*\{[^}]*outline:\s*3px solid/);
    expect(cssSource).toContain('@media(prefers-reduced-motion:reduce)');
  });

  it('keeps what the choice is weighed against in sight on a phone, on opaque paper, with controls a thumb can reach', () => {
    const phone = careCss.slice(careCss.indexOf('@media (max-width: 760px)'));
    for (const rules of [careCss.split('@media')[0].match(/\.clinic__status\s*\{([^}]*)\}/)?.[1] || '', phone.match(/\.encounter-scene__pinned\s*\{([^}]*)\}/)?.[1] || '']) {
      expect(rules).toContain('position: sticky');
      expect(rules).toContain('background: var(--paper-light)');
    }
    // Pulled up only towards the line below it; alone, two lines of facts would stick out of their paper.
    for (const [, selector] of phone.matchAll(/([^{}]*__facts)\s*\{\s*margin-bottom:\s*-/g)) expect(selector).toContain(':has(.encounter-scene__pinned)');
    expect(phone).toMatch(/\.clinic__who\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/);
    expect(careCss).toMatch(/\.clinic__act > button\s*\{\s*min-height:\s*48px/);
    expect(careCss).not.toContain('!important');
    expect(cssSource).toMatch(/\.trinket-spend-button\s*\{[\s\S]*?min-width:\s*44px[\s\S]*?min-height:\s*44px/);
  });

  it('keeps Character context and the way back to the rest in one progression flow', () => {
    expect(appSource).toContain('className="character-continuity__footer"');
    expect(appSource).toContain('도구 {bagToolCount} · 영약재/수집물 {bagReagentCount}');
    expect(appSource).toContain('onGoToDowntime={');
    expect(appSource).toContain("!state.bio.name.trim() && <CharacterCreationWizard");
  });

  it('puts the rest and the market in one column on a phone, with presses big enough for a paw', () => {
    expect(restCss).toMatch(/\.trade-rows\s*\{[^}]*minmax\(min\(100%/);
    expect(restCss).not.toContain('!important');
  });

  it('puts the road page in one column on a phone and beside the map only where both fit', () => {
    expect(cssSource).toMatch(/html,\s*body\s*\{[\s\S]*?overflow-x:\s*clip/);
    const [phone, wide] = roadCss.split('@media (min-width: 1000px)');
    expect(phone).toMatch(/\.road__spread\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\);/);
    expect(wide).toMatch(/\.road__spread\s*\{[^}]*minmax\(0, 1\.15fr\) minmax\(0, 1fr\)/);
    // Map markers must not rise over the fixed lines above and below them.
    expect(phone).toMatch(/\.road__map\s*\{[^}]*isolation:\s*isolate/);
    expect(roadCss).not.toMatch(/!important|(^|[\s;{])order:/);
  });

  it('keeps forage context, result feedback, and inventory actions usable on mobile', () => {
    expect(appSource).toContain('className="inventory-delete-button"');
    expect(appSource).toContain('className="inventory-bandolier-button"');
    // Columns only where they fit: one below the narrowest column, never wider than the screen.
    for (const selector of ['.foraging-scene__finds', '.forage-places .choice-list__options']) {
      expect(foragingCss).toContain(selector);
      expect(foragingCss.slice(foragingCss.indexOf(`${selector} {`)).split('}')[0]).toMatch(/minmax\(min\(100%, \d+px\), 1fr\)/);
    }
    expect(foragingCss).toMatch(/\.foraging-scene__more\s*\{[^}]*min-height:\s*44px/);
    expect(cssSource).toMatch(/\.inventory-delete-button\s*\{[\s\S]*?min-width:\s*44px;[\s\S]*?min-height:\s*44px/);
    expect(cssSource).toMatch(/\.inventory-ledger-scroll tr\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\) auto auto/);
    expect(cssSource).toMatch(/\.inventory-bandolier-button\s*\{[\s\S]*?min-height:\s*44px/);
  });

  it('gives a scene with a long list the wide sheet in columns, and leaves short scenes as they are', () => {
    const encounterCss = readFileSync(new URL('./encounter-scene.css', import.meta.url), 'utf8');
    expect(encounterCss).toMatch(/\.encounter-dialog\.encounter-scene \{[^}]*width: min\(680px, 100%\)/);
    expect(encounterCss).toMatch(/\.encounter-dialog\.encounter-scene:has\(\.choice-list__options--scroll\) \{[^}]*width: min\(1240px, 100%\)/);
    expect(encounterCss).toMatch(/\.choice-list__options--scroll[^{]*\{[^}]*repeat\(auto-fill, minmax\(min\(100%, 250px\), 1fr\)\)/);
    // The row is the desk's width, not the text's, or the sheet shrinks to its longest word and wobbles while filtering.
    expect(cssSource).toMatch(/\n\.encounter-dialog-backdrop \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
    // Sentences keep the line length they have in a short scene.
    expect(encounterCss).toMatch(/:has\(\.choice-list__options--scroll\) > [^{]*\{[^}]*max-width: 680px/);
  });

  it('scrolls the whole cloud-record sheet between its title and its button, so the slots are never squeezed out', () => {
    const sheet = appSource.slice(appSource.indexOf('className="phase4-modal controlled-prompt app-dialog app-dialog--slots'));
    const body = sheet.indexOf('className="cloud-slots-dialog__body"');
    expect(body).toBeGreaterThan(sheet.indexOf('</header>'));
    for (const part of ['id="cloud-slots-message"', 'className="cloud-account-context"', 'className="cloud-upload-source"', 'className="cloud-slots__status"', 'className="cloud-slots"']) {
      expect(sheet.indexOf(part)).toBeGreaterThan(body);
    }
    // One button alone fills the row on a phone instead of half of it.
    expect(cssSource).toMatch(/\.controlled-prompt\.app-dialog \.app-dialog__actions > :only-child \{ grid-column: 1 \/ -1; \}/);
  });

  it('keeps the field reference browse, history, and long filters usable on mobile', () => {
    expect(appSource).toContain('className="herbarium-field-guide"');
    expect(appSource).toContain('className="herbarium-entry__summary"');
    expect(appSource).toContain('className="inventory-reference-button"');
    expect(cssSource).toMatch(/@media \(max-width: 820px\)[\s\S]*?\.herbarium-context,[\s\S]*?\.herbarium-entry__detail[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    expect(cssSource).toMatch(/@media\s*\(max-width:\s*760px\)[\s\S]*?\.herbarium-controls\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\) minmax\(0,\s*1fr\)/);
  });

  it('preserves the herbarium browse context when the player checks another journal tab', () => {
    expect(appSource).toContain('const [herbariumViewState, setHerbariumViewState]');
    expect(appSource).toContain('viewState={herbariumViewState}');
    expect(appSource).toContain("visiblePage: { key: '', count: 16 }");
    expect(appSource).toContain("const patientContextKey = patientOnly");
    expect(appSource).toContain("patient?.id || 'none'");
  });
});
