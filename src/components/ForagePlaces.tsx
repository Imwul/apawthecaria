import ChoiceList from './ChoiceList';

export interface ForagePlace {
  id: string;
  /** The place, then what going there costs. */
  label: string;
  /** What it promises for each effect still needed. */
  lines?: ReadonlyArray<{ when: string; then: string }>;
  /** Why it cannot be searched now. */
  blocked?: string;
}

export interface ForagePlaceGroup { title: string; note?: string; places: readonly ForagePlace[] }

/** Where to search, before any card is drawn. Pressing a place goes there. */
export default function ForagePlaces({ groups, onGo }: { groups: readonly ForagePlaceGroup[]; onGo: (id: string) => void }) {
  return <>{groups.filter(group => group.places.length > 0).map(group => <section key={group.title} className="forage-places" aria-label={group.title}>
    <h4>{group.title}</h4>
    {group.note && <p>{group.note}</p>}
    <ChoiceList
      decides
      label={group.title}
      value=""
      options={group.places.map(place => ({
        value: place.id,
        label: place.label,
        lines: place.blocked ? undefined : place.lines,
        disabled: Boolean(place.blocked),
        disabledReason: place.blocked
      }))}
      onChange={onGo}
    />
  </section>)}</>;
}
