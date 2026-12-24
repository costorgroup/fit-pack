'use client';

import { useState } from 'react';
import { SegmentedControl, Select } from '@fitpack/ui-web';
import { isOffered } from '@/lib/diet';
import { dishName, programName, slotName } from '@/lib/i18n/content';
import { dayLabel } from '@/lib/i18n/dates';
import { ClosableNote } from '../closable-note';
import { CtaCard } from '../cta-card';
import { FilterRow } from '../filter-row';
import { useSiteLocale, useText } from '../locale-provider';
import { PhotoCredits } from '../photo-credits';
import { PublicMealCard } from './meal-card';
import { TEXT } from './data';
import { SHeader, SMeals, SMuted, SSlot, SSlotTitle, SWrap } from './styles';
import type { TPublicMenuProps } from './types';

/** One day of the published menu for one diet: every meal of the day with its alternatives. */
export const PublicMenu = ({ menu, programs, registerUrl, noteHidden }: TPublicMenuProps) => {
  const text = useText(TEXT);
  const locale = useSiteLocale();
  const [diet, setDiet] = useState(programs[0]?.id);
  const [date, setDate] = useState<string>();
  const program = programs.find((p) => p.id === diet) ?? programs[0];
  const days = (menu?.days ?? [])
    .map((day) => ({
      ...day,
      slots: day.slots
        .map((slot) => ({
          ...slot,
          options: slot.options.filter((o) => isOffered(o, program?.id)),
        }))
        .filter((slot) => slot.options.length > 0),
    }))
    .filter((day) => day.slots.length > 0);
  const day = days.find((d) => d.date === date) ?? days[0];
  return (
    <SWrap>
      <SHeader>
        <h1>
          {text.title}
          {menu ? ` — ${menu.cityName}` : ''}
        </h1>
        <p>{text.intro}</p>
      </SHeader>
      <ClosableNote note="allergens" initiallyHidden={noteHidden} title={text.noteTitle}>
        {text.noteBody}
      </ClosableNote>
      <FilterRow
        pills={
          program && (
            <SegmentedControl
              legend={text.diet}
              options={programs.map((p) => ({ value: p.id, label: programName(p, locale) }))}
              value={program.id}
              onChange={setDiet}
            />
          )
        }
        select={
          day && (
            <Select
              label={text.day}
              hideLabel
              options={days.map((d) => ({ value: d.date, label: dayLabel(d.date, locale) }))}
              value={day.date}
              onChange={(event) => setDate(event.target.value)}
            />
          )
        }
      />
      {!day && <SMuted>{menu?.days.length ? text.noneForDiet : text.none}</SMuted>}
      {day?.slots.map((slot) => (
        <SSlot key={slot.code} aria-labelledby={`slot-${slot.code}`}>
          <SSlotTitle>
            <h2 id={`slot-${slot.code}`}>{slotName(slot, locale)}</h2>
            {/* `choose` is missing in an answer cached before ADR 041. */}
            <p>
              {text.choose(Math.min(slot.choose || 1, slot.options.length), slot.options.length)}
            </p>
          </SSlotTitle>
          <SMeals>
            {slot.options.map((option) => (
              <PublicMealCard key={option.optionId} option={option} />
            ))}
          </SMeals>
        </SSlot>
      ))}
      <CtaCard registerUrl={registerUrl} />
      <PhotoCredits
        photos={(menu?.days ?? [])
          .flatMap((d) => d.slots.flatMap((l) => l.options))
          .map((o) => ({ name: dishName(o, locale), photoCredit: o.photoCredit }))}
      />
    </SWrap>
  );
};
