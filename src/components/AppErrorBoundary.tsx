import { Component, useState, type ErrorInfo, type ReactNode } from 'react';
import { describeFailure, recordProblem } from './errorLog';
import { downloadFile } from './memoDelivery';
import { buildBackupFile, type StorageLike } from './memoReport';
import { requestMemo } from './memoSignal';

const browserStorage = (): StorageLike | null => { try { return window.localStorage; } catch { return null; } };

/** The calm screen shown instead of a blank page. It only reads the saved record; it never changes it. */
export function ErrorScreen({ error, storage = browserStorage(), onReload = () => window.location.reload(), onDownload = downloadFile, onMemo }: {
  error: unknown;
  storage?: StorageLike | null;
  onReload?: () => void;
  onDownload?: (file: { name: string; type: string; content: string }) => void;
  onMemo?: () => void;
}) {
  const [note, setNote] = useState('');
  const hasRecord = Boolean(buildBackupFile(storage));
  const backUp = () => {
    // Read again at the moment of the tap so the file is the record as it is stored right now.
    const backup = buildBackupFile(storage);
    if (!backup) { setNote('이 기기에 저장된 기록을 찾지 못했어요.'); return; }
    try {
      onDownload({ name: backup.name, type: 'application/json', content: backup.text });
      setNote(`백업 파일을 받았어요: ${backup.name}`);
    } catch {
      setNote('백업 파일을 만들지 못했어요. 메모 남기기를 눌러 주세요. 메모에도 기록이 함께 담겨요.');
    }
  };
  return <main className="app-error">
    <section className="app-error__sheet" role="alert">
      <h1>{hasRecord ? '기록은 안전해요' : '화면이 멈췄어요'}</h1>
      <p>{describeFailure(error)}</p>
      <p className="app-error__hint">{hasRecord
        ? '지금까지 쓴 기록은 이 기기에 그대로 남아 있어요. 다시 열어도 멈추면 백업을 받아 두고 메모를 남겨 주세요.'
        : '아직 이 기기에 저장된 기록이 없어서 잃은 것은 없어요. 다시 열어도 멈추면 메모를 남겨 주세요.'}</p>
      <div className="app-error__actions">
        <button type="button" className="memo-primary" onClick={onReload}>다시 열기</button>
        <button type="button" className="memo-plain" onClick={backUp} disabled={!hasRecord}>백업 받기</button>
        <button type="button" className="memo-plain" onClick={onMemo}>메모 남기기</button>
      </div>
      <p className="app-error__note" role="status">{note}</p>
    </section>
  </main>;
}

type BoundaryState = { error: unknown; failed: boolean; componentStack: string };

/** Catches a render error anywhere in the app, and a failed load of the app itself. */
export default class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null, failed: false, componentStack: '' };

  static getDerivedStateFromError(error: unknown): Partial<BoundaryState> {
    return { error, failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    recordProblem('screen', error, info?.componentStack ?? '');
    this.setState({ componentStack: info?.componentStack ?? '' });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { error, componentStack } = this.state;
    const known = error as { message?: string; stack?: string } | null;
    return <ErrorScreen error={error} onMemo={() => requestMemo({
      error: { message: String(known?.message ?? error), stack: known?.stack, componentStack },
    })} />;
  }
}
