export const GUILD_REPUTATION_RANKS = [
  { minimum: 35, label: '신뢰받음' },
  { minimum: 25, label: '신망 있음' },
  { minimum: 15, label: '자리 잡음' },
  { minimum: 0, label: '무명' }
] as const;

export type GuildReputationRank = (typeof GUILD_REPUTATION_RANKS)[number]['label'];

export const guildReputationRank = (reputation: number): GuildReputationRank =>
  GUILD_REPUTATION_RANKS.find(rank => reputation >= rank.minimum)?.label || '무명';

const PRINTED_RANKS: ReadonlyArray<readonly [RegExp, GuildReputationRank]> = [
  [/\bTrusted\b/g, '신뢰받음'],
  [/\bUpstanding\b/g, '신망 있음'],
  [/\bEstablished\b/g, '자리 잡음'],
  [/\bUnknown\b/g, '무명']
];

const HANGUL = /[가-힣]/;
const BARE_STAT = /^\W*Guild\s+Reputation\s*(?:[+−-]?\s*\d+)?\W*$/i;

/**
 * Keep the rulebook's named stat and its four ranks in one Korean form (TERMS.md).
 * Older saves and the generated translation fallback can contain several English,
 * Korean or hybrid spellings; normalising only those explicit rule-term shapes
 * avoids rewriting ordinary narrative uses of "명성".
 */
export const normalizeGuildReputationTerms = (value: string): string => {
  // A printed English sentence is a lookup key for its translation; only the bare stat is a label.
  if (!HANGUL.test(value) && !BARE_STAT.test(value)) {
    return value.replace(/\b(?:the\s+)?Guild(?:'s|’s)\s+Reputation\b/gi, 'Guild Reputation');
  }
  let text = value
    .replace(/\bGuild\s+(?:길드(?:의)?\s*)?(?:명성|신뢰도|평판)(?=\s|[이가은는을를과와,:.!?]|$)/gi, '길드 명성')
    .replace(/\b(?:the\s+)?Guild(?:'s|’s)\s+Reputation\b/gi, '길드 명성')
    .replace(/\bGuild\s+Reputation\b/gi, '길드 명성')
    .replace(/(?:치유\s+)?길드(?:의)?\s*(?:명성|신뢰도|평판|명예)/g, '길드 명성')
    .replace(/(?:길드|Guild)\s*(?:레벨|등급|Level)(?=\s|[이가은는을를과와,:.!?]|$)/gi, '길드 명성')
    .replace(/길드(?:는|가|은|이)\s*(\d+)\s*(?:명성|평판)(?=\s|[을를은는이가,:.!?]|$)/g, '길드 명성 $1')
    .replace(/(\d+)\s*(?:명성|평판)(?=\s|[을를은는이가,:.!?]|$)/g, '길드 명성 $1')
    .replace(/(?<!길드 )(?:명성|평판)\s*([+−-]?\d+)(?=\s|점|개|[을를은는이가,:.!?]|$)/g, '길드 명성 $1')
    .replace(/(?<!길드 )(?:명성|평판)(을|를|은|는|이|가)\s*(?=(?:얻|잃|받|올|내리|높|낮|증가|감소|획득|추가|차감|변환|돌려받))/g, '길드 명성$1 ');

  // Known machine-translation forms for the four printed ranks. Keep these
  // replacements anchored to the stat name so ordinary Korean adjectives are
  // never rewritten.
  text = text
    .replace(/길드 명성(?:을|를)?\s*신뢰하는 경우/g, '길드 명성이 신뢰받음인 경우')
    .replace(/길드 명성(?:이|가)?\s*신뢰할 수 있는(?=\s*경우)/g, '길드 명성이 신뢰받음인')
    .replace(/길드 명성(?:이|가)?\s*(?:똑바로 서 있으면|굳건하다면)/g, '길드 명성이 신망 있음이면')
    .replace(/길드 명성(?:이|가)?\s*(?:직립 상태|직립|명망 높음)/g, '길드 명성이 신망 있음')
    .replace(/길드 명성(?:이|가)?\s*(?:인지도 있음|확립)/g, '길드 명성이 자리 잡음')
    .replace(/길드 명성(?:이|가)?\s*신뢰할 수 있음/g, '길드 명성이 신뢰받음')
    .replace(/길드 명성(?:이|가)?\s*미등록/g, '길드 명성이 무명')
    .replace(/길드 명성(?:이|가)?\s*알 수 없(?:는 경우|음)/g, '길드 명성이 무명인 경우')
    .replace(/길드 명성(?:이|가)?\s*최소한 알려진(?: 경우)?/g, '길드 명성이 자리 잡음 이상인 경우');

  // An English rank is a rule term only in a line that names the stat.
  if (text.includes('길드 명성')) {
    for (const [pattern, label] of PRINTED_RANKS) text = text.replace(pattern, label);
  }

  return text
    .replace(/길드 명성 ([+−-]?\d+)개/g, '길드 명성 $1')
    .replace(/길드 명성(?:을|를)?\s*([+−-]\d+)/g, '길드 명성 $1')
    .replace(/길드 명성가(?![가-힣])/g, '길드 명성이')
    .replace(/길드 명성를/g, '길드 명성을')
    .replace(/길드 명성는/g, '길드 명성은')
    .replace(/길드 명성로(?![가-힣])/g, '길드 명성으로')
    .replace(/길드 명성와/g, '길드 명성과');
};

/**
 * Canonical rule-owned copy may use the shortened English name or omit
 * "길드" from a stat reference entirely. This broader pass is only for
 * trusted UI copy; never apply it to prose supplied by the player.
 */
export const normalizeCanonicalGuildReputationTerms = (value: string): string =>
  HANGUL.test(value)
    ? normalizeGuildReputationTerms(
        normalizeGuildReputationTerms(value)
          .replace(/\b(?:Guild\s+)?Reputation\b/gi, '길드 명성')
          .replace(/(?<!길드 )(?:명성|신뢰도|평판)/g, '길드 명성')
      )
    : normalizeGuildReputationTerms(value.replace(/\b(?:Guild\s+)?Reputation\b/gi, 'Guild Reputation'));
