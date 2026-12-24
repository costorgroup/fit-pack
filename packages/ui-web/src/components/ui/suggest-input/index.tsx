'use client';

import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { Input } from '../input';
import { SList, SMessage, SOption, SSpin, SStatus, SWrap } from './styles';
import type { TSuggestInputProps, TSuggestion } from './types';

type TState<T> =
  | { status: 'idle' | 'searching' | 'failed'; options: readonly T[] }
  | { status: 'ready'; options: readonly T[] };

const DELAY_MS = 200;

/** Text field that offers matches while the customer types (ARIA combobox with a list). */
export const SuggestInput = <T extends TSuggestion>({
  search,
  onSelect,
  textOf = (s) => s.label,
  texts,
  minLength = 2,
  delayMs = DELAY_MS,
  ...inputProps
}: TSuggestInputProps<T>) => {
  const listId = useId();
  const [text, setText] = useState('');
  const [{ status, options }, setState] = useState<TState<T>>({ status: 'idle', options: [] });
  const [isOpen, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const running = useRef<{ timer: number; request: AbortController } | null>(null);

  const stop = () => {
    if (!running.current) return;
    window.clearTimeout(running.current.timer);
    running.current.request.abort();
    running.current = null;
  };
  useEffect(() => stop, []);

  const type = (next: string) => {
    stop();
    setText(next);
    const query = next.trim();
    if (query.length < minLength) {
      setOpen(false);
      setState({ status: 'idle', options: [] });
      return;
    }
    // The last matches stay on screen while the next ones are on the way.
    setState((s) => ({ status: 'searching', options: s.options }));
    setOpen(true);
    const request = new AbortController();
    const timer = window.setTimeout(() => {
      search(query, request.signal).then(
        (found) => {
          if (request.signal.aborted) return;
          setActive(0);
          setState({ status: 'ready', options: found });
        },
        () => {
          if (!request.signal.aborted) setState({ status: 'failed', options: [] });
        },
      );
    }, delayMs);
    running.current = { timer, request };
  };

  const choose = (option: T) => {
    stop();
    setText(textOf(option));
    setOpen(false);
    setState({ status: 'idle', options: [] });
    onSelect(option);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      // Never submits the form around it; a half-typed address is not an answer.
      event.preventDefault();
      if (isOpen && status === 'ready' && options[active]) choose(options[active]);
    } else if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      setOpen(false);
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && options.length > 0) {
      event.preventDefault();
      if (!isOpen) setOpen(true);
      else {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        setActive((active + step + options.length) % options.length);
      }
    }
  };

  const message =
    status === 'searching'
      ? texts.searching
      : status === 'failed'
        ? texts.failed
        : status === 'ready' && options.length === 0
          ? texts.empty
          : null;

  return (
    <SWrap>
      <Input
        {...inputProps}
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen && options.length > 0}
        aria-controls={listId}
        aria-activedescendant={isOpen && options[active] ? `${listId}-${active}` : undefined}
        value={text}
        onChange={(e) => type(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => status !== 'idle' && setOpen(true)}
        onBlur={() => setOpen(false)}
        endAdornment={status === 'searching' ? <SSpin aria-hidden="true" /> : undefined}
      />
      {/* Always in the page, so screen readers announce every change of it. */}
      <SStatus role="status">{isOpen && message}</SStatus>
      {/* Pressing inside the list must not take the focus from the field. */}
      <SList
        hidden={!isOpen || (!message && options.length === 0)}
        onMouseDown={(e) => e.preventDefault()}
      >
        {message && <SMessage aria-hidden="true">{message}</SMessage>}
        <ul
          id={listId}
          role="listbox"
          aria-label={inputProps.label}
          data-stale={status === 'searching'}
        >
          {options.map((option, i) => (
            <SOption
              key={option.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(option)}
            >
              {option.label}
              {option.description && <small>{option.description}</small>}
            </SOption>
          ))}
        </ul>
      </SList>
    </SWrap>
  );
};
