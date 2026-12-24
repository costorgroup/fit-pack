'use client';

import { ButtonLink, SegmentedControl } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import { useState } from 'react';
import { routes } from '@/lib/routes';
import { useHref, useText } from '../locale-provider';
import { TEXT } from './data';
import { lowestPerDay } from './pick';
import { SHead, SInner, SMeter, SNote, SPrice, SPricing, SSection } from './styles';
import type { TPackagesProps } from './types';

/** One big price per day that moves with the length; the plans page has all of them. */
export const HomePackages = ({ plans }: TPackagesProps) => {
  const text = useText(TEXT).packages;
  const href = useHref();
  const lengths = lowestPerDay(plans).filter((p) => text.days[p.days]);
  const [picked, setPicked] = useState(21);
  const current = lengths.find((p) => p.days === picked) ?? lengths.at(-1);
  if (!current) return null;
  const highest = Math.max(...lengths.map((p) => Number(p.perDay)));
  const share = Number(current.perDay) / highest;
  const trial = lengths.find((p) => p.days === 1);
  const cheaper = trial ? Math.floor((1 - Number(current.perDay) / Number(trial.perDay)) * 100) : 0;
  return (
    <SSection aria-labelledby="home-packages">
      <SInner>
        <SPricing>
          <div>
            <SHead>
              <h2 id="home-packages">{text.title}</h2>
            </SHead>
            <SegmentedControl
              legend={text.length}
              options={lengths.map((p) => ({ value: String(p.days), label: text.days[p.days]! }))}
              value={String(current.days)}
              onChange={(value) => setPicked(Number(value))}
            />
            <p>{text.texts[current.days]}</p>
            <ButtonLink href={href(routes.mealPlans)} size="lg">
              {text.choose}
            </ButtonLink>
          </div>
          <SPrice aria-live="polite">
            <small>{text.from}</small>
            {/* A new key plays the entrance again. */}
            <strong key={current.days}>{formatRsd(current.perDay)}</strong>
            <small>{text.perDay}</small>
            <SMeter $share={share} aria-hidden="true" />
            <p>{cheaper > 0 ? text.cheaper(cheaper) : ' '}</p>
          </SPrice>
        </SPricing>
        <SNote>{text.note}</SNote>
      </SInner>
    </SSection>
  );
};
