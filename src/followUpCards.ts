import { fixedEncounterRemediesFor } from './encounterRemedyIntegration';
import { getRuleCardValue } from './rules/cards';
import type { EncounterOutcomeCard } from './rules';
import { inferExplicitSecondaryCardCount, type SecondaryDrawCard } from './secondaryCardHistory';

interface EncounterCardSource {
  id?: string;
  title?: string;
  prompt?: string;
  text?: string;
  choices?: Array<{ id: string; label?: string }>;
}

/** A contest between the traveller and somebody else, in the order the cards are drawn. */
interface CardContest {
  owners: string[];
  mine: boolean[];
  score: 'best' | 'sum';
}

export interface FollowUpCardPlan {
  /** Cards to draw before the result can be settled; grows by a round after every tie. */
  count: number;
  /** Whose card each draw is. Missing for plain single draws. */
  owners: string[];
  /** The printed action works without the draw (What Remains: investigate or only borrow). */
  optional: boolean;
  /** Cards that decide the result: the last round, with every card's side marked. */
  deciding: EncounterOutcomeCard[];
  /** How a contest is read: the single best card, or both totals. */
  score?: CardContest['score'];
  /** The printed result may ask for cards past `count` (a conditional later draw). */
  mayDrawMore: boolean;
  /** The previous round ended level, so both sides draw again. */
  tied: boolean;
  hint: string;
}

const contest = (mine: readonly string[], theirs: readonly string[], score: CardContest['score'] = 'best'): CardContest => ({
  owners: [...mine, ...theirs],
  mine: [...mine.map(() => true), ...theirs.map(() => false)],
  score
});

const numbered = (name: string, count: number): string[] => (
  Array.from({ length: count }, (_, index) => `${name} ${index + 1}`)
);

const contestFor = (key: string, toolIds: readonly string[]): CardContest | null => {
  const weapons = toolIds.filter(id => id === 'crossbow' || id === 'weapon').length;
  const armed = toolIds.includes('crossbow');
  switch (key) {
    case 'travel-loch-5-6/grabby-paws': return contest(['내 카드'], ['물고기']);
    case 'travel-loch-j-spring/race': return contest(['내 카드'], numbered('새', 2));
    case 'travel-loch-j-summer/ship-to-ship-combat':
      return contest(['내 카드', ...(armed ? ['내 석궁'] : [])], numbered('해적', 2), 'sum');
    case 'travel-meadow-9-10-winter/challenge-accepted': return contest(['내 카드'], numbered('다른 동물', 3));
    case 'foraging-bog-8/vigilante': return contest(['내 카드'], ['강도']);
    case 'foraging-bog-9-summer/run':
    case 'foraging-bog-10-autumn/run': return contest(['내 카드'], ['깔따구 떼']);
    case 'foraging-bog-m-autumn/instant-trial':
      return contest(['내 카드'], ['사슴', ...Array.from({ length: weapons }, (_, index) => `사슴 (내 무기 ${index + 1})`)]);
    case 'foraging-forest-j-autumn/nut-hunt': return contest(['내 카드'], numbered('다른 동물', 2));
    case 'foraging-forest-m-winter/flee': return contest(['내 카드'], ['추방자']);
    case 'foraging-mountain-10-autumn/blood-to-blood':
      return contest(['내 카드', ...numbered('내 무기', weapons)], numbered('늑대', 2), 'sum');
    case 'foraging-mountain-8/scrap': {
      const base = contest(['내 카드'], numbered('강도', 2));
      return armed && toolIds.includes('bolts')
        ? { ...base, owners: [...base.owners, '내 석궁'], mine: [...base.mine, true] }
        : base;
    }
    default: return null;
  }
};

const scoreOf = (cards: readonly EncounterOutcomeCard[], mine: boolean, score: CardContest['score']): number => {
  const values = cards.filter(card => Boolean(card.mine) === mine).map(card => card.value);
  return score === 'sum' ? values.reduce((total, value) => total + value, 0) : Math.max(0, ...values);
};

/** Positive when the traveller is ahead, 0 when level. */
export const contestGap = (cards: readonly EncounterOutcomeCard[], score: CardContest['score'] = 'best'): number => (
  scoreOf(cards, true, score) - scoreOf(cards, false, score)
);

/** p.186 The Not-Cat: every lost comparison asks for one more card. */
const notCatOwners = (cards: readonly EncounterOutcomeCard[]): string[] => {
  const owners = ['내 카드', '고양이 아닌 것'];
  if (cards.length < 2 || cards[0].value >= cards[1].value) return owners;
  owners.push('맞서는 카드');
  if (cards.length < 3 || cards[0].value + cards[2].value >= cards[1].value) return owners;
  return [...owners, '갇힌 시간'];
};

