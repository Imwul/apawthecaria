import { aftermathTick } from './ailmentAftermath';
import type { ManualEffectDraft } from './rules';
import { isPrintedResolutionInputSatisfied } from './rules/printedEffects';
import { ENCOUNTERS } from './rules/data/encounters';
import { REAGENTS } from './rules/data/reagents';
import { COMPANION_PLACE_INPUT_ID, companionLabel, joiningCompanionId, NEWCOMER_LEAVES } from './rules/companionRoom';
import { countedBagItem, everythingWhenLighter, hasNothingToLose, matchesPrintedItemFilter } from './rules/encounterItemFilter';
import type { EngineInventoryItem } from './rules/gameplay';
import { formatReagentName } from './foragingInventoryPresentation';
import { localizePreparationMethod, localizePreparationName, localizeRegionLabel } from './localization/gameplayKo';
import { localizeManualEffectOption, localizeManualEffectValue } from './localization/manualEffectKo';
import { koreanParticle, withKoreanParticle } from './localization/koreanRuleTerms';
import { decidedOutcome } from './encounterOutcomeSpecs';
import type { ChoiceOption } from './choiceLayout';
import {
  BEE_KIND_BRANCH_INPUT_ID,
  canonicalReagentPartOption,
  PARCEL_DELIVERY_ADDRESS_INPUT_ID,
  PILEDRIVER_DISCARD_COUNT_INPUT_ID,
  QUICK_CURE_COUNT_INPUT_ID,
  setManualEffectActionSelected,
  setManualEffectActionTarget,
  setManualEffectInput,
  type ManualEffectDraftUpdater
} from './manualEffectDraftState';

type Action = ManualEffectDraft['actionTemplates'][number];
type Field = ManualEffectDraft['inputFields'][number];

export interface DecisionItem { id: string; name: string; item: EngineInventoryItem }
export interface DecisionPlace { id: string; name: string; /** The name as it is shown among the others. */ shown?: string; region?: string; kind?: string; hops?: number; x?: number; y?: number }
/** What the answers are chosen from, read from the state the result will be applied to. */
export interface DecisionContext {
  bag: readonly DecisionItem[];
  trinkets: number;
  timers: ReadonlyArray<{ id: string; label: string }>;
  places: readonly DecisionPlace[];
  /** Places a printed movement may end at, by action id or by the field that owns the target. */
  landings: Readonly<Record<string, readonly string[]>>;
  /** The same, for results that only appear once something has been picked. */
  landingsFor?: (draft: ManualEffectDraft) => Readonly<Record<string, readonly string[]>>;
  here: DecisionPlace | null;
  /** Who travels along now, and how many can (p.70). */
  companions?: ReadonlyArray<{ id: string; label: string }>;
  companionSlots?: number;
}

export interface SceneQuestion {
  id: string;
  kind: 'pick' | 'several' | 'number' | 'text';
  /** The question as the player reads it. */
  label: string;
  help?: string;
  options: ChoiceOption[];
  /** Everything that did not fit the first list, e.g. places far from here. */
  farther?: ChoiceOption[];
  value: string;
  values?: string[];
  required: boolean;
  answered: boolean;
  /** The options are Reagent Parts, weighed against what the Patient needs. */
  reagents?: boolean;
  /** The answer is part of the story, not only of the numbers. */
  told?: boolean;
  /** Why nothing can be answered here, when the options are empty. */
  emptyReason?: string;
  answer: (value: string) => ManualEffectDraftUpdater;
}

