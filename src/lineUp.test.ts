// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const read = (path: string): string => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const app = read('./App.tsx');
const reading = read('./components/RuleReading.tsx');
/** The declarations of the first rule written with exactly this selector. */
const rule = (sheet: string, selector: string) => {
  const lines = read(`./${sheet}.css`).split('\n');
  const at = lines.findIndex(line => line.startsWith(`${selector} {`));
  expect(at, `${sheet}.css has ${selector}`).toBeGreaterThanOrEqual(0);
  return lines.slice(at).join('\n').split('}')[0];
};

describe('words and marks line up', () => {
  it('sets a label and its value on one line of writing', () => {
    expect(rule('rules-page', '.fact-rows > div')).toContain('align-items: baseline');
    expect(rule('feature-layout', '.journal-entry__outcome')).toContain('align-items: baseline');
    expect(rule('feature-layout', '.ledger-head')).toContain('align-items: baseline');
    expect(rule('workspace', '.character-continuity__footer')).toContain('align-items: baseline');
    expect(reading).toContain('<dl className="fact-rows">');
    expect(app).toMatch(/custom-herbarium__grid[\s\S]{0,1200}<dl className="fact-rows">/);
  });

  it('draws the day mark as a shape, so no font can push it off the middle of its box', () => {
    expect(rule('cottage', '.sheet-calendar__grid i.is-marked::after')).toMatch(/content: '';[\s\S]*margin: auto;[\s\S]*clip-path: polygon/);
  });

  it('starts every heading of the bag page at the same edge', () => {
    expect(app.match(/className="ledger-head"/g)).toHaveLength(7);
    expect(app).not.toContain("<span style={{ fontSize: '1.8rem' }}><FieldIcon");
  });

  it('gives every part of the map drawer one name and one column', () => {
    const drawer = app.slice(app.indexOf('className="map-atelier__desk"'), app.indexOf('const MapView = memo'));
    const parts = drawer.match(/className="map-atelier__block"/g) || [];
    expect(parts.length).toBeGreaterThanOrEqual(6);
    expect(drawer.match(/<h4>/g)).toHaveLength(parts.length);
    expect(rule('feature-layout', '.map-atelier__block')).toContain('grid-template-columns: 11rem minmax(0, 1fr)');
    expect(rule('feature-layout', '.map-atelier__drawer kbd')).toContain('font: inherit');
  });

  it('lets rows of boxes reach the edge of the page', () => {
    // A lone flex item whose grow is below 1 takes only that share of the row.
    expect(rule('workspace', '.journal-personal-spread > .journal-editor')).toContain('flex: 17 1 20rem');
    expect(rule('storybook', '.station-app .character-continuity dl')).toContain('repeat(auto-fit,');
  });

  it('cuts every button with the same corners', () => {
    expect(rule('storybook', '.station-app :is(.folio-file-control, .journal-entry__photo-action, .btn-cozy-secondary, .folio-tool-button)')).toContain('border-radius: var(--btn-radius)');
  });
});
