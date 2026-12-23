/** A tick box drawn with lines, filled in once marked. Fonts draw ☐ and ☑ at their own size and height. */
export default function MarkBox({ on, says }: { on: boolean; /** For screen readers, where the words beside it do not say it. */ says?: string }) {
  return <>
    <i className={`mark-box${on ? ' is-on' : ''}`} aria-hidden="true" />
    {says && <span className="sr-only">{says}</span>}
  </>;
}
