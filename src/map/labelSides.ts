/** Half the widest name plate, and its height with the mark under it. */
const HALF_PLATE = 100;
const PLATE_HEIGHT = 72;

/**
 * The name plate of the Journey's destination sits above its mark. Near the edge of what is in view it
 * moves to the side, or below the mark, where all of it can be read.
 */
export const labelSides = (mark: { left: number; top: number }, view: { width: number; height: number }): string => [
  mark.left < HALF_PLATE ? 'is-left-edge' : mark.left > view.width - HALF_PLATE ? 'is-right-edge' : '',
  mark.top < PLATE_HEIGHT ? 'is-below' : ''
].filter(Boolean).join(' ');
