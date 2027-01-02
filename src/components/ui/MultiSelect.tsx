'use client';

import { useCallback, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { SEARCH_INPUT } from './searchInput';
import { useDismiss } from './useDismiss';


export interface Choice {
  value: string;
  name: string;
  hint?: string;
  icon?: ReactNode;
}

export function MultiSelect({
  label,
  description,
  placeholder,
  choices,
  values,
  single,
  onChange,
}: {
  label: string;
  description: string;
  placeholder: string;
  choices: Choice[];
  values: string[];
  single?: boolean;
  onChange: (values: string[]) => void;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const close = useCallback(() => {
    setOpen(false);
    setText('');
  }, []);
  useDismiss(box, close);
  const showMenu = useCallback((menu: HTMLElement | null) => menu?.scrollIntoView({ block: 'nearest' }), []);

  const wanted = text.trim().toLowerCase();
  const shown = choices.filter(({ name, hint }) => `${name}\n${hint ?? ''}`.toLowerCase().includes(wanted));
  const toggle = (value: string) => {
    const without = values.filter((other) => other !== value);
    const added = single ? [value] : [...values, value];
    onChange(without.length < values.length ? without : added);
    setText('');
    if (single) setOpen(false);
  };
  const move = (index: number) => {
    setActive(index);
    document.getElementById(`${id}-${index}`)?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Backspace') {
      if (!text && values.length) onChange(values.slice(0, -1));
      return;
    }
    if (event.key === 'Escape') {
      if (!open) return;
      event.stopPropagation();
      close();
    } else if (event.key === 'Enter' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!open) {
        setActive(0);
        setOpen(true);
      } else if (event.key === 'Enter') {
        if (shown[active]) toggle(shown[active].value);
      } else if (shown.length) move((active + (event.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length);
    } else return;
    event.preventDefault();
  };

  return (
    <div className="filter-row">
      <label htmlFor={`${id}-input`}>{label}</label>
      <p id={`${id}-hint`}>{description}</p>
      <div
        ref={box}
        className="multi"
        onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && close()}
      >
        <div
          className={open ? 'multi-field open' : 'multi-field'}
          onMouseDown={(event) => event.target !== input.current && event.preventDefault()}
          onClick={() => {
            input.current?.focus();
            setActive(0);
            setOpen(!open || !!text);
          }}
        >
          {values.map((value) => {
            const choice = choices.find((other) => other.value === value);
            return (
              <span key={value} className="chip">
                {choice?.icon}
                <span>{choice?.name ?? value}</span>
                <button
                  type="button"
                  aria-label={`Remove ${choice?.name ?? value}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    input.current?.focus();
                    toggle(value);
                  }}
                >
                  <X size={14} />
                </button>
              </span>
            );
          })}
          <input
            {...SEARCH_INPUT}
            ref={input}
            id={`${id}-input`}
            name="filter"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setActive(0);
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
            placeholder={values.length ? undefined : placeholder}
            role="combobox"
            aria-describedby={`${id}-hint`}
            aria-expanded={open}
            aria-controls={`${id}-menu`}
            aria-autocomplete="list"
            aria-activedescendant={open && shown[active] ? `${id}-${active}` : undefined}
          />
          <ChevronDown size={20} />
        </div>
        {open && (
          <div ref={showMenu} className="multi-menu">
            <div id={`${id}-menu`} role="listbox" aria-label={label} aria-multiselectable={!single}>
              {shown.map(({ value, name, hint, icon }, index) => (
                <div
                  key={value}
                  id={`${id}-${index}`}
                  role="option"
                  aria-selected={values.includes(value)}
                  className={index === active ? 'search-option active' : 'search-option'}
                  onMouseDown={(event) => event.preventDefault()}
                  onPointerMove={() => index !== active && setActive(index)}
                  onClick={() => toggle(value)}
                >
                  {icon}
                  <span className="search-query">{name}</span>
                  {hint && <span className="multi-hint">{hint}</span>}
                  <span className={single ? 'tick round' : 'tick'} />
                </div>
              ))}
            </div>
            {!shown.length && <p>Nothing matches.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
