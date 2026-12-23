import { describe, expect, it } from 'vitest';
import { appFunction } from './appFunctionTestkit';
import { barrowToDelve, isDelveDoneMark, withDelveDone } from './barrowParts';

const place = (more: object = {}) => ({ currentLocationName: 'Old Barrow', barrows: [{ id: 'b', locationName: 'Old Barrow', removed: false }], manualConditions: [] as string[], ...more });

describe('p.116: one stop at a Barrow is one Delve', () => {
  it('closes the Barrow for this stop once the Delve is over, and opens it again after a Move', () => {
    expect(barrowToDelve(place())?.id).toBe('b');
    const after = withDelveDone(['next-move-speed-double'], 'b');
    expect(barrowToDelve(place({ manualConditions: after }))).toBeUndefined();
    const consume = appFunction<(conditions: string[], destination: string) => string[]>('consumeTravelConditions', {
      isDelveDoneMark, RUMOUR_HEARD: 'rumour-heard:', consumeEncounterConditionsOnMove: (rows: string[]) => rows, consumeRacingBetsSnackSpeed: (rows: string[]) => rows
    });
    expect(consume(after, 'elsewhere')).toEqual([]);
  });

  it('does not close another Barrow', () => {
    expect(barrowToDelve(place({ manualConditions: withDelveDone([], 'other') }))?.id).toBe('b');
  });
});
