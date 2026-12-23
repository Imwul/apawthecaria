import { useState } from 'react';

/** A quiet button that asks once more, in its own place, before anything is thrown away. */
export default function AskOnce({ label, question, yes, no = '그대로 두기', onYes }: {
  label: string; question: string; yes: string; no?: string; onYes: () => void;
}) {
  const [asked, setAsked] = useState(false);
  return asked ? <div className="ask-once" role="group" aria-label={label}>
    <p>{question}</p>
    <div>
      <button type="button" className="btn-cozy-secondary" onClick={() => { setAsked(false); onYes(); }}>{yes}</button>
      <button type="button" className="btn-cozy-secondary" autoFocus onClick={() => setAsked(false)}>{no}</button>
    </div>
  </div> : <button type="button" className="clinic__quiet" onClick={() => setAsked(true)}>{label}</button>;
}
