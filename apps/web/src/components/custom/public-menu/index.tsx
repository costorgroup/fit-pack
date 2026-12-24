'use client';

import { useState } from 'react';
import { choiceHint, formatLocalDate } from '@fitpack/contracts';
import { Alert, ButtonLink, SegmentedControl, Select } from '@fitpack/ui-web';
import { NOTE_COOKIE, NOTE_COOKIE_MAX_AGE_SECONDS } from './data';
import { PublicMealCard } from './meal-card';
import {
  SCredits,
  SCta,
  SFilters,
  SHeader,
  SMeals,
  SMuted,
  SPills,
  SSlot,
  SSlotTitle,
  SWrap,
} from './styles';
import type { TPublicMenuProps } from './types';

/**
 * No programs on a meal = it is offered in every one. The page may still hold a cached API answer
 * from before `programIds` existed, so the field can be missing for a few minutes after a deploy.
 */
const isOffered = (option: { programIds?: string[] }, programId: string | undefined) =>
  !programId || !option.programIds?.length || option.programIds.includes(programId);

/** One day of the published menu for one diet: every meal of the day with its alternatives. */
export const PublicMenu = ({ menu, programs, registerUrl, noteHidden }: TPublicMenuProps) => {
  const [hidden, setHidden] = useState(noteHidden);
  const [diet, setDiet] = useState(programs[0]?.id);
  const [date, setDate] = useState<string>();
  const hideNote = () => {
    setHidden(true);
    const secure = window.location.protocol === 'https:' ? ';secure' : '';
    document.cookie = `${NOTE_COOKIE}=hidden;path=/;max-age=${NOTE_COOKIE_MAX_AGE_SECONDS};samesite=lax${secure}`;
  };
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
  // Licences of the photos ask for the author's name; one list keeps it off the cards.
  const credits = new Map(
    (menu?.days ?? []).flatMap((d) =>
      d.slots.flatMap((s) =>
        s.options.flatMap((o) => (o.photoCredit ? [[o.name, o.photoCredit] as const] : [])),
      ),
    ),
  );
  return (
    <SWrap>
      <SHeader>
        <h1>Nedeljni meni{menu ? ` — ${menu.cityName}` : ''}</h1>
        <p>Izaberi ishranu i dan. Za svaki obrok biraš šta ti se jede.</p>
      </SHeader>
      {!hidden && (
        <Alert tone="info" title="Alergeni i nutritivne vrednosti" onClose={hideNote}>
          Kuhinja je zajednička i potpuno odsustvo alergena ne garantujemo. Nutritivne vrednosti su
          procena za standardnu porciju; u aplikaciji vidiš porciju za svoj paket.
        </Alert>
      )}
      <SFilters>
        {program && (
          <SPills>
            <SegmentedControl
              legend="Ishrana"
              options={programs.map((p) => ({ value: p.id, label: p.name }))}
              value={program.id}
              onChange={setDiet}
            />
          </SPills>
        )}
        {day && (
          <Select
            label="Dan"
            hideLabel
            options={days.map((d) => ({ value: d.date, label: formatLocalDate(d.date) }))}
            value={day.date}
            onChange={(event) => setDate(event.target.value)}
          />
        )}
      </SFilters>
      {!day && (
        <SMuted>
          {menu?.days.length
            ? 'Za ovu ishranu u narednim danima još nema objavljenih obroka.'
            : 'Meni za naredne dane još nije objavljen.'}
        </SMuted>
      )}
      {day?.slots.map((slot) => (
        <SSlot key={slot.code} aria-labelledby={`slot-${slot.code}`}>
          <SSlotTitle>
            <h2 id={`slot-${slot.code}`}>{slot.label}</h2>
            {/* `choose` is missing in an answer cached before ADR 041. */}
            <p>{choiceHint(slot.choose || 1, slot.options.length)}</p>
          </SSlotTitle>
          <SMeals>
            {slot.options.map((option) => (
              <PublicMealCard key={option.optionId} option={option} />
            ))}
          </SMeals>
        </SSlot>
      ))}
      {registerUrl && (
        <SCta aria-labelledby="menu-cta">
          <div>
            <h2 id="menu-cta">Jedi zdravo, a kuvanje prepusti nama</h2>
            <p>
              Izaberi ishranu, kalorije i trajanje, a sveže obroke dostavljamo na tvoju adresu. Nisi
              siguran? Kreni sa probnim danom, bez pretplate.
            </p>
          </div>
          <ButtonLink href={registerUrl} variant="secondary" size="lg">
            Napravi plan
          </ButtonLink>
        </SCta>
      )}
      {credits.size > 0 && (
        <SCredits>
          <summary>Autori fotografija</summary>
          <ul>
            {[...credits].map(([name, credit]) => (
              <li key={name}>
                {name}: {credit}
              </li>
            ))}
          </ul>
        </SCredits>
      )}
    </SWrap>
  );
};