const NAMED_DRAWS: Record<string, { owners: string[]; optional?: boolean; hint?: string }> = {
  'travel-forest-a-2/*': { owners: ['피어난 식물'] },
  // p.82 “Draw a card to determine what lurks below”: the choice row names only the results.
  'travel-loch-3-4/*': { owners: ['물속'] },
  'foraging-loch-10-spring/*': { owners: ['도둑맞은 물품'], hint: '카드 값만큼 가방을 세어 닿은 물품을 잃습니다.' },
  'foraging-meadow-6/going-for-broke': { owners: ['첫 번째 손길', '욕심낸 손길'] },
  'foraging-titan-7/attend-to-the-remains': {
    owners: ['조사 카드'], optional: true, hint: '조사하려면 한 장을 뽑으세요. 도구만 빌린다면 뽑지 않아도 됩니다.'
  },
  // The heron fight may hand the traveller one more card, so level totals stay a table call.
  'foraging-bog-m-winter/bold': {
    owners: ['내 카드', '왜가리 1', '왜가리 2'], hint: '내가 고슴도치보다 크다면 한 장을 더 뽑아 내 합계에 더하세요.'
  }
};

const asksForCard = (value?: string): boolean => (
  /(?:\bdraw\b[^.!?\n]{0,48}\bcards?\b|\bdraw\s+from\s+(?:the\s+)?deck\b|\bpull\b[^.!?\n]{0,32}\bcards?\b|카드[^.!?\n]{0,24}뽑)/i.test(value || '')
);

const printedDraw = (encounter: EncounterCardSource, choiceId: string | undefined): { count: number; mayDrawMore: boolean } => {
  const choices = encounter.choices || [];
  const choice = choices.find(row => row.id === choiceId) || (choices.length === 1 ? choices[0] : undefined);
  const text = choice
    ? choice.label || ''
    : choices.length > 1 ? '' : `${encounter.title || ''} ${encounter.prompt || ''} ${encounter.text || ''}`;
  return {
    count: asksForCard(text) ? inferExplicitSecondaryCardCount(text) || 1 : 0,
    mayDrawMore: /\b(?:another|again|until|additional|more)\b[^.!?]{0,40}\bcards?\b|\bdraw(?:ing)?\s+(?:another|again|more)\b|(?:한 장 더|다시|계속)[^.!?]{0,12}뽑/i.test(text)
  };
};

/**
 * The one place that decides which follow-up cards an Encounter branch needs.
 * The dialog, the resolver and the outcome sheet all read it, so a result can
 * never ask for a card the player has no slot to draw.
 */
export const followUpCardPlan = (input: {
  encounter: EncounterCardSource | null | undefined;
  choiceId: string | undefined;
  cards: readonly SecondaryDrawCard[];
  toolIds: readonly string[];
}): FollowUpCardPlan | null => {
  const { encounter, toolIds } = input;
  if (!encounter?.id) return null;
  const choiceId = input.choiceId || (encounter.choices?.length === 1 ? encounter.choices[0].id : undefined);
  const key = `${encounter.id}/${choiceId || ''}`;
  const cards: EncounterOutcomeCard[] = input.cards.map(card => ({ suit: card.suit, value: getRuleCardValue(card) }));
  const game = contestFor(key, toolIds);
  if (game) {
    const size = game.owners.length;
    const roundAt = (index: number) => cards.slice(index * size, (index + 1) * size)
      .map((card, position) => ({ ...card, mine: game.mine[position] }));
    let round = 0;
    while (cards.length >= (round + 1) * size && contestGap(roundAt(round), game.score) === 0) round += 1;
    return {
      count: (round + 1) * size,
      owners: Array.from({ length: round + 1 }, () => game.owners).flat(),
      optional: false,
      mayDrawMore: false,
      deciding: roundAt(round),
      score: game.score,
      tied: round > 0 && cards.length < (round + 1) * size,
      hint: round > 0 && cards.length < (round + 1) * size ? '서로 비겼습니다. 양쪽 모두 다시 뽑아 겨루세요.' : ''
    };
  }
  if (key === 'foraging-titan-5/flee-and-resolve') {
    const owners = notCatOwners(cards);
    return { count: owners.length, owners, optional: false, mayDrawMore: false, deciding: cards, tied: false, hint: '' };
  }
  const named = NAMED_DRAWS[key] || NAMED_DRAWS[`${encounter.id}/*`];
  const remedyCards = fixedEncounterRemediesFor({ id: encounter.id, choices: encounter.choices }, choiceId)[0]?.trigger.cardCount || 0;
  const printed = named ? { count: 0, mayDrawMore: false } : printedDraw(encounter, choiceId);
  const count = Math.max(named?.owners.length || 0, remedyCards, printed.count);
  if (count === 0) return null;
  const heronExtra = key === 'foraging-bog-m-winter/bold';
  return {
    count,
    owners: heronExtra && cards.length > 3 ? [...named.owners, '내 덩치'] : named?.owners || [],
    optional: Boolean(named?.optional),
    mayDrawMore: heronExtra ? cards.length < 4 : printed.mayDrawMore,
    deciding: heronExtra ? cards.map((card, index) => ({ ...card, mine: index === 0 || index === 3 })) : cards,
    tied: false,
    hint: named?.hint || ''
  };
};
