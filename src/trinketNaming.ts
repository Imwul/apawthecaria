/** Naming trinkets: which ones still carry the label the app gave them, and how a name is kept
 * in step with the trinket's record in the cabinet. */

/** What the opening bag holds until the player says what the keepsake is (p.12). */
export const STARTING_MEMENTO = '기념품 (Memento)';

const AUTOMATIC_TRINKET_LABELS = new Set([
  STARTING_MEMENTO,
  '강제 계절 휴식 · 약제소 수입',
  '쉬는 동안 약제소에서 번 장신구',
  '길드 서비스 장신구',
  '담보 판매 장신구',
  '도구 개조 장신구',
  '도구 구매 장신구',
  '도구 수리 장신구',
  '떠나기 장신구',
  '물물교환 장신구',
  '사교 조우 장신구',
  '수동 판정 장신구',
  '약제소 계절 수입 장신구',
  '약제소 시설 장신구',
  '약제소 아젠다 장신구',
  '식료품 저장고에서 얻은 장신구',
  '영구적 결과',
  '조우에서 얻은 장신구',
  '직접 판정 장신구',
  '휴식기 장신구'
]);

/** True while a trinket only has the label the app filled in when it was received. */
export const isUnnamedTrinket = (name: string | undefined): name is string => Boolean(name) && (
  AUTOMATIC_TRINKET_LABELS.has(name!)
  || / (?:보상|정산)(?: 장신구)?$/.test(name!)
);

export const cleanMemoryName = (name: string) =>
  name.replace(/\s*\([^)]*\)/g, '').replace(/\s*\[[^\]]*\]/g, '').trim();

const MEMENTO_NAME_LIMIT = 40;

/** The keepsake note answers "what is it, and why does it matter?", so its first sentence is the name. */
export const mementoTrinketName = (note: string | undefined): string => {
  const line = (note || '').split('\n').map(row => row.trim()).find(Boolean) || '';
  const sentence = line.split(/[.!?。…](?:\s|$)/)[0].trim() || line;
  return sentence.length > MEMENTO_NAME_LIMIT ? `${sentence.slice(0, MEMENTO_NAME_LIMIT).trimEnd()}…` : sentence;
};

interface TrinketRecordLike { id: string; sourceId: string; name: string; count: number; story: string; spent: boolean }

/** Renames one carried trinket and its record, so the cabinet does not keep the old label beside the new name. */
export const renameTrinket = <T extends { trinkets: string[]; trinketArchive?: TrinketRecordLike[] }>(
  state: T,
  index: number,
  name: string,
  story?: string
): T => {
  const previous = state.trinkets[index];
  const nextName = name.trim();
  if (previous === undefined || !nextName || previous === nextName) return state;
  const trinkets = state.trinkets.map((row, position) => position === index ? nextName : row);
  const archive = state.trinketArchive;
  const recordIndex = archive?.findIndex(row => !row.spent && (row.name === previous || row.name === cleanMemoryName(previous))) ?? -1;
  if (!archive || recordIndex < 0) return { ...state, trinkets };
  const record = archive[recordIndex];
  const named = { ...record, name: cleanMemoryName(nextName) || nextName, count: 1, story: story?.trim() || record.story };
  // Several trinkets received together share one record; only one of them gets this name.
  const trinketArchive = record.count > 1
    ? [
        { ...named, id: `${record.id}:named:${record.count}`, sourceId: `${record.sourceId}:named:${record.count}` },
        ...archive.map((row, position) => position === recordIndex ? { ...row, count: row.count - 1 } : row)
      ]
    : archive.map((row, position) => position === recordIndex ? named : row);
  return { ...state, trinkets, trinketArchive };
};

/** The keepsake described during character creation is the trinket in the bag, not a second one to describe later. */
export const nameStartingMemento = <T extends { trinkets: string[]; trinketArchive?: TrinketRecordLike[] }>(
  state: T,
  note: string | undefined
): T => {
  const name = mementoTrinketName(note);
  const index = state.trinkets.indexOf(STARTING_MEMENTO);
  return name && index >= 0 ? renameTrinket(state, index, name, note) : state;
};
