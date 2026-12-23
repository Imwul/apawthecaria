import { describe, expect, it } from 'vitest';
import { arrivalQuestion, dealArrival, dealDiagnosis, restartArrival } from './patientArrival';
import type { PatientCreationDraft } from './workflowDrafts';

const empty: PatientCreationDraft = {
  version: 1, updatedAt: 0, transactionId: 't', context: { locationId: 'a', journeyId: null, rulesetId: 'original-1e-3p', diagnosisKey: '' },
  name: '', initialNote: '', personalityCard: null, personalityChoice: null, descriptorCard: null, species: '', severityCard: null,
  ailmentCard: null, ailmentCandidateCards: [], selectedAilmentCandidateIndex: null, multipleAilmentCards: [], chosenAilmentId: null,
  missiveChoiceResolved: false, diagnosisChoices: {}, diagnosisCards: {}
};
const plain = { library: false, missive: false };
const deck = () => {
  let count = 0;
  const draw = () => ({ suit: '♥', value: count += 1 });
  return { draw, drawn: () => count };
};

describe('patient arrival', () => {
  it('turns one card, asks, turns the next, asks, then turns the rest without another question', () => {
    const { draw, drawn } = deck();
    let draft = dealArrival(empty, plain, draw);
    expect([drawn(), arrivalQuestion(draft, plain)]).toEqual([1, 'personality']);
    draft = dealArrival({ ...draft, personalityChoice: 1 }, plain, draw);
    expect([drawn(), arrivalQuestion(draft, plain)]).toEqual([2, 'species']);
    draft = dealArrival({ ...draft, species: '두더지' }, plain, draw);
    expect(arrivalQuestion(draft, plain)).toBeNull();
    expect(draft.severityCard && draft.ailmentCard).toBeTruthy();
  });

  it('never turns a card twice, so a reload finds the same Patient', () => {
    const { draw, drawn } = deck();
    const done = dealArrival({ ...empty, personalityChoice: 0, species: '참새' }, plain, draw);
    const count = drawn();
    expect(dealArrival(done, plain, draw)).toEqual(done);
    expect(drawn()).toBe(count);
  });

  it('lets the Clinic library pick between two cards', () => {
    const { draw } = deck();
    const rules = { library: true, missive: false };
    let draft = dealArrival({ ...empty, personalityChoice: 0, species: '참새' }, rules, draw);
    expect(arrivalQuestion(draft, rules)).toBe('ailment-card');
    expect(draft.ailmentCard).toBeNull();
    draft = dealArrival({ ...draft, selectedAilmentCandidateIndex: 1 }, rules, draw);
    expect(draft.ailmentCard).toEqual(draft.ailmentCandidateCards[1]);
    expect(arrivalQuestion(draft, rules)).toBeNull();
  });

  it('asks for the Ailment itself after a Missive, and skips the library then', () => {
    const { draw } = deck();
    const rules = { library: true, missive: true };
    const draft = dealArrival({ ...empty, personalityChoice: 0, species: '참새' }, rules, draw);
    expect(draft.ailmentCandidateCards).toEqual([]);
    expect(arrivalQuestion(draft, rules)).toBe('ailment');
    expect(arrivalQuestion({ ...draft, chosenAilmentId: 'x', missiveChoiceResolved: true }, rules)).toBeNull();
  });

  it('asks how to greet a Brand Care Patient and turns the Twitch card once', () => {
    const { draw, drawn } = deck();
    const met = { ...empty, personalityChoice: 0 as const, species: '참새' };
    expect(arrivalQuestion(met, plain, [{ id: 'a1', ailmentId: 'ailment-brand-care' }])).toBe('brand-care');
    expect(arrivalQuestion({ ...met, diagnosisChoices: { a1: '1' } }, plain, [{ id: 'a1', ailmentId: 'ailment-brand-care' }])).toBeNull();
    const twitch = [{ id: 'a2', ailmentId: 'ailment-forager-s-twitch' }];
    const once = dealDiagnosis(met, twitch, draw);
    expect(once.diagnosisCards.a2).toBeTruthy();
    expect(dealDiagnosis(once, twitch, draw)).toBe(once);
    expect(drawn()).toBe(1);
  });

  it('keeps the words the player wrote when the cards have to be turned again', () => {
    const old = { ...empty, name: '밤이', initialNote: '비 오던 날', species: '참새', personalityChoice: 2 as const };
    expect(restartArrival(old, { ...empty, transactionId: 'new' })).toMatchObject({ transactionId: 'new', name: '밤이', initialNote: '비 오던 날', species: '', personalityChoice: null });
  });
});
