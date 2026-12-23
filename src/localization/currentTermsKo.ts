/**
 * Words the glossary (TERMS.md) replaced. Saves written before the change still hold the old
 * ones in app-owned text and in unfinished answers, so those are read through this function.
 * Never apply it to a name or a sentence the player wrote.
 */
const AFTER_FINAL_CONSONANT: Readonly<Record<string, string>> = {
  가: '이', 는: '은', 를: '을', 와: '과', 와의: '과의', 라: '이라', 랑: '이랑', 며: '이며',
  나: '이나', 든: '이든', 다: '이다', 고: '이고', 였: '이었', 예요: '이에요'
};
const PARTICLE = '(?:(와의|예요|[가는를와로라랑며나든다고])(?![가-힣])|(라)(?=[면도고는서니기])|(였))?';
const BEHEMOTH = new RegExp(`(?:거대(?:한)? ?야수|거수|베[헤히]모스)${PARTICLE}`, 'g');
const BEAST = new RegExp(`(?:야수|맹수)${PARTICLE}`, 'g');

const replaceTerm = (text: string, pattern: RegExp, term: string, ro: string): string =>
  text.replace(pattern, (_match, ending?: string, stem?: string, past?: string) => {
    const particle = ending || stem || past || '';
    return term + (particle === '로' ? ro : AFTER_FINAL_CONSONANT[particle] || particle);
  });

export const currentTermsKo = (text: string): string =>
  replaceTerm(replaceTerm(text, BEHEMOTH, '큰짐승', '으로'), BEAST, '동물', '로')
    .replace(/배낭/g, '가방')
    .replace(/질병|병증/g, '질환')
    .replace(/Guild Reputation/g, '길드 명성');