const HIDDEN_FIELDS = new Set(['condition-check', 'outcome-detail', 'follow-up-result']);
/** Counts that only exist to say how many Bag rows follow; the player simply picks the things. */
interface CountedRows {
  rows: RegExp;
  label: string;
  /** A loss printed by weight; a lighter bag pays all it has, and the scene says so. */
  loss?: { weight: number; everything: string; nothing: string };
}
const COUNTED_ROWS: Record<string, CountedRows> = {
  [PILEDRIVER_DISCARD_COUNT_INPUT_ID]: { rows: /:piledriver:discard-\d+$/, label: '버릴 물건', loss: {
    weight: 3,
    everything: '가방을 모두 합쳐도 무게 3이 안 돼서, 든 것을 전부 버리고 달아났어요.',
    nothing: '가방에 버릴 것이 없어서 그대로 달아났어요.'
  } },
  [QUICK_CURE_COUNT_INPUT_ID]: { rows: /:quick-cure-part-\d+$/, label: '넘길 영약재' },
  'lost-count': { rows: /:lose:\d+$/, label: '잃어버린 물건', loss: {
    weight: 1,
    everything: '가방을 모두 합쳐도 무게 1이 안 돼서, 든 것이 전부 없어졌어요.',
    nothing: '가방이 비어 있어서 없어진 물건은 없었어요.'
  } },
  'left-count': { rows: /:lose:\d+$/, label: '두고 갈 물건' }
};
const NEAR_PLACES = 8;
const NEW_PATH = /unconnected|new path|joins this|이을|아직\s*이어지지\s*않은|연결되지\s*않은/iu;
const EVERY_TIMER = /\b(?:any|all|every|each|your)\b[^.]{0,24}\btimers?\b|모든|전체/iu;

const nameOf = (text: string): string => localizeManualEffectValue(text).replace(/\s*\*$/u, '');
const targetOf = (draft: ManualEffectDraft, action: Action): string => action.fixedTarget
  || (action.targetInputId ? String(draft.inputValues[action.targetInputId] ?? '') : draft.actionTargets[action.id] || '');
const engineBag = (context: DecisionContext) => context.bag.map(row => row.item);

/** A place written down for "here" needs no asking; an address, a road or a sighting does. */
const marksHere = (text: string, context: DecisionContext): boolean => {
  if (!context.here) return false;
  if (/(?:4\s*(?:paths?|경로)|last\s+saw|previous(?:ly)?|nearest\s+settlement|move\s+(?:yourself\s+)?to|connect|remove|path|route|다른\s+(?:위치|장소)|네\s*갈래|이전\s+위치|마지막으로 본|가까운|이동|연결|제거|경로|이을)/iu.test(text)) return false;
  if (/(?:wild\s+(?:meadow|bog|forest)|야생\s*(?:초원|늪지|숲))/iu.test(text)) {
    return context.here.kind === 'wild' && ['Meadow', 'Bog', 'Forest'].includes(context.here.region || '');
  }
  return true;
};

const setPlace = (key: string, target: 'input' | 'action', place: DecisionPlace): ManualEffectDraftUpdater => current => {
  const next = target === 'input'
    ? setManualEffectInput(key, place.name)(current)
    : setManualEffectActionTarget(key, place.name)(current);
  return { ...next, mapTargetIds: { ...(next.mapTargetIds || {}), [key]: place.id } };
};

const placeOption = (place: DecisionPlace): ChoiceOption => ({
  value: place.id,
  label: [
    place.shown || place.name,
    place.region ? localizeRegionLabel(place.region) : '',
    place.hops ? `경로 ${place.hops}개` : ''
  ].filter(Boolean).join(' · ').replace(' · ', ' — ')
});

/** Copies of each carried thing that this row may still take. */
const itemsFor = (draft: ManualEffectDraft, action: Action, context: DecisionContext): DecisionItem[] => {
  if (action.countTo) {
    const landed = countedBagItem(engineBag(context), action.countTo);
    return context.bag.filter(row => row.id === landed?.id);
  }
  const taken = draft.actionTemplates
    .filter(row => row.id !== action.id && row.targetType === 'inventory-item' && draft.selectedActionIds.includes(row.id))
    .map(row => targetOf(draft, row));
  return context.bag.filter(({ id, item }) => (
    (action.itemFilter ? matchesPrintedItemFilter(item, action.itemFilter) : matchesPrintedItemFilter(item, undefined))
    && taken.filter(row => row === id).length < Math.max(1, item.quantity || 1)
  ));
};

const landingsFor = (key: string, context: DecisionContext): DecisionPlace[] | null => {
  const ids = context.landings[key];
  return ids ? ids.flatMap(id => context.places.find(place => place.id === id) || []) : null;
};

