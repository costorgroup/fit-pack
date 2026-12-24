'use client';

import { useState } from 'react';
import {
  CALORIE_TIERS,
  type TPriceGroup,
  DELIVERY_MODE_LABELS,
  PORTION_TIER_LABELS,
  type TCalorieTier,
  type TDeliveryMode,
} from '@fitpack/contracts';
import { Alert, ButtonLink, SegmentedControl } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import {
  SFilters,
  SFrom,
  SHeader,
  SModes,
  SMuted,
  SPlan,
  SPlanName,
  SPlans,
  STable,
  SWrap,
} from './styles';
import type { TPlanPricingProps } from './types';

const MODE_ORDER: TDeliveryMode[] = ['DAILY', 'EVERY_TWO_DAYS'];
const lowest = (amounts: string[]) =>
  amounts.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))[0];

/**
 * Published gross prices (VAT included) by calorie level, without or with weekends (ADR 038).
 * The binding amount for an address comes from the quote in the app.
 */
export const PlanPricing = ({ plans, registerUrl }: TPlanPricingProps) => {
  const [picked, setPicked] = useState<TCalorieTier>('KCAL_2000');
  const [days, setDays] = useState<'5' | '7'>('5');
  const [group, setGroup] = useState<TPriceGroup>('STANDARD');
  if (!plans || plans.plans.length === 0) {
    return (
      <SWrap>
        <SHeader>
          <h1>Cene</h1>
          <p>Cene za ovaj grad još nisu objavljene. Svratite uskoro.</p>
        </SHeader>
      </SWrap>
    );
  }
  const tiers = CALORIE_TIERS.filter((t) =>
    plans.plans.some((p) => p.prices.some((r) => r.portionTier === t)),
  );
  const tier = tiers.includes(picked) ? picked : (tiers[0] ?? picked);
  const modes = MODE_ORDER.filter((m) => plans.modes.some((x) => x.mode === m));
  return (
    <SWrap>
      <SHeader>
        <h1>Cene paketa — {plans.cityName}</h1>
        <p>
          Sve cene su u dinarima, sa uključenim PDV-om, i zavise od ishrane, kalorija, trajanja i
          broja dana. Muškarcima nudimo od 1600 do 3000 kcal, a ženama od 1300 do 2600 kcal; pri
          poručivanju vam na osnovu visine, težine i godina predlažemo paket. Tačan iznos za vašu
          adresu (dodatak za zonu, promo kod) vidite pre plaćanja. Cena važi za kupljeni period;
          sledeći period plaća se po ceni važećoj u trenutku obnove.
        </p>
      </SHeader>
      <SFilters>
        <SegmentedControl
          legend="Ishrana"
          options={[
            { value: 'STANDARD', label: 'Raznovrsno, vegansko, vegetarijansko' },
            { value: 'PLUS', label: 'Visokoproteinsko, riblje, keto' },
          ]}
          value={group}
          onChange={setGroup}
        />
        <SegmentedControl
          legend="Kalorije dnevno"
          options={tiers.map((t) => ({ value: t, label: PORTION_TIER_LABELS[t] }))}
          value={tier}
          onChange={setPicked}
        />
        <SegmentedControl
          legend="Dani sa obrocima"
          options={[
            { value: '5', label: 'Bez vikenda' },
            { value: '7', label: 'Sa vikendom' },
          ]}
          value={days}
          onChange={setDays}
        />
      </SFilters>
      <SPlans>
        {plans.plans.map((plan) => {
          const rows = plan.prices.filter(
            (p) =>
              p.priceGroup === group && p.portionTier === tier && p.daysPerWeek === Number(days),
          );
          const durations = [...new Map(rows.map((r) => [r.durationLabel, r.consumptionDays]))];
          const from = lowest(rows.map((p) => p.perDay));
          return (
            <SPlan key={plan.code}>
              <div>
                <SPlanName>{plan.name}</SPlanName>
                <SMuted>{plan.slots.map((s) => s.label).join(' · ')}</SMuted>
              </div>
              {from && (
                <SFrom>
                  od {formatRsd(from)} <span>po danu</span>
                </SFrom>
              )}
              <SMuted>{plan.description}</SMuted>
              <STable aria-label={`Cene paketa ${plan.name}`}>
                <thead>
                  <tr>
                    <th scope="col">Trajanje</th>
                    {modes.map((m) => (
                      <th key={m} scope="col">
                        {DELIVERY_MODE_LABELS[m]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {durations.map(([label, days]) => (
                    <tr key={label}>
                      <th scope="row">
                        {label}
                        <br />
                        <SMuted>
                          {days === 1 ? '1 dan sa obrocima' : `${days} dana sa obrocima`}
                        </SMuted>
                      </th>
                      {modes.map((m) => {
                        const price = rows.find(
                          (r) => r.durationLabel === label && r.deliveryMode === m,
                        );
                        return <td key={m}>{price ? formatRsd(price.grossAmount) : '—'}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </STable>
              {registerUrl && <ButtonLink href={registerUrl}>Izaberi {plan.name}</ButtonLink>}
            </SPlan>
          );
        })}
      </SPlans>
      <section aria-labelledby="modes-title">
        <h2 id="modes-title">Načini dostave</h2>
        <SModes>
          {plans.modes.map((m) => (
            <li key={m.mode}>
              <h3>{m.label}</h3>
              <SMuted>{m.description}</SMuted>
              {m.storageNote && <SMuted>{m.storageNote}</SMuted>}
            </li>
          ))}
        </SModes>
      </section>
      <Alert tone="info">
        Dostava na dva dana važi samo za obroke kojima je kuhinja potvrdila rok čuvanja; dostupnost
        načina dostave zavisi od adrese.
      </Alert>
    </SWrap>
  );
};
