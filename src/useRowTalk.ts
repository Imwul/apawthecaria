import { useEffect, useRef, useState } from 'react';
import { RowTalk, type RowTalkView } from './rowTalk';

/** `campaign` names the save a question was asked about: once that moves on, the question no longer holds. */
export function useRowTalk(campaign: string): { talk: RowTalk; shown: RowTalkView | null } {
  const [shown, setShown] = useState<RowTalkView | null>(null);
  const [talk] = useState(() => new RowTalk(setShown));
  const asked = useRef<{ question: RowTalkView['question']; campaign: string } | null>(null);
  const question = shown?.question || null;
  useEffect(() => {
    if (!question) asked.current = null;
    else if (asked.current?.question !== question) asked.current = { question, campaign };
    else if (asked.current.campaign !== campaign) talk.stop();
  }, [question, campaign, talk]);
  return { talk, shown };
}
