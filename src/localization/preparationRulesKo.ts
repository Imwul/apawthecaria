import { localizeSeasonLabel } from './gameplayKo';

const PRINTED: Record<string, string> = {
  'Cooked fruit can add PRESERVED to any remedy; FAIR 2 applies to consumed remedies.': '요리해 넣으면 어떤 치료제든 보존할 수 있습니다. FAIR 2는 먹는 치료제에만 더합니다.',
  'Remove all FAIR and FOUL tags from a consumed remedy.': '마시는 치료제를 걸러 FAIR와 FOUL을 모두 없앱니다.',
  'Draw a card after filtering; discard the sand on Clubs or Spades.': '거른 뒤 카드를 뽑아 ♣나 ♠가 나오면 이 모래를 버립니다.',
  'Regain the single use each time you Move On.': '다음 곳으로 떠날 때마다 다시 한 번 쓸 수 있습니다.',
  'When Bartering, swap this shell for the equivalent of 3 Trinkets.': '물물교환할 때 장신구 3개 값으로 칩니다.',
  'Burnjuice can be used to DISTILL any Plant Reagent Part.': '이 즙으로 식물 영약재의 어떤 부위든 증류할 수 있습니다.'
};

/** What the book prints beside a Part: when it can be Foraged, what it brings on, what else it is good for (p.127–151). */
export const localizePreparationRule = (text: string): string => {
  if (PRINTED[text]) return PRINTED[text];
  const season = text.match(/can only be Foraged in (\w+)(?: and (\w+))?\.$/);
  if (season) return `${season.slice(1).filter(Boolean).map(localizeSeasonLabel).join('과 ')}에만 채집할 수 있습니다.`;
  const causes = text.match(/^This preparation causes ([A-Z]+ \d)(?: and ([A-Z]+ \d))?\.$/);
  if (causes) return `대신 ${causes.slice(1).filter(Boolean).join(', ')} 증상을 일으킵니다.`;
  const given = text.match(/^Can be given to the Orebeaters for (\d) (?:Guild )?Reputation or (\d) Trinket\.$/);
  if (given) return `광석을 두드리는 길드(Orebeaters)에 주면 길드 명성 ${given[1]} 또는 장신구 ${given[2]}개를 받습니다.`;
  return text;
};
