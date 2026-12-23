import { useState } from 'react';
import type { ChoiceOption } from '../choiceLayout';
import ChoiceList from './ChoiceList';
import { Chosen } from './CareParts';

export interface StandInEffect { tag: string; value: number }

export interface StandInAnswer {
  effect: StandInEffect;
  kind: 'make-do' | 'replacement';
  name: string;
  method: string;
  source: 'forage' | 'barter';
}

const effectText = (effect: StandInEffect) => `[${effect.tag} ${effect.value}]`;

/** When nothing suitable grows nearby (p.30): one question after another, down the page. */
export default function StandInForm({ title, effects, methods, direct, onAnswer }: {
  title: string;
  effects: readonly StandInEffect[];
  methods: readonly ChoiceOption[];
  /** A house rule that puts the stand-in straight into the Bag. */
  direct: boolean;
  onAnswer: (answer: StandInAnswer) => void;
}) {
  const [open, setOpen] = useState(false);
  const [effect, setEffect] = useState<StandInEffect | null>(effects.length === 1 ? effects[0] : null);
  const [kind, setKind] = useState<StandInAnswer['kind'] | null>(null);
  const [name, setName] = useState('');
  const [method, setMethod] = useState('');
  const start = () => { setOpen(false); setEffect(effects.length === 1 ? effects[0] : null); setKind(null); setName(''); setMethod(''); };
  const answer = (source: StandInAnswer['source'], chosen = kind) => {
    if (!effect || !chosen) return;
    onAnswer({ effect, kind: chosen, name: name.trim(), method: method || 'USED', source });
    start();
  };
  const named = kind === 'make-do' || (kind === 'replacement' && Boolean(name.trim()) && Boolean(method));
  return <details className="foraging-scene__fold" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{title}</summary>
    {!effect ? <><h4>어떤 약효를 대신할까요?</h4>
      <ChoiceList decides label="대신할 약효" value="" options={effects.map((row, index) => ({ value: String(index), label: effectText(row) }))}
        onChange={value => setEffect(effects[Number(value)])} /></>
      : <Chosen onUndo={effects.length > 1 && !kind ? () => setEffect(null) : undefined}>{effect.tag} {effect.value}을 대신할 재료</Chosen>}
    {effect && !kind && <><h4>어떻게 대신할까요?</h4>
      <ChoiceList decides label="대신하는 방법" value="" onChange={value => {
        const next = value as StandInAnswer['kind'];
        setKind(next);
        if (direct) answer('forage', next);
      }} options={[
        { value: 'make-do', label: `있는 재료로 버티기 — 도감에 있는 재료 가운데 더 센 ${effectText({ ...effect, value: effect.value + 1 })}을 찾아요.` },
        { value: 'replacement', label: `새 재료 떠올리기 — 이름과 만드는 법을 직접 정해요. 희귀도 12, 무게 2/3이에요.` }
      ]} /></>}
    {effect && kind && <Chosen onUndo={() => { setKind(null); setMethod(''); }}>{kind === 'make-do' ? '있는 재료로 버티기' : '새 재료 떠올리기'}</Chosen>}
    {kind === 'replacement' && <>
      <label className="clinic__field">새 재료의 이름
        <input type="text" value={name} placeholder="예: 안개버섯" onChange={event => setName(event.target.value)} /></label>
      <h4>어떻게 써서 약을 만드나요?</h4>
      <ChoiceList label="만드는 법" value={method} options={methods} onChange={setMethod} />
    </>}
    {kind && !named && <p>{name.trim() ? '만드는 법을 골라 주세요.' : '이름을 적어 주세요.'}</p>}
    {named && <><h4>어디서 구할까요?</h4>
      <ChoiceList decides label="구할 곳" value="" onChange={value => answer(value as StandInAnswer['source'])} options={[
        { value: 'forage', label: '채집해서 찾기' }, { value: 'barter', label: '물물교환으로 구하기' }
      ]} /></>}
  </details>;
}
