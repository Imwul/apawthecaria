import { describe, expect, it } from 'vitest';
import { appSource } from '../appFunctionTestkit';
import { newMarkHint } from './mapGesture';

describe('how the map says to leave a new mark', () => {
  it('names a gesture the reader can make: no key on a touch screen, no hold with a mouse', () => {
    for (const text of Object.values(newMarkHint(true))) expect(text).not.toMatch(/⌘|클릭/);
    for (const text of Object.values(newMarkHint(false))) expect(text).not.toContain('길게');
  });
  it('is said in one place, so no page keeps its own wording', () => {
    expect(appSource).not.toContain('⌘+클릭');
  });
});
