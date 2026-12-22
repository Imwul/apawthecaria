/** Browser side of sending a memo or a backup: the share sheet when the device has one, a download otherwise. */
import packageText from '../../package.json?raw';
import type { Delivery, OutgoingFile } from './memoReport';

const toFile = (file: OutgoingFile) => new File([file.content], file.name, { type: file.type });

export function downloadFile(file: OutgoingFile) {
  const blob = file.content instanceof Blob ? file.content : new Blob([file.content], { type: `${file.type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const browserDelivery: Delivery = {
  canShare: files => typeof navigator.share === 'function' && typeof navigator.canShare === 'function'
    && navigator.canShare({ files: files.map(toFile) }),
  share: files => navigator.share({ files: files.map(toFile), title: 'Apawthecaria 메모' }),
  download: downloadFile,
};

/** Which build of the app wrote the memo: the package version and the names of the loaded script files. */
export function appInfo() {
  let version = '';
  try { version = String(JSON.parse(packageText).version ?? ''); } catch { /* keep empty */ }
  let scripts: string[] = [];
  try {
    scripts = Array.from(document.querySelectorAll('script[src]'))
      .map(script => (script.getAttribute('src') || '').split('?')[0].split('/').pop() || '').filter(Boolean);
  } catch { /* keep empty */ }
  return { version, mode: import.meta.env.MODE, scripts };
}
