import { describe, expect, it, vi } from 'vitest';
import { appFunction } from './appFunctionTestkit';
import { arrivalBlockReason } from './patientArrival';

const place = (overrides: object = {}) => ({
  currentLocationName: 'Forest clearing', activePatientId: null, patients: [], barrows: [], activeDelve: null, ...overrides
});

describe('p.116 Barrow replaces ordinary patient intake', () => {
  it.each([
    ['while a Delve is active', { activeDelve: { delveId: 'uneasy-sleep' } }],
    ['at a live Barrow before its challenge', { barrows: [{ locationName: 'Forest clearing', removed: false }] }]
  ])('meets nobody %s, and says why', (_when, state) => {
    expect(arrivalBlockReason(place(state))).toContain('큰짐승 고분');
  });

  it.each([
    { barrows: [] },
    { barrows: [{ locationName: 'Elsewhere', removed: false }] },
    { barrows: [{ locationName: 'Forest clearing', removed: true }] }
  ])('preserves ordinary intake outside a live local Barrow: %j', state => {
    expect(arrivalBlockReason(place(state))).toBe('');
  });

  it('meets nobody new while someone is still being cared for', () => {
    const patients = [{ id: 'p', status: 'active' }];
    expect(arrivalBlockReason(place({ patients, activePatientId: 'p' }))).not.toBe('');
    expect(arrivalBlockReason(place({ patients: [{ id: 'p', status: 'cured' }], activePatientId: 'p' }))).toBe('');
  });

  it('turns no card behind a closed door', () => {
    const touched = { writeArrival: vi.fn(), setOpenedCare: vi.fn(), dealtArrival: vi.fn(), createClientTransaction: vi.fn() };
    appFunction<() => void>('meetPatient', { arrivalBlocked: '큰짐승 고분에서는 환자를 맞이할 수 없어요.', elsewhere: false, ...touched })();
    appFunction<() => void>('meetPatient', { arrivalBlocked: '', elsewhere: true, ...touched })();
    for (const call of Object.values(touched)) expect(call).not.toHaveBeenCalled();
  });
});
