'use client';

import { AnyEmoji, EmojiText } from './Emoji';
import { Time } from '@/components/ui/Time';
import type { PollDTO } from '@/lib/types';


export function Poll({ poll }: { poll: PollDTO }) {
  const total = poll.answers.reduce((sum, answer) => sum + answer.votes, 0);
  const top = Math.max(0, ...poll.answers.map((answer) => answer.votes));
  const ended = poll.finalized || (!!poll.expiresAt && new Date(poll.expiresAt).valueOf() < Date.now());
  return (
    <div className="poll">
      <div className="poll-question">
        <EmojiText text={poll.question} />
      </div>
      <div className="poll-hint">{poll.multiselect ? 'Select one or more answers' : 'Select one answer'}</div>
      <div className="poll-answers">
        {poll.answers.map((answer) => {
          const share = total ? Math.round((answer.votes / total) * 100) : 0;
          const winner = ended && top > 0 && answer.votes === top;
          return (
            <div key={answer.id} className={winner ? 'poll-answer winner' : 'poll-answer'}>
              <span className="poll-fill" style={{ width: `${share}%` }} />
              {answer.emoji && <AnyEmoji emoji={answer.emoji} />}
              <span className="poll-text">
                <EmojiText text={answer.text} />
              </span>
              <span className="poll-votes">
                {answer.votes} {answer.votes === 1 ? 'vote' : 'votes'}
                <b>{share}%</b>
              </span>
            </div>
          );
        })}
      </div>
      <div className="poll-footer">
        {total} {total === 1 ? 'vote' : 'votes'} ·{' '}
        {ended ? (
          'Poll closed'
        ) : poll.expiresAt ? (
          <>
            ends <Time date={poll.expiresAt} style="R" />
          </>
        ) : (
          'open'
        )}
        {!poll.finalized && (
          <span title="Discord sends the final count when a poll ends. Until then, votes are as last saved.">
            {' '}
            · as last saved
          </span>
        )}
      </div>
    </div>
  );
}
