import { formatLocalDate, macrosText, PORTION_TIER_LABELS } from '@fitpack/contracts';
import { Alert, Card } from '@fitpack/ui-native';
import { formatRsd } from '@fitpack/utils';
import { SDivider, SHeading, SLabel, SRow, SStack, STotal, STotalLabel, SValue } from './styles';
import type { TQuoteSummaryProps } from './types';

/** Itemised server quote (identical numbers to the web app: same endpoint). */
export const QuoteSummary = ({ quote, maxDeliveries = 3 }: TQuoteSummaryProps) => {
  const shown = quote.deliveries.slice(0, maxDeliveries);
  const rest = quote.deliveries.length - shown.length;
  const facts: [string, string][] = [
    ['Paket', `${quote.packageName} · ${quote.durationLabel}`],
    [
      'Porcija i dani',
      `${quote.portionLabel ?? PORTION_TIER_LABELS[quote.portionTier]} · ${quote.daysPerWeek === 7 ? 'svaki dan, i vikendom' : 'radnim danima'}`,
    ],
    ...(quote.dailyNutrition
      ? [
          [
            'Dnevno, okvirno',
            `${quote.dailyNutrition.kcal} kcal · ${macrosText(quote.dailyNutrition)}`,
          ] as [string, string],
        ]
      : []),
    ['Dostava', `${quote.deliveryModeLabel} · ${quote.dropCount} dostava`],
    ['Obroci', `${quote.mealCount} u ${quote.consumptionDays} dana`],
    ['Prvi dan obroka', formatLocalDate(quote.firstConsumptionDate)],
  ];
  return (
    <SStack>
      {quote.blockers.map((b) => (
        <Alert
          key={b.code}
          tone="danger"
          title="Poručivanje trenutno nije moguće"
          message={b.message}
        />
      ))}
      <Card>
        <SStack>
          {facts.map(([label, value]) => (
            <SRow key={label}>
              <SLabel>{label}</SLabel>
              <SValue>{value}</SValue>
            </SRow>
          ))}
          <SDivider />
          {quote.lines.map((line) => (
            <SRow key={line.code}>
              <SLabel>{line.label}</SLabel>
              <SValue>{formatRsd(line.amount)}</SValue>
            </SRow>
          ))}
          <SDivider />
          <SRow>
            <STotalLabel>Ukupno</STotalLabel>
            <STotal accessibilityLabel={`Ukupno ${formatRsd(quote.totalAmount)}`}>
              {formatRsd(quote.totalAmount)}
            </STotal>
          </SRow>
          <SLabel>
            PDV {quote.vatRatePercent.replace(/\.00$/, '')}% uključen ({formatRsd(quote.vatAmount)}
            ). Oko {formatRsd(quote.perDay)} po danu.
          </SLabel>
          <SLabel>
            {quote.isTrial
              ? 'Test dan se plaća jednom i ne obnavlja se. Posle njega birate paket od 7 ili 21 dan.'
              : 'Cena važi za ovaj period. Sledeći period plaća se po ceni važećoj u trenutku obnove; o promeni cene obaveštavamo vas pre obnove.'}
          </SLabel>
        </SStack>
      </Card>
      {quote.warnings.map((w) => (
        <Alert key={w.code} tone="warning" message={w.message} />
      ))}
      <SHeading>Raspored dostava</SHeading>
      {shown.map((d) => (
        <SRow key={`${d.deliveryDate}-${d.periodName}-${d.consumptionDates[0]}`}>
          <SLabel>
            {formatLocalDate(d.deliveryDate)} · {d.windowLabel}
          </SLabel>
          <SValue>za {d.consumptionDates.map((c) => formatLocalDate(c, false)).join(' i ')}</SValue>
        </SRow>
      ))}
      {rest > 0 ? <SLabel>+ još {rest} dostava</SLabel> : null}
    </SStack>
  );
};
