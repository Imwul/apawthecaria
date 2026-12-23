// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { readFileSync } from 'node:fs';
// @ts-expect-error Vitest runs this source audit in Node; the app build intentionally exposes browser types only.
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const appSource = readFileSync(fileURLToPath(new URL('./App.tsx', import.meta.url)), 'utf8');
describe('Home campaign resume regression guards', () => {
  it('clears campaign-scoped reference, journal, filter, and forage drafts when replacing the campaign', () => {
    expect(appSource).toContain('const resetCampaignScopedUi = useCallback(() => {');
    expect(appSource).toContain('setHerbariumViewState(initialHerbariumViewState())');
    // A card on the table belongs to the campaign it was drawn in.
    expect(appSource).toMatch(/const resetCampaignScopedUi = useCallback\(\(\) => \{[\s\S]*?setForageOpening\(null\);[\s\S]*?\}, \[/);
    expect(appSource).toContain("setAilmentFilter('')");
    expect(appSource).toContain('initialSetupRouted.current = false');
    expect(appSource).toContain('officialMapDefaultsLoaded.current = false');
    expect(appSource).toContain('}, [campaignReadyForOfficialMap, campaignUiEpoch]);');
    expect(appSource).toContain('key={`journals-${campaignUiEpoch}`}');
    expect(appSource).toContain('key={`atlas-${campaignUiEpoch}`}');
    expect(appSource).toContain('settleControlledPromptResolver(controlledPromptResolverRef, null)');
  });

  it('keeps Character record folds open across same-campaign tab round-trips and resets them with a replaced campaign', () => {
    expect(appSource).toContain('const [bioRecordFolds, setBioRecordFolds] = useState<BioRecordFoldState>(initialBioRecordFoldState);');
    expect(appSource).toContain('recordFolds={bioRecordFolds}');
    expect(appSource).toContain('setRecordFolds={setBioRecordFolds}');
    expect(appSource).toContain('open={recordFolds.profile}');
    expect(appSource).toContain('open={recordFolds.extended}');
    expect(appSource).toContain('open={recordFolds.methods}');
    expect(appSource).toContain('setBioRecordFolds(initialBioRecordFoldState())');
  });

});