const withLandings = (draft: ManualEffectDraft, context: DecisionContext): DecisionContext =>
  context.landingsFor ? { ...context, landings: { ...context.landings, ...context.landingsFor(draft) } } : context;

/** What a bag too light for the printed loss gives up without being asked; `null` while there is a choice. */
const wholeBagFor = (counted: CountedRows | undefined, context: DecisionContext): string[] | null => (
  counted?.loss ? everythingWhenLighter(engineBag(context), counted.loss.weight) : null
);
const rowsOf = (draft: ManualEffectDraft, counted: CountedRows): string[] => draft.actionTemplates
  .filter(action => counted.rows.test(action.id)).map(action => targetOf(draft, action));

const price = (option: string): number => {
  const match = option.match(/장신구\s*(\d+)개?\s*(?:지불|내기)|^(\d+)\s*(?:개|Trinkets?)/iu);
  return match ? Number(match[1] || match[2]) : 0;
};

/** Which part of the Bag one offer asks for, when the player is only choosing how to pay. */
const paymentBlocked = (draft: ManualEffectDraft, field: Field, option: string, context: DecisionContext): string => {
  const cost = ['purchase-decision', 'clammy-payment', 'bet-wager'].includes(field.id) ? price(option) || (field.id === 'bet-wager' ? Number(option.match(/\d+/)?.[0]) || 0 : 0) : 0;
  if (cost > context.trinkets) return `장신구가 ${cost}개 있어야 해요. 지금은 ${context.trinkets}개예요.`;
  if (field.id === BEE_KIND_BRANCH_INPUT_ID) {
    // p.175: with Honey or something FAIR the bee is nursed; without, it is carried.
    const [nurse] = field.options || [];
    const nursing = setManualEffectInput(field.id, nurse)(draft);
    const supply = nursing.actionTemplates.find(action => action.kind === 'remove-inventory');
    if (!supply) return '';
    const carried = itemsFor(nursing, supply, context).length > 0;
    if (option === nurse) return carried ? '' : '꿀도 [FAIR] 영약재도 가방에 없어요.';
    return carried ? '꿀이나 [FAIR] 영약재가 가방에 있으니, 그것으로 보살필 수 있어요.' : '';
  }
  if (field.id !== 'clammy-payment') {
    // An outcome that starts with handing something over (a spider's insect) needs it in the Bag.
    const gift = setManualEffectInput(field.id, option)(draft).actionTemplates.find(action => action.required && action.itemFilter === 'insect-reagent');
    return gift && itemsFor(draft, gift, context).length === 0 ? '거미에게 줄 곤충 영약재가 가방에 없어요.' : '';
  }
  if (cost || /지나가기/u.test(option)) return '';
  const paid = setManualEffectInput(field.id, option)(draft);
  const row = paid.actionTemplates.find(action => action.kind === 'remove-inventory');
  return row && itemsFor(paid, row, context).length === 0 ? '받아 줄 영약재가 가방에 없어요.' : '';
};

/** The one offer the Bags leave open; `null` while there is a choice, or nothing to choose. */
const onlyWay = (draft: ManualEffectDraft, field: Field, context: DecisionContext): string | null => {
  if (field.type !== 'choice' || (field.options?.length || 0) < 2) return null;
  let open: string | null = null;
  for (const option of field.options!) {
    if (paymentBlocked(draft, field, option, context)) continue;
    if (open !== null) return null;
    open = option;
  }
  return open;
};
/** A stake stays in sight even when only one can be paid: it is read before the race is run. */
const isAskedAnyway = (field: Field): boolean => field.id === 'bet-wager';

