'use client';

import { SegmentedControl } from '@fitpack/ui-web';

export type TContentLang = 'sr' | 'en';

/** One language at a time in the content forms; empty English falls back to Serbian on the site. */
export const LangSwitch = ({
  value,
  onChange,
}: {
  value: TContentLang;
  onChange: (value: TContentLang) => void;
}) => (
  <SegmentedControl
    legend="Jezik teksta"
    value={value}
    onChange={onChange}
    options={[
      { value: 'sr', label: 'Srpski' },
      { value: 'en', label: 'Engleski' },
    ]}
  />
);
