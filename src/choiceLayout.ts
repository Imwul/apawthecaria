export interface ChoiceOption {
  value: string;
  label: string;
  /** What each printed condition or card brings, one line apiece. */
  lines?: ReadonlyArray<{ when: string; then: string }>;
  disabled?: boolean;
  disabledReason?: string;
}

export interface ChoiceRow extends ChoiceOption {
  title: string;
  detail: string;
}

/** Past this many options the list scrolls and offers a filter box. */
const FILTER_FROM = 13;
const COMPACT_TITLE = 11;

export const needsChoiceFilter = (options: readonly ChoiceOption[]) => options.length >= FILTER_FROM;

/**
 * Turns one-line option labels into rows: the "1. " numbering that only a drop-down needed goes
 * away, and whatever follows the first " · " becomes the smaller second line.
 */
export function layoutChoices(options: readonly ChoiceOption[]): { rows: ChoiceRow[]; compact: boolean } {
  const numbered = options.length > 0 && options.every((option, index) => option.label.startsWith(`${index + 1}. `));
  const rows = options.map((option, index) => {
    const text = numbered ? option.label.slice(`${index + 1}. `.length) : option.label;
    const cut = text.search(/ (?:·|—) /);
    return { ...option, title: cut > 0 ? text.slice(0, cut) : text, detail: cut > 0 ? text.slice(cut + 3) : '' };
  });
  return {
    rows,
    compact: rows.length > 2 && rows.every(row => row.title.length <= COMPACT_TITLE && row.detail.length <= COMPACT_TITLE && !row.disabledReason && !row.lines?.length)
  };
}