/** What happened by itself because the Bags left one way (p.175 and every offer that has to be paid for). */
const onlyWayStory = (draft: ManualEffectDraft, field: Field, context: DecisionContext): string[] => {
  const way = isAskedAnyway(field) ? null : onlyWay(draft, field, context);
  if (way === null || draft.inputValues[field.id] !== way) return [];
  if (field.id === BEE_KIND_BRANCH_INPUT_ID) {
    return [way === field.options![0] ? '가방에 있던 것으로 벌을 정성껏 보살폈어요.' : '꿀도 [FAIR] 영약재도 가방에 없어서, 벌을 안고 안전한 곳까지 데려다주었어요.'];
  }
  if (field.id === 'purchase-decision') {
    const cost = Math.max(...field.options!.map(price));
    return [`장신구가 ${cost}개 있어야 하는데 지금은 ${context.trinkets}개라서, 사지 못하고 지나갔어요.`];
  }
  if (field.id === 'clammy-payment') return ['내놓을 장신구도, 수달이 받아 줄 영약재도 모자라서 진주는 바꾸지 못했어요.'];
  return ['거미에게 줄 곤충 영약재가 가방에 없어서, 이번에는 함께 춤만 췄어요.'];
};

/** Who asks for a place beside the traveller while every place is taken; the player says who goes home. */
const crowdedOutBy = (draft: ManualEffectDraft, context: DecisionContext): string | null => {
  const newcomer = joiningCompanionId(draft);
  return newcomer && context.companionSlots !== undefined && (context.companions?.length || 0) >= context.companionSlots
    ? companionLabel({ companionId: newcomer }) : null;
};

/** What the numbers leave unsaid about the swap: a friend who did not come, or one whose successor has the same name. */
const placeStory = (draft: ManualEffectDraft, context: DecisionContext): string[] => {
  const newcomer = crowdedOutBy(draft, context);
  if (!newcomer) return [];
  const leaving = draft.inputValues[COMPANION_PLACE_INPUT_ID];
  if (leaving === NEWCOMER_LEAVES) return [`함께 다닐 자리가 없어서, ${withKoreanParticle(newcomer, '은')} 숲으로 돌아갔어요.`];
  return context.companions!.some(row => row.id === leaving && row.label.split(' · ')[0] === newcomer)
    ? [`함께 걷던 ${withKoreanParticle(newcomer, '은')} 숲으로 돌아가고, 새 ${withKoreanParticle(newcomer, '이')} 따라나섰어요.`] : [];
};

/** Says why nothing was asked: a printed loss outweighed the bag, or only one answer was possible. */
export const settledStory = (draft: ManualEffectDraft, context: DecisionContext): string[] => [
  ...draft.inputFields.flatMap(field => {
    const whole = wholeBagFor(COUNTED_ROWS[field.id], context);
    return whole ? [COUNTED_ROWS[field.id].loss![whole.length ? 'everything' : 'nothing']] : onlyWayStory(draft, field, context);
  }),
  ...placeStory(draft, context)
];

const isOpenAction = (draft: ManualEffectDraft, action: Action): boolean => draft.selectedActionIds.includes(action.id)
  && !action.fixedTarget && !action.targetInputId;

