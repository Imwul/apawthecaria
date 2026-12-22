import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { layoutChoices, needsChoiceFilter, type ChoiceOption } from '../choiceLayout';
import { matchesCanonicalSearchText } from '../barterIngredientSelection';
import { RuleTagText } from './RuleTag';

/**
 * Every choice laid out on the page, one press each. Replaces drop-downs, so nothing has to be
 * opened before the player can see what there is to pick. Long lists get a filter box.
 */
export default function ChoiceList({ label, options, value, onChange, disabled = false, autoFocus = false, className = '' }: {
  /** Read out for the group; the visible question belongs to whoever renders the list. */
  label: string;
  options: readonly ChoiceOption[];
  /** A list of values lets several be picked; onChange then reports the one that was pressed. */
  value: string | readonly string[];
  onChange: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
}) {
  const id = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const choices = useMemo(() => layoutChoices(options), [options]);
  const filterable = needsChoiceFilter(options);
  const shown = filterable && query.trim()
    ? choices.rows.filter(row => matchesCanonicalSearchText(row.label, query))
    : choices.rows;
  const usable = shown.filter(row => !row.disabled);
  const several = typeof value !== 'string';
  const isPicked = (candidate: string) => several ? value.includes(candidate) : candidate === value;
  // One tab stop for the whole group: the picked option, or the first one that can be picked.
  const entry = usable.find(row => isPicked(row.value)) || usable[0];

  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const offset = ({ ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 } as Record<string, number>)[event.key];
    if (!offset || disabled || usable.length === 0) return;
    event.preventDefault();
    const focused = usable.findIndex(row => row.value === (document.activeElement as HTMLElement | null)?.dataset.choice);
    const next = usable[(Math.max(focused, 0) + offset + usable.length) % usable.length];
    if (!several) onChange(next.value);
    window.requestAnimationFrame(() => {
      const button = [...listRef.current?.querySelectorAll<HTMLButtonElement>('[data-choice]') || []].find(row => row.dataset.choice === next.value);
      button?.focus();
    });
  };

  return <div className={`choice-list${className ? ` ${className}` : ''}`}>
    {filterable && <div className="choice-list__filter">
      <label htmlFor={id}>이름으로 찾기</label>
      <input
        id={id}
        type="search"
        value={query}
        autoComplete="off"
        autoFocus={autoFocus}
        disabled={disabled}
        onChange={event => setQuery(event.target.value)}
        onKeyDown={event => {
          if (event.nativeEvent.isComposing || event.key !== 'Enter') return;
          // Enter while filtering picks the only match; it never confirms a choice out of sight.
          event.preventDefault();
          if (usable.length === 1) onChange(usable[0].value);
        }}
      />
      <small aria-live="polite">{shown.length === choices.rows.length ? `모두 ${shown.length}개` : `${shown.length}개 찾음`}</small>
    </div>}
    <div
      ref={listRef}
      role={several ? 'group' : 'radiogroup'}
      aria-label={label}
      className={`choice-list__options${choices.compact ? ' choice-list__options--compact' : ''}${filterable ? ' choice-list__options--scroll' : ''}`}
      onKeyDown={step}
    >
      {shown.map(row => {
        const selected = isPicked(row.value);
        return <button
          key={row.value}
          type="button"
          role={several ? 'checkbox' : 'radio'}
          data-choice={row.value}
          aria-checked={selected}
          tabIndex={several || row === entry ? 0 : -1}
          autoFocus={autoFocus && !filterable && row === entry}
          disabled={disabled || row.disabled}
          className={`choice-list__option${selected ? ' is-selected' : ''}`}
          onClick={() => onChange(row.value)}
        >
          <strong><RuleTagText text={row.title} /></strong>
          {row.detail && <small><RuleTagText text={row.detail} /></small>}
          {row.disabledReason && <em>지금은 고를 수 없어요 · {row.disabledReason}</em>}
        </button>;
      })}
      {shown.length === 0 && <p className="choice-list__empty">{query.trim() ? '맞는 이름이 없어요. 다른 낱말로 찾아보세요.' : '고를 수 있는 항목이 없어요.'}</p>}
    </div>
  </div>;
}

/**
 * A choice list for forms that read their fields by id when a button is pressed: the picked value
 * sits in a hidden input, where the drop-down of the same id used to be.
 */
export function ChoiceField({ id, label, options, defaultValue = '' }: {
  id: string;
  label: string;
  options: readonly ChoiceOption[];
  defaultValue?: string;
}) {
  const [picked, setPicked] = useState(defaultValue);
  const value = options.some(option => option.value === picked) ? picked : defaultValue;
  return <>
    <input type="hidden" id={id} value={value} readOnly />
    <ChoiceList label={label} options={options} value={value} onChange={setPicked} />
  </>;
}
