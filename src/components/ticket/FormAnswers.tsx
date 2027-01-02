'use client';

import { CircleDot, SquareCheck, type LucideIcon } from 'lucide-react';
import { Markdown } from '@/components/message/Markdown';
import type { FormAnswer, TicketDTO } from '@/lib/types';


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

export function FormAnswers({ ticket }: { ticket: TicketDTO }) {
  return ticket.formAnswers.map((answer) => {
    const options =
      answer.questionStyle !== 'TextInput' && !PREFIXES[answer.questionStyle] && !!answer.selectedOptions?.length;
    const text = options ? '' : answerText(answer);
    return (
      <div key={answer.id} className="answer">
        <div className="answer-question">{answer.question}</div>
        <div className="answer-text">
          {options ? <Options answer={answer} /> : <Markdown text={text || '*no answer*'} />}
        </div>
      </div>
    );
  });
}