/** Fills in everything only one answer can fit, so the player is asked nothing they cannot decide. */
export const settleDecisions = (draft: ManualEffectDraft, given: DecisionContext): ManualEffectDraft => {
  let next = draft;
  for (let round = 0; round < 6; round += 1) {
    const before = next;
    const context = withLandings(next, given);
    for (const field of next.inputFields) {
      const counted = COUNTED_ROWS[field.id];
      const ids = wholeBagFor(counted, context);
      if (!ids || (String(next.inputValues[field.id] ?? '') === String(ids.length) && rowsOf(next, counted).join() === ids.join())) continue;
      next = setManualEffectInput(field.id, field.type === 'number' ? ids.length : String(ids.length))(next);
      next.actionTemplates.filter(action => counted.rows.test(action.id)).forEach((action, index) => {
        next = setManualEffectActionTarget(action.id, ids[index])(next);
      });
    }
    for (const field of next.inputFields) {
      if (field.type === 'condition' && field.id === 'condition-check' && next.inputValues[field.id] !== true) {
        next = setManualEffectInput(field.id, true, next.updatedAt)(next);
      }
      const way = onlyWay(next, field, context);
      if (way !== null && next.inputValues[field.id] !== way) next = setManualEffectInput(field.id, way)(next);
      if (field.type === 'target' && !String(next.inputValues[field.id] || '').trim()) {
        const places = landingsFor(field.id, context);
        if (places?.length === 1) next = setPlace(field.id, 'input', places[0])(next);
        else if (!places && field.id !== PARCEL_DELIVERY_ADDRESS_INPUT_ID && marksHere(`${field.label} ${field.helpText || ''}`, context)) {
          next = setPlace(field.id, 'input', context.here!)(next);
        }
      }
    }
    for (const action of next.actionTemplates) {
      if (!isOpenAction(next, action)) continue;
      const target = targetOf(next, action);
      if (action.targetType === 'inventory-item' && !hasNothingToLose(action, engineBag(context))) {
        const items = itemsFor(next, action, context);
        const only = items.length === 1 && (action.countTo || action.required) ? items[0].id : '';
        const inGroup = Object.values(COUNTED_ROWS).some(group => group.rows.test(action.id));
        if (only && target !== only && !inGroup && (action.countTo || !target)) next = setManualEffectActionTarget(action.id, only)(next);
      }
      if (action.targetType === 'location' && !target) {
        const places = landingsFor(action.id, context);
        if (places?.length === 1) next = setPlace(action.id, 'action', places[0])(next);
        else if (!places && action.kind === 'record-map-change' && marksHere(`${action.label} ${action.sourceText}`, context)) {
          next = setPlace(action.id, 'action', context.here!)(next);
        }
      }
    }
    if (next === before) break;
  }
  return next;
};

const reagentOf = (option: string) => {
  const segments = option.split(' · ');
  return segments.length === 3 || (segments.length === 4 && segments[3].startsWith('['))
    ? REAGENTS.find(row => row.canonicalName === segments[0]) : undefined;
};

const choiceLabel = (draft: ManualEffectDraft, option: string, index: number, options: readonly string[]): string => {
  const segments = option.split(' · ');
  const reagent = reagentOf(option);
  if (reagent) {
    // The effect decides which Part is worth taking, so every row carries it.
    const part = reagent.preparations.find(row => canonicalReagentPartOption(reagent.id, row.id) === option);
    const effects = part?.tags.map(row => `[${row.tag} ${row.value}]`).join(' ') || segments[3] || '';
    return `${formatReagentName(reagent)} — ${localizePreparationName(segments[1])} · ${localizePreparationMethod(segments[2])}${effects ? ` ${effects}` : ''}`;
  }
  if (draft.ownerType !== 'encounter') return localizeManualEffectOption(option);
  const encounter = ENCOUNTERS.find(row => row.id === draft.ownerId);
  const slug = (value: string) => (value.split(/\s+[—–-]\s+/u, 1)[0] || value).toLowerCase().replace(/[^a-z0-9가-힣]+/gu, ' ').trim();
  const sameOrder = options.length === draft.choices.length && options.every((row, at) => row === draft.choices[at]);
  const matched = encounter?.choices.find(choice => choice.label === option || slug(choice.label) === slug(option))
    || (sameOrder && encounter?.choices.length === options.length ? encounter.choices[index] : undefined);
  return localizeManualEffectOption(option, draft.ownerId, matched?.id);
};

const isHiddenField = (draft: ManualEffectDraft, field: Field, decidedId: string | undefined): boolean => (
  field.id === decidedId
  || HIDDEN_FIELDS.has(field.id)
  || field.type === 'card-reference'
  || field.type === 'follow-up-reference'
  || field.id === 'bet-result'
  || field.id === 'branch-beaten-season' && Boolean(draft.context.season)
  || field.id === 'printed-choice' && Boolean(draft.context.encounterChoiceId) && isPrintedResolutionInputSatisfied(field, draft.inputValues[field.id])
  || field.type === 'choice' && field.options?.length === 1 && draft.inputValues[field.id] === field.options[0]
);

const nearestPlaces = (places: DecisionPlace[], here: DecisionPlace | null): DecisionPlace[] => {
  if (here?.x === undefined || here.y === undefined) return places;
  const span = (place: DecisionPlace) => Math.hypot((place.x ?? 1e6) - here.x!, (place.y ?? 1e6) - here.y!);
  return [...places].sort((left, right) => span(left) - span(right));
};

