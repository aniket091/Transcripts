'use client';

import { useCallback, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useDismiss } from './useDismiss';


const MENU_WIDTH = 220;

export function Dropdown({
  label,
  value,
  options,
  required,
  onChange,
}: {
  label: string;
  value: string;
  options: [value: string, name: string][];
  required?: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [toRight, setToRight] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(box, close);

  const choices: [string, string][] = required ? options : [['', 'Any'], ...options];
  const showMenu = useCallback((menu: HTMLElement | null) => menu?.scrollIntoView({ block: 'nearest' }), []);
  const show = () => {
    const left = box.current?.getBoundingClientRect().left ?? 0;
    setToRight(left + MENU_WIDTH > window.innerWidth - 16);
    setActive(
      Math.max(
        0,
        choices.findIndex(([choice]) => choice === value),
      ),
    );
    setOpen(true);
  };
  const pick = (choice: string) => {
    onChange(choice);
    setOpen(false);
  };
  const move = (index: number) => {
    setActive(index);
    document.getElementById(`${id}-${index}`)?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (!open) {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      show();
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
    } else if (event.key === 'Enter' || event.key === ' ') pick(choices[active]![0]);
    else if (event.key === 'ArrowDown') move((active + 1) % choices.length);
    else if (event.key === 'ArrowUp') move((active - 1 + choices.length) % choices.length);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(choices.length - 1);
    else return;
    event.preventDefault();
  };

  return (
    <div
      ref={box}
      className="dropdown"
      onKeyDown={onKeyDown}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}
    >
      <button
        type="button"
        className={value && !required ? 'range active' : 'range'}
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
      >
        <span>{options.find(([choice]) => choice === value)?.[1] ?? label}</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div
          ref={showMenu}
          id={`${id}-menu`}
          className={toRight ? 'dropdown-menu to-right' : 'dropdown-menu'}
          role="listbox"
          aria-label={label}
        >
          {choices.map(([choice, name], index) => (
            <div
              key={choice}
              id={`${id}-${index}`}
              role="option"
              aria-selected={choice === value}
              className={index === active ? 'search-option active' : 'search-option'}
              onPointerDown={(event) => event.preventDefault()}
              onPointerMove={() => index !== active && setActive(index)}
              onClick={() => pick(choice)}
            >
              <span className="search-query">{name}</span>
              {choice === value && <Check size={16} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
