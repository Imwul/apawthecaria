import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import CharacterSheet from './CharacterSheet';

const sheet = (state: Record<string, unknown>) => renderToStaticMarkup(<CharacterSheet
  state={{ bio: { name: '모리' }, trinkets: [], patients: [], calendarMaxDays: 12, calendarDays: 0, journeyDestination: 'Aspengrace', journeyGoalTitle: 'Inspiration', ...state }}
  currentWeight={1} maxCarry={3} onNavigate={() => {}} onOpenPatient={() => {}} />);

describe('the journey on the character sheet', () => {
  it('shows where the journey goes and why while it lasts', () => {
    const html = sheet({ journeyActive: true, journey: { status: 'active' } });
    expect(html).toContain('목적지');
    expect(html).toContain('이번 여정의 목표');
  });

  it.each(['completed', 'abandoned'])('shows no goal or destination once the journey is %s, though the save still holds them', status => {
    const html = sheet({ journeyActive: false, downtimeRequired: true, journey: { status } });
    expect(html).not.toContain('목적지');
    expect(html).not.toContain('이번 여정의 목표');
    expect(html).toContain('여정을 마치고 쉬는 중이에요.');
  });
});