const placeQuestion = (
  key: string,
  target: 'input' | 'action',
  source: { label: string; text: string; help?: string; required: boolean; value: string },
  draft: ManualEffectDraft,
  context: DecisionContext
): SceneQuestion => {
  const fixed = landingsFor(key, context);
  const elsewhere = context.places.filter(place => place.id !== context.here?.id);
  let near: DecisionPlace[];
  let far: DecisionPlace[] = [];
  if (fixed) near = fixed;
  else if (key === PARCEL_DELIVERY_ADDRESS_INPUT_ID) near = elsewhere.filter(place => place.hops === 4);
  else {
    // A new road leads somewhere not joined yet; anything else is looked up from the closest place outward.
    const open = NEW_PATH.test(source.text) ? elsewhere.filter(place => place.hops !== 1) : elsewhere;
    const sorted = nearestPlaces(open, context.here);
    near = sorted.slice(0, NEAR_PLACES);
    far = sorted.slice(NEAR_PLACES);
  }
  const picked = draft.mapTargetIds?.[key] || context.places.find(place => place.name === source.value || place.id === source.value)?.id || '';
  return {
    id: key,
    kind: 'pick',
    label: source.label,
    help: source.help,
    options: near.map(placeOption),
    farther: far.length > 0 ? far.map(placeOption) : undefined,
    value: picked,
    required: source.required,
    answered: Boolean(source.value.trim()),
    emptyReason: near.length === 0 ? '지도에서 갈 수 있는 곳을 찾지 못했어요.' : undefined,
    answer: id => {
      const place = context.places.find(row => row.id === id);
      return place ? setPlace(key, target, place) : current => current;
    }
  };
};

const QUESTION_WORDS: Record<string, string> = {
  'parcel-address': '소포에 적힌 주소는 어디인가요?',
  'toboggan-destination': '어디로 내려갈까요?',
  'clammy-payment': '진주 값으로 무엇을 낼까요?',
  'purchase-decision': '살까요?',
  'betting-opportunity-choice': '고치를 어떻게 할까요?',
  [BEE_KIND_BRANCH_INPUT_ID]: '벌을 어떻게 도울까요?',
  'bet-suit': '어느 애벌레에 걸까요?',
  'bet-wager': '장신구를 몇 개 걸까요?'
};
const questionFor = (key: string, label: string): string => QUESTION_WORDS[key] || (key.endsWith(':bee-kind:supply') ? '무엇으로 벌을 보살필까요?' : nameOf(label));

