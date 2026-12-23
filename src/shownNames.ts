import { placeWordsKo } from './placeNames';

/**
 * Names the app itself once wrote into saves with words the glossary has since replaced (TERMS.md).
 * The saved value is never touched, because rules and choices are found again by it; only what is
 * shown changes. A name the player typed is always shown as it is.
 */
export const UNNAMED_PATIENT = '이름을 정하지 않은 동물';
const OLD_UNNAMED = '이름을 정하지 않은 야수';

export const patientDisplayName = (name?: string): string => {
  const saved = String(name || '').trim();
  return !saved || saved === '이름 없는 환자' || saved === OLD_UNNAMED ? UNNAMED_PATIENT : saved;
};

/** A line the app wrote into the journal: only its own label and the names it gave are read anew. */
export const appLineKo = (line: string): string => placeWordsKo(line.split(OLD_UNNAMED).join(UNNAMED_PATIENT).replace(/^병증:/gmu, '질환:'));

/** A Familiar's help is saved by its name, so the old name stays the key and only the label is new. */
export const familiarBenefitLabel = (name: string): string => name.replace(/^용감한 동반자/u, '용감한 길동무');

/** ‘현명한 장사꾼 길동무’, but not ‘용감한 길동무 길동무’. */
export const familiarHelper = (name: string): string => {
  const role = familiarBenefitLabel(name).replace(/\s*\([^()]*\)\s*$/u, '');
  return role.endsWith('길동무') ? role : `${role} 길동무`;
};
