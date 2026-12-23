import { formatReagentName } from './foragingInventoryPresentation';
import { followUpCardPlan } from './followUpCards';
import { BEETLE_GUARD_ID, guardChoice } from './forageGuards';
import { localizeCanonicalToolName } from './localization/gameplayKo';
import { settleKoreanParticles } from './localization/koreanRuleTerms';
import { localizeEncounterDisplayText, localizeEncounterTitle, localizeManualEffectOption } from './localization/manualEffectKo';
import { PRINTED_EFFECT_BY_OWNER, TOOL_BY_ID } from './rules';
import { REAGENT_BY_ID } from './rules/data/reagents';
import type { EncounterDefinition } from './rules/types';
import { conditionDecidedChoice, splitChoiceText, type SceneChoice } from './encounterScenePresentation';

/** What the traveller has, as far as an Encounter's choices care. */
export interface SceneFacts {
  reputation: number;
  trinkets: number;
  toolIds: readonly string[];
  /** A Beetle Companion can still step in for this Beast (p.70). */
  beetleReady: boolean;
  /** Who else can step in, already worded as something to press. */
  guards?: readonly SceneChoice[];
  availability: (choice: EncounterDefinition['choices'][number]) => { available: boolean; reasons: readonly string[] };
}

/** The rules leave nothing to choose: this result happens by itself. */
export interface SceneAuto { id?: string; action?: string; detail?: string; reason?: string }

/** Why a choice cannot be pressed, with what the traveller has now. */
export const localizeEncounterChoiceRequirement = (message: string, reputation: number, trinkets: number): string => {
  const minimum = message.match(/^Requires Guild Reputation (\d+) or higher\.$/);
  if (minimum) return `길드 명성 ${minimum[1]} 이상 필요 · 현재 ${reputation}`;
  const maximum = message.match(/^Requires Guild Reputation (\d+) or lower\.$/);
  if (maximum) return `길드 명성 ${maximum[1]} 이하 필요 · 현재 ${reputation}`;
  const trinketMinimum = message.match(/^Requires (\d+) Trinket\(s\)\.$/);
  if (trinketMinimum) return `장신구 ${trinketMinimum[1]}개 필요 · 현재 ${trinkets}개`;
  const toolRequirement = message.match(/^Requires Tool: (.+)\.$/);
  if (toolRequirement) {
    const names = toolRequirement[1].split(', ').map(id => localizeCanonicalToolName(TOOL_BY_ID.get(id)?.canonicalName || id));
    return `${names.join('·')} 필요`;
  }
  if (message === 'Requires travelling with a Wagon.') return '마차로 이동 중일 때만';
  if (message === 'Requires travelling without a Wagon.') return '마차 없이 이동 중일 때만';
  if (message === 'Requires a Coracle or adapted Wagon.') return '자작나무 보트나 물길용으로 개조한 마차 필요';
  const tagTotal = message.match(/^Requires carried (\w+) (\d+); has (\d+)\.$/);
  if (tagTotal) return `가방의 [${tagTotal[1]}] 합계 ${tagTotal[2]} 필요 · 현재 ${tagTotal[3]}`;
  if (message === 'Requires flight.') return '날 수 있을 때만';
  if (message.startsWith('Requires encounter condition here: bakar')) return '이 유적에서 바카르를 만난 적이 있을 때만';
  const item = message.match(/^Requires item: (.+)\.$/)?.[1];
  if (item) {
    if (item === 'plant-reagent') return '가방에 식물 영약재 부위 필요';
    if (item === 'listed-tool') return '가방에 기본 도구가 아닌 도구 필요';
    if (item === 'insect-reagent') return '가방에 곤충 영약재 부위 필요';
    if (item.startsWith('tags ')) return `가방에 [${item.slice(5).replace(/, /g, '], [')}] 영약재 필요`;
    const reagent = item.startsWith('reagent ') ? REAGENT_BY_ID.get(item.slice(8)) : undefined;
    return reagent ? `가방에 ${formatReagentName(reagent)} 필요` : '가방에 건넬 영약재 부위 필요';
  }
  if (message === 'Requires encounter condition: helped-exiled-or-branded-beast.') {
    return '이전에 추방되었거나 낙인찍힌 동물을 도운 기록 필요';
  }
  return message;
};

