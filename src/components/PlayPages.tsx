import { useState, type ReactNode } from 'react';
import { StoryLines } from './CareParts';
import { SceneStatusLine, type SceneStatus } from './EncounterScene';
import { Act, type ClinicAct } from './PatientClinic';

/** A window that was closed half-way: what it was about, and one button back into it. */
export function LeftOffPage({ status, picture, title, note, act }: {
  status: SceneStatus; picture?: ReactNode; title: string; note: string; act: ClinicAct;
}) {
  return <div className="clinic road">
    <div className="clinic__status"><SceneStatusLine status={status} /></div>
    <section className="clinic__who" aria-label="하던 일">
      <div className="road__here">
        <h3>{title}</h3>
        <p>{note}</p>
        <Act act={act} primary />
      </div>
      {picture}
    </section>
  </div>;
}

/** A finished case from an older save that still waits for its last words. */
export function CaseClosing({ status, patient, ailment, cured, consequence, note, onDone }: {
  status: SceneStatus; patient: string; ailment: string; cured: boolean; consequence?: string;
  /** What the player already wrote, exactly as written. */
  note: string;
  onDone: (note: string, dear: boolean) => void;
}) {
  const [words, setWords] = useState(note);
  const [dear, setDear] = useState(false);
  return <div className="clinic road">
    <div className="clinic__status"><SceneStatusLine status={status} /></div>
    <section className="road__here" aria-label="진료 기록">
      <h3>{patient}</h3>
      <p>{ailment} · {cured ? '다 나았어요' : '끝내 낫지 못했어요'}</p>
      <StoryLines lines={consequence ? [consequence] : []} />
    </section>
    <label className="encounter-scene__memory">
      <span>남기고 싶은 기억 <small>비워도 괜찮아요</small></span>
      <textarea id="patient-archive-note" rows={4} value={words} onChange={event => setWords(event.target.value)} />
    </label>
    <label className="market__bypass"><input type="checkbox" checked={dear} onChange={event => setDear(event.target.checked)} /> 이 인연을 마음에 깊이 품어 두기</label>
    <footer className="journey-foot"><span>기록은 일지에 남아요.</span>
      <button type="button" className="btn-cozy-primary" onClick={() => onDone(words, dear)}>다음</button></footer>
  </div>;
}

/** What the rules also leave open here, after everything the page itself asks. */
export function OtherWays({ ways }: { ways: readonly ClinicAct[] }) {
  return ways.length === 0 ? null : <section className="clinic road other-ways" aria-label="다른 할 일">
    <h4>다른 일을 할까요?</h4>
    {ways.map(way => <Act key={way.label} act={way} />)}
  </section>;
}
