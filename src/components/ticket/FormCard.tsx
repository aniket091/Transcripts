'use client';

import { CircleDot, SquareCheck, type LucideIcon } from 'lucide-react';
import { Markdown } from '@/components/message/Markdown';
import type { FormAnswer, TicketDTO } from '@/lib/types';
import { useTicket } from './TicketContext';

const LONG_TEXT = 400;
const LONG_LINES = 6;

const PREFIXES: Record<string, string> = { RoleSelect: '<@&', MemberSelect: '<@', ChannelSelect: '<#' };
const OPTION_ICONS: Record<string, LucideIcon> = { RadioGroup: CircleDot, CheckboxGroup: SquareCheck };

function answerText(answer: FormAnswer): string {
  if (answer.questionStyle === 'TextInput') return answer.answer ?? '';
  return (answer.selectedOptions ?? []).map((value) => `${PREFIXES[answer.questionStyle]}${value}>`).join(', ');
}

function Options({ answer }: { answer: FormAnswer }) {
  const Icon = OPTION_ICONS[answer.questionStyle];
  return (
    <ul className={Icon ? 'answer-options column' : 'answer-options'}>
      {(answer.labels ?? answer.selectedOptions ?? []).map((label, index) => (
        <li key={index}>
          {Icon && <Icon size={16} />}
          {label}
        </li>
      ))}
    </ul>
  );
}

export function FormAnswers({ ticket, full = false }: { ticket: TicketDTO; full?: boolean }) {
  return ticket.formAnswers.map((answer) => {
    const options =
      answer.questionStyle !== 'TextInput' && !PREFIXES[answer.questionStyle] && !!answer.selectedOptions?.length;
    const text = options ? '' : answerText(answer);
    const long = !full && (text.length > LONG_TEXT || text.split('\n').length > LONG_LINES);
    return (
      <div key={answer.id} className={long ? 'answer long' : 'answer'}>
        <div className="answer-question">{answer.question}</div>
        <div className="answer-text">
          {options ? <Options answer={answer} /> : <Markdown text={text || '*no answer*'} />}
        </div>
        {long && (
          <label className="answer-toggle">
            <input type="checkbox" className="visually-hidden" />
            <span>Show more</span>
            <span>Show less</span>
          </label>
        )}
      </div>
    );
  });
}

export function FormCard({ ticket }: { ticket: TicketDTO }) {
  const { members } = useTicket();
  if (!ticket.formAnswers.length) return null;
  const opener = members.get(ticket.createdById)?.displayName;
  return (
    <section className="form-card" aria-label="Form answers">
      <h2>{opener ? `${opener}'s answers` : 'Form answers'}</h2>
      <FormAnswers ticket={ticket} />
    </section>
  );
}
