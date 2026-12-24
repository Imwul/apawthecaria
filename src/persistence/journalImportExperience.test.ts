import { describe, expect, it, vi } from 'vitest';
import { appFunction, appSource, partOf } from '../appFunctionTestkit';
import { isRecognizableCampaignSave } from './campaignSave';

const fixture = () => {
  const readers: FakeReader[] = [];
  class FakeReader {
    result = '';
    onload?: () => void;
    onerror?: () => void;
    readAsText = vi.fn();
    constructor() { readers.push(this); }
    gives(text: string) { this.result = text; this.onload?.(); }
  }
  const applyImportedCampaignState = vi.fn();
  const showAlert = vi.fn();
  const handle = appFunction<(event: object) => void>('handleCampaignImportFile', {
    FileReader: FakeReader, campaignImportSequenceRef: { current: 0 }, isRecognizableCampaignSave,
    migrateCampaignSave: (value: unknown) => ({ ok: true, state: value }), applyImportedCampaignState, showAlert
  });
  return { handle, readers, applyImportedCampaignState, showAlert, event: { target: { value: 'C:\\fakepath\\qa.json', files: [{}] } } };
};

describe('backup and restore in 기록 · 설정', () => {
  it('clears the selected file before reading so a failed same-file selection can retry', () => {
    const { handle, readers, applyImportedCampaignState, event } = fixture();
    handle(event);
    expect(event.target.value).toBe('');
    readers[0].gives('{broken');
    expect(applyImportedCampaignState).not.toHaveBeenCalled();
    handle(event);
    readers[1].gives('{"bio":{"name":"Recovered"}}');
    expect(applyImportedCampaignState).toHaveBeenCalledWith({ bio: { name: 'Recovered' } });
  });

  it('reports a file read error and preserves the current campaign', () => {
    const { handle, readers, applyImportedCampaignState, showAlert, event } = fixture();
    handle(event);
    readers[0].onerror?.();
    expect(showAlert).toHaveBeenCalledWith(expect.stringContaining('지금 기록은 그대로'));
    expect(applyImportedCampaignState).not.toHaveBeenCalled();
  });

  it('does nothing after a cancelled file chooser', () => {
    const { handle, readers } = fixture();
    handle({ target: { value: '', files: [] } });
    expect(readers).toEqual([]);
  });

  it('keeps the latest selection when file reads finish in reverse order', () => {
    const { handle, readers, applyImportedCampaignState, showAlert, event } = fixture();
    handle(event);
    handle(event);
    readers[1].gives('{"bio":{"name":"Latest"}}');
    readers[0].gives('{"bio":{"name":"Earlier"}}');
    readers[0].onerror?.();
    expect(applyImportedCampaignState).toHaveBeenCalledOnce();
    expect(applyImportedCampaignState).toHaveBeenCalledWith({ bio: { name: 'Latest' } });
    expect(showAlert).not.toHaveBeenCalled();
  });

  it('is the only place that offers either once the character exists', () => {
    expect(appSource.match(/onClick=\{handleExportBackup\}/g)).toHaveLength(1);
    const journal = appSource.slice(appSource.indexOf('function JournalsView('));
    expect(journal).not.toMatch(/\.json|JSON\.parse|백업/);
    expect(partOf('handleExportBackup')).toContain('flushWorkflowDrafts');
  });
});
