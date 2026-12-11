'use client';

import { formatLocalDate } from '@fitpack/contracts';
import { Alert, Badge, ButtonLink } from '@fitpack/ui-web';
import { SBadges, SDay, SHeader, SMeal, SMeals, SMuted, SSlot, SWrap } from './styles';
import type { TPublicMenuProps } from './types';

const DAYS_SHOWN = 7;

/** Published weekly menu with ingredients-level allergen disclosure and nutrition estimates. */
export const PublicMenu = ({ menu, registerUrl }: TPublicMenuProps) => {
  const days = menu?.days.slice(0, DAYS_SHOWN) ?? [];
  return (
    <SWrap>
      <SHeader>
        <h1>Nedeljni meni{menu ? ` — ${menu.cityName}` : ''}</h1>
        <p>
          Obroci iz objavljenog menija sa alergenima i procenjenim nutritivnim vrednostima po
          standardnoj porciji. U aplikaciji vidite samo obroke koji odgovaraju vašem profilu.
        </p>
      </SHeader>
      <Alert tone="info" title="Alergeni">
        Kuhinja je zajednička: pored alergena koje obrok sadrži, navodimo i one koje „može sadržati”
        ili sa kojima postoji rizik unakrsnog kontakta. Potpuno odsustvo alergena ne garantujemo.
      </Alert>
      {days.length === 0 && <SMuted>Meni za naredne dane još nije objavljen.</SMuted>}
      {days.map((day) => (
        <SDay key={day.date} aria-labelledby={`d-${day.date}`}>
          <h2 id={`d-${day.date}`}>{formatLocalDate(day.date)}</h2>
          <SMeals>
            {day.slots.flatMap((slot) =>
              slot.options.map((o) => {
                const kcal = o.nutrition.find((n) => n.code === 'ENERGY_KCAL');
                const protein = o.nutrition.find((n) => n.code === 'PROTEIN');
                return (
                  <SMeal key={o.optionId}>
                    <SSlot>{slot.label}</SSlot>
                    <h3>{o.name}</h3>
                    {o.description && <SMuted>{o.description}</SMuted>}
                    {kcal && (
                      <SMuted>
                        ≈ {kcal.amount.split('.')[0]} kcal
                        {protein ? ` · ${protein.amount} g proteina` : ''}
                        {o.finishedWeightGrams ? ` · ${o.finishedWeightGrams} g` : ''}
                      </SMuted>
                    )}
                    <SBadges>
                      {o.contains.map((a) => (
                        <Badge key={a.code} tone="warning">
                          {a.label}
                        </Badge>
                      ))}
                      {o.mayContain.map((a) => (
                        <Badge key={`m-${a.code}`} tone="neutral">
                          može sadržati: {a.label.toLowerCase()}
                        </Badge>
                      ))}
                      {o.crossContact.map((a) => (
                        <Badge key={`x-${a.code}`} tone="neutral">
                          unakrsni kontakt: {a.label.toLowerCase()}
                        </Badge>
                      ))}
                    </SBadges>
                  </SMeal>
                );
              }),
            )}
          </SMeals>
        </SDay>
      ))}
      {registerUrl && (
        <div>
          <ButtonLink href={registerUrl}>Napravi plan</ButtonLink>
        </div>
      )}
    </SWrap>
  );
};