/** Everything still left to the player, in the order it is read. */
export const sceneQuestions = (draft: ManualEffectDraft, given: DecisionContext): SceneQuestion[] => {
  const context = withLandings(draft, given);
  const decidedId = decidedOutcome(draft)?.fieldId;
  const questions: SceneQuestion[] = [];
  const grouped: RegExp[] = [];
  for (const field of draft.inputFields) {
    if (isHiddenField(draft, field, decidedId)) continue;
    const value = draft.inputValues[field.id];
    const label = questionFor(field.id, field.label);
    const required = field.required || draft.actionTemplates.some(action => action.required && action.targetInputId === field.id);
    const answered = isPrintedResolutionInputSatisfied(field, value);
    const counted = COUNTED_ROWS[field.id];
    if (counted) {
      grouped.push(counted.rows);
      // Nothing to choose: the whole bag goes, and the story says so.
      if (wholeBagFor(counted, context)) continue;
      const rows = draft.actionTemplates.filter(action => counted.rows.test(action.id));
      const values = rows.map(row => targetOf(draft, row)).filter(Boolean);
      const sample = draft.actionTemplates.find(action => counted.rows.test(action.id))
        || setManualEffectInput(field.id, field.type === 'number' ? 1 : '1')(draft).actionTemplates.find(action => counted.rows.test(action.id));
      const items = context.bag.filter(row => matchesPrintedItemFilter(row.item, sample?.itemFilter));
      const weight = values.reduce((sum, id) => sum + Math.max(0, Number(context.bag.find(row => row.id === id)?.item.weight) || 0), 0);
      const enough = counted.loss?.weight;
      questions.push({
        id: field.id,
        kind: 'several',
        label: `${counted.label}${koreanParticle(counted.label, '을')} 고르세요`,
        help: enough ? `합쳐서 무게 ${enough} 이상 · 지금 고른 무게 ${Number(weight.toFixed(2))}` : '여러 개를 고를 수 있어요. 다시 누르면 빠져요.',
        // Every copy is its own row, so two of the same Part can both be handed over.
        options: items.flatMap(row => Array.from({ length: Math.max(1, row.item.quantity || 1) }, (_, copy) => ({
          value: `${row.id}#${copy}`, label: `${row.name}${row.item.weight ? ` — 무게 ${Number(Number(row.item.weight).toFixed(2))}` : ''}`
        }))),
        value: '',
        values: copiesOf(values),
        required: true,
        answered: values.length > 0 && (!enough || weight + 1e-9 >= enough),
        emptyReason: items.length === 0 ? '가방에 고를 물건이 없어요.' : undefined,
        answer: pressed => current => {
          const now = current.actionTemplates.filter(action => counted.rows.test(action.id)).map(row => targetOf(current, row)).filter(Boolean);
          const keys = copiesOf(now);
          const nextKeys = keys.includes(pressed) ? keys.filter(key => key !== pressed) : [...keys, pressed];
          const ids = nextKeys.map(key => key.slice(0, key.lastIndexOf('#')));
          const count = field.type === 'number' ? ids.length : String(ids.length);
          let next = setManualEffectInput(field.id, ids.length ? count : undefined)(current);
          next.actionTemplates.filter(action => counted.rows.test(action.id)).forEach((action, index) => {
            next = setManualEffectActionTarget(action.id, ids[index])(next);
          });
          return next;
        }
      });
      continue;
    }
    if (field.type === 'choice') {
      // Only one answer is possible, and it has been given; the story says why.
      if (!isAskedAnyway(field) && typeof value === 'string' && value !== '' && onlyWay(draft, field, context) === value) continue;
      const options = field.options || [];
      const stale = typeof value === 'string' && value !== '' && Boolean(paymentBlocked(draft, field, value, context));
      questions.push({
        id: field.id, kind: 'pick', label, help: field.helpText && !QUESTION_WORDS[field.id] ? localizeManualEffectValue(field.helpText) : undefined,
        options: options.map((option, index) => {
          const blocked = paymentBlocked(draft, field, option, context);
          return { value: option, label: choiceLabel(draft, option, index, options), ...(blocked ? { disabled: true, disabledReason: blocked } : {}) };
        }),
        // A save can hold an answer the traveller can no longer pay for.
        value: typeof value === 'string' && !stale ? value : '',
        required, answered: answered && !stale,
        reagents: options.some(option => Boolean(reagentOf(option))),
        told: field.id !== 'purchase-decision' && field.id !== 'bet-suit' && field.id !== 'bet-wager' && !options.some(option => Boolean(reagentOf(option))),
        answer: picked => setManualEffectInput(field.id, picked)
      });
    } else if (field.type === 'target') {
      // With a single place it can be, nothing is left to ask; the story says where.
      if (landingsFor(field.id, context)?.length === 1 && String(value || '').trim()) continue;
      questions.push(placeQuestion(field.id, 'input', { label, text: `${field.label} ${field.helpText || ''}`, required, value: String(value ?? '') }, draft, context));
    } else if (field.type === 'condition') {
      questions.push({
        id: field.id, kind: 'several', label: '해당하면 고르세요', options: [{ value: 'yes', label: nameOf(field.label) }],
        value: '', values: value === true ? ['yes'] : [], required, answered: value === true,
        answer: () => current => setManualEffectInput(field.id, current.inputValues[field.id] !== true)(current)
      });
    } else {
      questions.push({
        id: field.id, kind: field.type === 'number' ? 'number' : 'text', label,
        help: field.helpText ? localizeManualEffectValue(field.helpText) : undefined,
        options: [], value: String(value ?? ''), required, answered,
        answer: next => setManualEffectInput(field.id, field.type === 'number' ? (next === '' ? '' : Number(next)) : next)
      });
    }
  }

  const optional = draft.actionTemplates.filter(action => !action.required && !action.targetInputId);
  if (optional.length > 0) questions.push({
    id: 'optional-results', kind: 'several', label: '일어난 일이 있으면 고르세요', options: optional.map(action => ({ value: action.id, label: aftermathTick(draft, action) || nameOf(action.label) })),
    value: '', values: optional.filter(action => draft.selectedActionIds.includes(action.id)).map(action => action.id), required: false, answered: true,
    answer: id => current => setManualEffectActionSelected(id, !current.selectedActionIds.includes(id))(current)
  });

  for (const action of draft.actionTemplates) {
    if (!isOpenAction(draft, action) || grouped.some(rows => rows.test(action.id))) continue;
    const target = targetOf(draft, action);
    const label = questionFor(action.id, action.label);
    if (action.targetType === 'inventory-item') {
      if (action.countTo || hasNothingToLose(action, engineBag(context))) continue;
      const items = itemsFor(draft, action, context);
      if (action.required && items.length === 1 && target === items[0].id) continue;
      questions.push({
        id: action.id, kind: 'pick', label, options: items.map(row => ({ value: row.id, label: row.name })), value: target,
        required: true, answered: Boolean(target), emptyReason: items.length === 0 ? '여기에 맞는 물건이 가방에 없어요.' : undefined,
        answer: id => setManualEffectActionTarget(action.id, id)
      });
    } else if (action.targetType === 'timer') {
      if (context.timers.length < 2 || EVERY_TIMER.test(`${action.sourceText} ${action.label}`)) continue;
      questions.push({
        id: action.id, kind: 'pick', label, options: [{ value: '', label: '모든 타이머' }, ...context.timers.map(timer => ({ value: timer.id, label: timer.label }))],
        value: target, required: false, answered: true, answer: id => setManualEffectActionTarget(action.id, id || undefined)
      });
    } else if (action.targetType === 'location') {
      const places = landingsFor(action.id, context);
      if (places?.length === 1) continue;
      if (!places && action.kind === 'record-map-change' && target && draft.mapTargetIds?.[action.id] === context.here?.id) continue;
      questions.push(placeQuestion(action.id, 'action', { label, text: `${action.label} ${action.sourceText}`, required: true, value: target }, draft, context));
    } else if (action.targetType === 'free-text') {
      questions.push({
        id: action.id, kind: 'text', label, options: [], value: target, required: true, answered: Boolean(target.trim()),
        answer: next => setManualEffectActionTarget(action.id, next)
      });
    }
  }

  const newcomer = crowdedOutBy(draft, context);
  if (newcomer) {
    const leaving = String(draft.inputValues[COMPANION_PLACE_INPUT_ID] ?? '');
    const options = [
      ...context.companions!.map(row => ({ value: row.id, label: row.label })),
      { value: NEWCOMER_LEAVES, label: `새로 만난 ${newcomer}` }
    ];
    const value = options.some(option => option.value === leaving) ? leaving : '';
    questions.push({
      id: COMPANION_PLACE_INPUT_ID, kind: 'pick', label: '함께 다닐 자리가 없어요. 누가 숲으로 돌아갈까요?',
      options, value, required: true, answered: Boolean(value),
      answer: id => current => ({ ...current, inputValues: { ...current.inputValues, [COMPANION_PLACE_INPUT_ID]: id } })
    });
  }
  return questions;
};

const copiesOf = (ids: readonly string[]): string[] => {
  const seen = new Map<string, number>();
  return ids.map(id => {
    const copy = seen.get(id) || 0;
    seen.set(id, copy + 1);
    return `${id}#${copy}`;
  });
};

/** What the last button is still waiting for, said in the words of the question. */
export const missingAnswers = (questions: readonly SceneQuestion[]): string[] => questions
  .filter(question => question.required && !question.answered)
  .map(question => question.emptyReason ? '이대로는 이어 갈 수 없어요.' : `위에서 정해 주세요 · ${question.label}`);
