/** Whether the map is worked by finger (or on a phone-narrow page), where no key can be held down. */
export const mapByTouch = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  && window.matchMedia('(pointer: coarse), (max-width: 760px)').matches;

/** How long a finger rests on an empty spot before it means a new mark. */
export const HOLD_MS = 500;

/** How to leave a new mark on an empty spot, said for the hand that is reading it. */
/** The key held to leave a mark, by the name printed on this computer's keyboard. */
const markKey = () => typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? 'Command' : 'Ctrl';
export const newMarkHint = (touch: boolean, key = markKey()) => touch
  ? { caption: '이 탭은 지도를 고치는 자리입니다. 빈 자리를 길게 눌러 표시를 남기고, 이동 잠금 뒤에 끌어 자리를 고칩니다.',
    choose: '지도의 표시를 누르거나, 빈 자리를 길게 눌러 새 표시를 남기세요.', none: '아직 없습니다. 빈 자리를 길게 누르세요.', here: '길게 누른 빈 자리입니다.' }
  : { caption: `이 탭은 지도를 고치는 자리입니다. ${key} 키를 누른 채 빈 자리를 클릭해 표시를 남기고, 이동 잠금 뒤에 끌어 자리를 고칩니다.`,
    choose: `지도의 표시를 누르거나, ${key} 키를 누른 채 빈 자리를 클릭해 새 표시를 남기세요.`, none: '아직 없습니다.', here: '새 표시를 남길 자리입니다.' };
