'use client';

import { unwrap } from '@fitpack/api-client';
import {
  choiceHint,
  DELIVERY_MODE_LABELS,
  formatLocalDate,
  type TDeliveryMode,
} from '@fitpack/contracts';
import { Alert, ButtonLink, Chip, Skeleton } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { MealCard } from '../meal-card';
import { SDays, SDetails, SGrid, SMuted, SSlot, SSlotTitle, SStack, STitle } from './styles';

/**
 * Published menu for the customer's address with per-meal eligibility (menu-display safety
 * stage). Only ELIGIBLE meals are offered; the rest are listed with the reason.
 */
export const CustomerMenu = () => {
  const menu = useQuery({
    queryKey: ['me', 'menu'],
    queryFn: () => unwrap(api.GET('/v1/me/menu')),
  });
  const [selected, setSelected] = useState<string | null>(null);

  if (menu.isPending) return <Skeleton height={400} />;
  if (menu.isError) return <Alert tone="danger">{apiErrorText(menu.error)}</Alert>;
  const data = menu.data;
  const day = data.days.find((d) => d.date === selected) ?? data.days[0];

  return (
    <SStack>
      <div>
        <STitle>Meni</STitle>
        <SMuted>
          {data.deliveryMode
            ? `Prikaz za: ${DELIVERY_MODE_LABELS[data.deliveryMode as TDeliveryMode]}. `
            : ''}
          Izbor obroka po danu otvara se uz aktivnu pretplatu (sledeća faza).
        </SMuted>
      </div>
      {!data.available && (
        <Alert tone="info" action={<ButtonLink href="/onboarding">Podešavanje</ButtonLink>}>
          {data.message}
        </Alert>
      )}
      {data.profileSafety && data.profileSafety.status !== 'SAFE' && (
        <Alert
          tone={data.profileSafety.status === 'NOT_ELIGIBLE' ? 'danger' : 'warning'}
          title="Vaš profil alergena"
          action={
            <ButtonLink href="/support" variant="secondary">
              Kontakt podrška
            </ButtonLink>
          }
        >
          {data.profileSafety.reasons.map((r) => r.message).join(' ')}
        </Alert>
      )}
      {data.available && data.days.length === 0 && <SMuted>{data.message}</SMuted>}
      {data.days.length > 0 && (
        <SDays role="group" aria-label="Dan">
          {data.days.map((d) => (
            <Chip
              key={d.date}
              type="button"
              selected={d.date === day?.date}
              onSelectedChange={() => setSelected(d.date)}
            >
              {formatLocalDate(d.date)}
            </Chip>
          ))}
        </SDays>
      )}
      {day?.slots.map((slot) => {
        const offered = slot.options.filter(
          (o) => !o.eligibility || o.eligibility.status === 'ELIGIBLE',
        );
        const hidden = slot.options.filter(
          (o) => o.eligibility && o.eligibility.status !== 'ELIGIBLE',
        );
        return (
          <SSlot key={slot.code} aria-labelledby={`slot-${slot.code}`}>
            <SSlotTitle id={`slot-${slot.code}`}>
              {slot.label}
              {offered.length > 0 && ` · ${choiceHint(slot.choose, offered.length)}`}
            </SSlotTitle>
            {offered.length === 0 && (
              <Alert tone="warning">
                Za ovaj obrok danas nema izbora koji odgovara vašem profilu. Nikad ga ne zamenjujemo
                automatski — javićemo vam se.
              </Alert>
            )}
            <SGrid>
              {offered.map((o) => (
                <MealCard key={o.optionId} option={o} />
              ))}
            </SGrid>
            {hidden.length > 0 && (
              <SDetails>
                <summary>Ne nudimo vam još {hidden.length} (prikaži razlog)</summary>
                <SGrid>
                  {hidden.map((o) => (
                    <MealCard key={o.optionId} option={o} compact />
                  ))}
                </SGrid>
              </SDetails>
            )}
          </SSlot>
        );
      })}
    </SStack>
  );
};
