import { readerGuideForPage } from '../rulebook/readerGuide';
import { RuleTagText } from './RuleTag';

/** The rule of one page in Korean. `title` is for places that have not named the rule already. */
export default function ReaderGuide({ page, title = false }: { page: number; title?: boolean }) {
  const guide = readerGuideForPage(page);
  if (!guide) return null;
  return <section className="reader-guide" aria-label={guide.title}>
    {title && <h3>{guide.title}</h3>}
    <ol>{guide.steps.map(step => <li key={step}><RuleTagText text={step} /></li>)}</ol>
    <p className="reader-guide__exception"><strong>예외와 주의</strong><br /><RuleTagText text={guide.exception} /></p>
  </section>;
}
