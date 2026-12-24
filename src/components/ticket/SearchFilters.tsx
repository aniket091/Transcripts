'use client';

import { MultiSelect, type Choice } from '@/components/ui/MultiSelect';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import { useDismiss } from '@/components/ui/useDismiss';
import { DateField } from '@/components/ui/DateField';
import { Dropdown } from '@/components/ui/Dropdown';
import { Avatar } from '@/components/ui/Avatar';
import { Plus, Trash2, X } from 'lucide-react';
import { useTicket } from './TicketContext';
import { createPortal } from 'react-dom';
import { useRef, useState } from 'react';
import { dayText } from '@/lib/days';
import {
  joinSearch,
  knownFilters,
  noFilters,
  splitSearch,
  DAY_KEYS,
  SEARCH_WORDS,
  type DayKey,
  type SearchKey,
} from '@/lib/search';

interface DateRow {
  id: number;
  when: DayKey;
  day: string;
}

const WHEN: [DayKey, string][] = [
  ['before', 'Before'],
  ['after', 'After'],
  ['during', 'During'],
];
const HAS_NAMES = { link: 'Link', embed: 'Embed', file: 'File', image: 'Image', video: 'Video', sound: 'Sound' };

export function SearchFilters({
  query,
  leaving,
  onApply,
  onClose,
}: {
  query: string;
  leaving: boolean;
  onApply: (query: string) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const people = [...useTicket().members.values()];
  const { words, filters: typed } = splitSearch(query);
  const [filters, setFilters] = useState(() => knownFilters(typed, people));
  const [dates, setDates] = useState<DateRow[]>(() =>
    DAY_KEYS.flatMap((when) => filters[when].map((day) => ({ when, day }))).map((row, id) => ({ id, ...row })),
  );
  const addDate = useRef<HTMLButtonElement>(null);
  useDialogFocus(box, true);
  useDismiss(box, onClose);

  const set = (key: SearchKey) => (values: string[]) => setFilters((current) => ({ ...current, [key]: values }));
  const persons: Choice[] = people.map((member) => ({
    value: member.username,
    name: member.displayName,
    hint: member.username,
    icon: <Avatar src={member.avatar} size={20} />,
  }));
  const example = people.find((member) => !member.bot)?.username;
  const setDate = (index: number, change: Partial<DateRow>) =>
    setDates((rows) => rows.map((row, other) => (other === index ? { ...row, ...change } : row)));
  const apply = () => {
    const all = { ...filters };
    for (const key of DAY_KEYS) all[key] = [...new Set(dates.filter(({ when }) => when === key).map(({ day }) => day))];
    onApply(joinSearch(words, all));
  };

  return createPortal(
    <div className={leaving ? 'finder leaving' : 'finder'}>
      <div
        ref={box}
        className="finder-box filters-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filters-title"
        tabIndex={-1}
      >
        <header>
          <h2 id="filters-title">Filters</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close the filters">
            <X size={24} />
          </button>
        </header>
        <div className="filters-body">
          <MultiSelect
            label="From"
            description="Sent by any of the selected users"
            placeholder={example ? `ex. ${example}` : 'Any user'}
            choices={persons}
            values={filters.from}
            onChange={set('from')}
          />
          <MultiSelect
            label="Has"
            description="Includes any of the selected types of data"
            placeholder="Any content"
            choices={SEARCH_WORDS.has.map((value) => ({ value, name: HAS_NAMES[value] }))}
            values={filters.has}
            onChange={set('has')}
          />
          <MultiSelect
            label="Mentions"
            description="Mentions any of the selected users"
            placeholder={example ? `ex. ${example}` : 'Any user'}
            choices={persons}
            values={filters.mentions}
            onChange={set('mentions')}
          />
          <div className="filter-row" role="group" aria-label="Date">
            <span className="filter-label">Date</span>
            <p>When the message was sent</p>
            {dates.map(({ id, when, day }, index) => (
              <div key={id} className="date-row">
                <Dropdown
                  required
                  label="Before, after or during"
                  value={when}
                  options={WHEN}
                  onChange={(value) => setDate(index, { when: value as DayKey })}
                />
                <DateField label="Change the day" value={day} onChange={(value) => setDate(index, { day: value })} />
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Remove this date"
                  title="Remove this date"
                  onClick={() => {
                    setDates((rows) => rows.filter((row) => row.id !== id));
                    addDate.current?.focus();
                  }}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
            <button
              ref={addDate}
              type="button"
              className="filter-add"
              onClick={() =>
                setDates((rows) => [
                  ...rows,
                  { id: (rows.at(-1)?.id ?? 0) + 1, when: 'before', day: dayText(new Date()) },
                ])
              }
            >
              <Plus size={18} />
              Add date
            </button>
          </div>
          <MultiSelect
            label="Author type"
            description="Sent by any of the selected types of author"
            placeholder="ex. Bot"
            choices={[
              { value: 'user', name: 'User' },
              { value: 'bot', name: 'Bot' },
            ]}
            values={filters.author}
            onChange={set('author')}
          />
          <MultiSelect
            single
            label="Pinned"
            description="If the message is pinned or not"
            placeholder="ex. True"
            choices={[
              { value: 'true', name: 'True' },
              { value: 'false', name: 'False' },
            ]}
            values={filters.pinned}
            onChange={set('pinned')}
          />
        </div>
        <footer>
          <button
            type="button"
            className="finder-link"
            onClick={() => {
              setFilters(noFilters());
              setDates([]);
            }}
          >
            Clear filters
          </button>
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="button primary" onClick={apply}>
            Apply filters
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