/** p.70: once per Journey a Beetle Companion lets the traveller ignore a Beast. */
export const BEETLE_CHOICE_ID = BEETLE_GUARD_ID;

export const sceneText = (encounter: EncounterDefinition): { title: string; text: string; page: number; encounterId: string } => {
  const printed = PRINTED_EFFECT_BY_OWNER.get(encounter.id);
  const title = localizeEncounterTitle(printed?.ownerName || encounter.title, encounter.id);
  return {
    title,
    text: settleKoreanParticles(localizeEncounterDisplayText(title, printed?.printedText || encounter.prompt, encounter.id)),
    page: encounter.sourcePage,
    encounterId: encounter.id
  };
};

export const sceneChoice = (encounter: EncounterDefinition, choice: EncounterDefinition['choices'][number]): SceneChoice => ({
  id: choice.id,
  ...splitChoiceText(settleKoreanParticles(localizeManualEffectOption(choice.label, encounter.id, choice.id)))
});

/** What this scene asks, and what it settles by itself. */
export const sceneAsk = (
  facts: SceneFacts,
  encounter: EncounterDefinition,
  protection?: 'negative' | 'all'
): { choices: SceneChoice[]; auto?: SceneAuto; notice?: string } => {
  if (protection === 'all') return { choices: [], auto: { reason: '길동무가 막아 주어 아무 일 없이 지나가요.' } };
  const notice = protection === 'negative' ? '지켜 주는 것이 있어, 여기서 생기는 나쁜 일은 일어나지 않아요.' : undefined;
  const guards: SceneChoice[] = [...(facts.beetleReady ? [guardChoice('beetle')] : []), ...(facts.guards || [])];
  const choices = encounter.choices || [];
  const drawsCards = (choiceId?: string) => Boolean(followUpCardPlan({
    encounter, choiceId, cards: [], toolIds: facts.toolIds
  }));
  const available = (choice: EncounterDefinition['choices'][number]) => facts.availability(choice).available;
  const decided = conditionDecidedChoice(choices, available, { reputation: facts.reputation });
  if (!guards.length) {
    if (choices.length === 0 && !drawsCards()) return { choices: [], auto: {}, notice };
    if (decided && !drawsCards(decided.id)) {
      const row = sceneChoice(encounter, choices.find(choice => choice.id === decided.id)!);
      return { choices: [], auto: { id: row.id, action: row.action, detail: row.detail, reason: decided.reason }, notice };
    }
    if (choices.length === 1 && available(choices[0]) && !drawsCards(choices[0].id)) {
      const row = sceneChoice(encounter, choices[0]);
      return { choices: [], auto: row.detail ? { id: row.id, action: row.action, detail: row.detail } : { id: row.id }, notice };
    }
  }
  const asked = decided ? choices.filter(choice => choice.id === decided.id) : choices;
  return {
    notice,
    choices: [
      ...(asked.length > 0 ? asked.map(choice => {
        const availability = facts.availability(choice);
        const row = sceneChoice(encounter, choice);
        return {
          ...row,
          ...(choice.id === 'continue' && !row.detail && !row.branches.length ? { action: '그대로 지나가기' } : {}),
          ...(availability.available ? {} : {
            disabledReason: availability.reasons.map(message => localizeEncounterChoiceRequirement(message, facts.reputation, facts.trinkets)).join(' · ')
          })
        };
      }) : [{ id: '', action: drawsCards() ? '카드 뽑기' : '그대로 지나가기', detail: '', branches: [] }]),
      ...guards
    ]
  };
};
