'use client';

import { HeaderPopout } from './HeaderPopout';
import type { TicketDTO } from '@/lib/types';
import { ClipboardList } from 'lucide-react';
import { FormAnswers } from './FormCard';

export function FormPopout({ ticket, leaving, onClose }: { ticket: TicketDTO; leaving: boolean; onClose: () => void }) {
  return (
    <HeaderPopout
      menu="form"
      label="Form answers"
      leaving={leaving}
      onClose={onClose}
      header={
        <>
          <ClipboardList size={18} />
          Form answers
        </>
      }
    >
      <div className="form-popout">
        <FormAnswers ticket={ticket} full />
      </div>
    </HeaderPopout>
  );
}
