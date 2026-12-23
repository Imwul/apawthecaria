// @ts-expect-error Only Vitest loads this file, in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import TrinketQuestion from './TrinketQuestion';

const show = (trinkets: string[]) => renderToStaticMarkup(createElement(TrinketQuestion, { trinkets, onAsk: () => undefined }));

describe('p.56: asking what the newest trinket is', () => {
  it('is offered only while the newest trinket has no name', () => {
    expect(show(['유리 단추', '치료 보상 장신구'])).toContain('어떤 물건?');
    expect(show(['치료 보상 장신구', '유리 단추'])).toBe('');
    expect(show([])).toBe('');
  });

  it('is the same button on the sheet and, where the sheet is hidden, on the page about me', () => {
    const sheet = readFileSync('src/components/CharacterSheet.tsx', 'utf8');
    const app = readFileSync('src/App.tsx', 'utf8');
    expect(sheet).toContain('<TrinketQuestion');
    expect(app.slice(app.indexOf('function BioView('))).toContain('<TrinketQuestion');
  });
});
