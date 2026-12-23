import type { SceneChoice } from './encounterScenePresentation';
import type { EncounterDefinition } from './rules';

/** p.62 and p.70: what a traveller can put between themselves and a Beast or a Behemoth. */
export type ForageGuard = 'beetle' | 'cranky' | 'crossbow';

export const BEETLE_GUARD_ID = 'beetle-steps-in';
const CRANKY_GUARD_ID = 'cranky-steps-in';
const CROSSBOW_GUARD_ID = 'crossbow-shot';

const GUARDS: Record<ForageGuard, SceneChoice & { story: string }> = {
  beetle: {
    id: BEETLE_GUARD_ID, action: '딱정벌레에게 맡기기', branches: [],
    detail: '딱정벌레가 앞을 막아 주어 아무 일 없이 지나가요. 이번 여정에 한 번만 쓸 수 있어요.',
    story: '딱정벌레가 앞을 막아 주어 아무 일 없이 지나왔어요.'
  },
  cranky: {
    id: CRANKY_GUARD_ID, action: '성질 고약한 기계장치에게 맡기기', branches: [],
    detail: '기계장치가 큰짐승의 눈길을 끌어 아무 일 없이 지나가요. 그러고 나면 기계장치와 헤어져요.',
    story: '성질 고약한 기계장치가 큰짐승을 막아서다 망가졌어요. 덕분에 무사히 지나왔어요.'
  },
  crossbow: {
    id: CROSSBOW_GUARD_ID, action: '석궁 쏘기', branches: [],
    detail: '볼트 하나를 써서 이 만남의 나쁜 일을 모두 피해요.',
    story: '석궁을 쏘아 아무 일 없이 지나왔어요.'
  }
};

export const forageGuardOf = (choiceId: string | undefined): ForageGuard | null =>
  (Object.keys(GUARDS) as ForageGuard[]).find(guard => GUARDS[guard].id === choiceId) || null;

export const forageGuardStory = (guard: ForageGuard): string => GUARDS[guard].story;

export const guardChoice = (guard: ForageGuard): SceneChoice => {
  const { id, action, detail, branches } = GUARDS[guard];
  return { id, action, detail, branches };
};

/** Who can step in here. An Encounter that prints its own Crossbow rule keeps it (p.62). */
export const forageGuards = (encounter: EncounterDefinition, ready: {
  companions: ReadonlyArray<{ companionId: string; usedThisJourney?: boolean }>;
  toolIds: readonly string[];
}): SceneChoice[] => {
  const beast = Boolean(encounter.tags?.includes('Beast'));
  const behemoth = Boolean(encounter.tags?.includes('Behemoth'));
  const ownCrossbowRule = /crossbow/iu.test([encounter.prompt, ...encounter.choices.map(choice => choice.label)].join(' '));
  const has = (companionId: string) => ready.companions.some(row => row.companionId === companionId && !row.usedThisJourney);
  const guards: ForageGuard[] = [
    ...(beast && !behemoth && has('beetle') ? ['beetle' as const] : []),
    ...(behemoth && has('cranky-contraption') ? ['cranky' as const] : []),
    ...((beast || behemoth) && !ownCrossbowRule && ready.toolIds.includes('crossbow') && ready.toolIds.includes('bolts') ? ['crossbow' as const] : [])
  ];
  return guards.map(guardChoice);
};

/** The same meeting with nothing left to happen in it. */
export const sparedEncounter = (encounter: EncounterDefinition): EncounterDefinition =>
  ({ ...encounter, id: `spared:${encounter.id}`, mandatoryEffects: [], choices: [], support: 'implemented' });

/** p.15 Titanwise: "While Foraging Titan and Barrow Locations, you may draw twice". The Familiar's own errand and a Wasp's find are not yours. */
export const mayDrawTwiceInRuins = (search: {
  mechanic: string | null | undefined;
  source: string;
  region: string;
  here: boolean;
  locationType: string;
}): boolean => search.mechanic === 'titanwise'
  && (search.source === 'standard' || search.source === 'barrow-delve')
  && (search.region === 'Titan' || (search.here && ['Barrow', 'Ruin'].includes(search.locationType)));
