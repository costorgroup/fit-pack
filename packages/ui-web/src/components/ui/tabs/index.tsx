'use client';

import { type KeyboardEvent, useId, useRef } from 'react';
import { SList, SPanel, STab } from './styles';
import type { TTabsProps } from './types';

/**
 * Tabs (WAI-ARIA): one tab stop, arrow keys / Home / End move between tabs and select them.
 * Only the selected panel is rendered.
 */
export const Tabs = <TValue extends string>({
  label,
  tabs,
  value,
  onChange,
  minPanelHeight,
}: TTabsProps<TValue>) => {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(
    0,
    tabs.findIndex((t) => t.value === value),
  );
  const move = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = tabs.length - 1;
    const next =
      event.key === 'ArrowRight'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    onChange(tabs[next]!.value);
    refs.current[next]?.focus();
  };
  const current = tabs[index];
  return (
    <div>
      <SList role="tablist" aria-label={label}>
        {tabs.map((tab, i) => (
          <STab
            key={tab.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${id}-tab-${tab.value}`}
            aria-selected={i === index}
            aria-controls={`${id}-panel`}
            tabIndex={i === index ? 0 : -1}
            onClick={() => onChange(tab.value)}
            onKeyDown={move}
          >
            {tab.label}
            {tab.badge !== undefined && tab.badge !== null && <em>{tab.badge}</em>}
          </STab>
        ))}
      </SList>
      {current && (
        <SPanel
          key={current.value}
          role="tabpanel"
          id={`${id}-panel`}
          aria-labelledby={`${id}-tab-${current.value}`}
          tabIndex={0}
          $minHeight={minPanelHeight}
        >
          {current.panel}
        </SPanel>
      )}
    </div>
  );
};

Tabs.displayName = 'Tabs';
