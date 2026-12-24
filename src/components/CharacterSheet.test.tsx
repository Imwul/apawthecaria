import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import CharacterSheet from './CharacterSheet';

const sheet = (state: Record<string, unknown>, speed = 4) => renderToStaticMarkup(<CharacterSheet
  state={{ bio: { name: '모리' }, trinkets: [], patients: [], calendarMaxDays: 12, calendarDays: 0, journeyDestination: 'Aspengrace', journeyGoalTitle: 'Inspiration', ...state }}
  currentWeight={1} maxCarry={3} speed={speed} onNavigate={() => {}} onOpenPatient={() => {}} />);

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

describe('the Speed on the character sheet', () => {
  it('is the Speed the next Move uses, not the one the character was born with', () => {
    const speedShown = (speed: number) => sheet({ bio: { name: '모리', speed: 4 } }, speed).match(/속도<\/span><strong>(\d+)</)?.[1];
    expect(speedShown(5)).toBe('5');
    expect(speedShown(1)).toBe('1');
  });
});

describe('the Guild Reputation list', () => {
  it('draws its boxes instead of borrowing a font\'s, and says which rank is held', () => {
    const html = sheet({ reputation: 16 });
    expect(html).not.toMatch(/[☐☑]/);
    expect(html.match(/class="mark-box is-on"/g)).toHaveLength(1);
    expect(html).toMatch(/is-current"><i class="mark-box is-on" aria-hidden="true"><\/i><span class="sr-only">지금 등급: <\/span> 자리 잡음/);
  });
});
