'use client';

import { formatLocalDate, macrosText, PORTION_TIER_LABELS } from '@fitpack/contracts';
import { Alert, Badge } from '@fitpack/ui-web';
import { formatRsd } from '@fitpack/utils';
import {
  SAmount,
  SDeliveries,
  SDelivery,
  SFacts,
  SLine,
  SLines,
  SMuted,
  SSectionTitle,
  SSummary,
  STotal,
  STotalAmount,
  STotalLabel,
} from './styles';
import type { TQuoteSummaryProps } from './types';

/** Itemised server quote: lines, VAT, schedule, warnings and blockers (spec §8.1). */
export const QuoteSummary = ({ quote, maxDeliveries = 4 }: TQuoteSummaryProps) => {
  const shown = quote.deliveries.slice(0, maxDeliveries);
  const rest = quote.deliveries.length - shown.length;
  return (
    <SSummary>
      <SFacts>
        <div>
          <dt>Paket</dt>
          <dd>
            {quote.packageName} · {quote.durationLabel}
          </dd>
        </div>
        <div>
          <dt>Porcija i dani</dt>
          <dd>
            {quote.portionLabel ?? PORTION_TIER_LABELS[quote.portionTier]} ·{' '}
            {quote.daysPerWeek === 7 ? 'svaki dan, i vikendom' : 'radnim danima'}
          </dd>
        </div>
        {quote.dailyNutrition && (
          <div>
            <dt>Dnevno, okvirno</dt>
            <dd>
              {quote.dailyNutrition.kcal} kcal · {macrosText(quote.dailyNutrition)}
            </dd>
          </div>
        )}
        <div>
          <dt>Dostava</dt>
          <dd>
            {quote.deliveryModeLabel} · {quote.dropCount} dostava
          </dd>
        </div>
        <div>
          <dt>Obroci</dt>
          <dd>
            {quote.mealCount} obroka u {quote.consumptionDays} dana
            {quote.programName ? ` · ${quote.programName}` : ''}
          </dd>
        </div>
        <div>
          <dt>Prvi dan obroka</dt>
          <dd>{formatLocalDate(quote.firstConsumptionDate)}</dd>
        </div>
        <div>
          <dt>Adresa</dt>
          <dd>{quote.addressLabel}</dd>
        </div>
      </SFacts>

      <SLines>
        {quote.lines.map((line) => (
          <SLine key={line.code}>
            <span>{line.label}</span>
            <SAmount>{formatRsd(line.amount)}</SAmount>
          </SLine>
        ))}
      </SLines>
      <STotal>
        <STotalLabel>Ukupno</STotalLabel>
        <STotalAmount>{formatRsd(quote.totalAmount)}</STotalAmount>
      </STotal>
      <SMuted>
        PDV {quote.vatRatePercent.replace(/\.00$/, '')}% uključen ({formatRsd(quote.vatAmount)}).
        Oko {formatRsd(quote.perDay)} po danu, {formatRsd(quote.perMeal)} po obroku. Cenovnik:{' '}
        {quote.priceBookName}.
      </SMuted>
      <SMuted>
        {quote.isTrial
          ? 'Test dan se plaća jednom i ne obnavlja se. Posle njega birate paket od 7 ili 21 dan.'
          : 'Cena važi za ovaj period. Sledeći period plaća se po ceni važećoj u trenutku obnove; o promeni cene obaveštavamo vas pre obnove.'}
      </SMuted>

      {quote.blockers.map((b) => (
        <Alert key={b.code} tone="danger" title="Poručivanje trenutno nije moguće">
          {b.message}
        </Alert>
      ))}
      {quote.warnings.map((w) => (
        <Alert key={w.code} tone="warning">
          {w.message}
        </Alert>
      ))}

      <SSectionTitle>Raspored dostava</SSectionTitle>
      <SDeliveries>
        {shown.map((d) => (
          <SDelivery key={`${d.deliveryDate}-${d.periodName}-${d.consumptionDates[0]}`}>
            <span>
              {formatLocalDate(d.deliveryDate)} · {d.windowLabel}
            </span>
            <span>
              {d.consumptionDates.length > 1 ? (
                <Badge tone="info">
                  obroci za {d.consumptionDates.map((c) => formatLocalDate(c, false)).join(' i ')}
                </Badge>
              ) : (
                `obroci za ${formatLocalDate(d.consumptionDates[0]!)}`
              )}
            </span>
          </SDelivery>
        ))}
      </SDeliveries>
      {rest > 0 && (
        <SMuted>
          + još {rest} dostava do {formatLocalDate(quote.lastConsumptionDate)}.
        </SMuted>
      )}
    </SSummary>
  );
};
