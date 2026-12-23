import { describe, expect, it } from 'vitest';
import { openScene, playSceneOf, type PlaySceneFacts } from './playScene';

const nothing: PlaySceneFacts = {
  barrowOver: false, journeyOver: false, journeyActive: true, starting: false, leftOff: null, archivePending: false,
  patient: false, scrounging: false, helpNeeded: false, farewell: false, arrivalOpen: false, delve: false,
  barrowHere: false, chased: false, atDestination: false, canMove: false, town: false
};
const page = (facts: Partial<PlaySceneFacts>) => playSceneOf({ ...nothing, ...facts });

describe('the one page of the play screen', () => {
  it.each<[string, Partial<PlaySceneFacts>, string, string[]]>([
    ['preparing a Journey', { journeyActive: false, starting: true }, 'start', []],
    ['resting between Journeys', { journeyActive: false }, 'rest', []],
    ['on the road', { canMove: true }, 'road', []],
    ['on the road where somebody else could be helped', { canMove: true, arrivalOpen: true }, 'road', ['clinic']],
    ['somebody here needs help before the next Move', { helpNeeded: true, arrivalOpen: true }, 'clinic', []],
    ['a Patient in care', { patient: true, helpNeeded: true }, 'clinic', []],
    ['hours left after the cure', { scrounging: true }, 'clinic', []],
    ['hours left after a cure in a Settlement or City', { scrounging: true, town: true }, 'clinic', ['market']],
    ['leaving a Settlement or City', { canMove: true, town: true, arrivalOpen: true }, 'road', ['clinic', 'market']],
    ['a Patient in care in a Settlement', { patient: true, town: true }, 'clinic', []],
    ['a Barrow not entered yet', { barrowHere: true, canMove: true }, 'barrow', ['road']],
    ['a Barrow already delved into at this stop', { barrowHere: false, canMove: true }, 'road', []],
    ['chased out of the Barrow', { barrowHere: true, canMove: true, chased: true }, 'road', []],
    ['a Delve under way', { delve: true, barrowHere: true }, 'barrow', []],
    ['a Patient met during a Delve', { delve: true, patient: true }, 'clinic', ['barrow']],
    ['arrived at the destination', { atDestination: true, arrivalOpen: true }, 'ending', ['clinic']],
    ['arrived with hours left', { atDestination: true, scrounging: true }, 'ending', ['clinic']],
    ['a closed case from an old save', { archivePending: true }, 'archive', []],
    ['someone an old save left unmourned', { farewell: true, canMove: true }, 'clinic', ['road']],
    ['the last page of a Barrow', { barrowOver: true, atDestination: true }, 'barrow', []],
    ['the last page of a Journey', { journeyOver: true, journeyActive: false }, 'journey-over', []]
  ])('%s', (_, facts, now, also) => {
    expect(page(facts)).toEqual({ now, also });
  });

  it('shows an unfinished scene before anything else, and keeps the bedside one press away', () => {
    expect(page({ leftOff: 'encounter', canMove: true, atDestination: true })).toEqual({ now: 'left-off', also: [] });
    expect(page({ leftOff: 'manual', patient: true })).toEqual({ now: 'left-off', also: ['clinic'] });
    expect(page({ leftOff: 'manual', journeyActive: false })).toEqual({ now: 'left-off', also: ['rest'] });
  });

  it('leaves an unfinished search to the bedside, where it is the first line', () => {
    expect(page({ leftOff: 'forage', patient: true }).now).toBe('clinic');
    expect(page({ leftOff: 'forage' }).now).toBe('left-off');
  });

  it('forgets a page the player turned to as soon as something else is to be done', () => {
    const turned = { from: 'road', to: 'barrow' } as const;
    expect(openScene({ now: 'road', also: ['barrow'] }, turned)).toBe('barrow');
    expect(openScene({ now: 'clinic', also: ['barrow'] }, turned)).toBe('clinic');
    expect(openScene({ now: 'road', also: [] }, turned)).toBe('road');
    expect(openScene({ now: 'road', also: ['barrow'] }, null)).toBe('road');
  });
});
