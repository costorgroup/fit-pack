'use client';

import { formatInstant, formatLocalDate } from '@fitpack/contracts';
import { code39Bars } from '@fitpack/utils';
import { SBarcode, SLabel, SLabelMeta } from './styles';
import type { TPackageLabelProps } from './types';

/** One printable meal label (spec §7.6): Code 39 unit code, allergens, use-by, batch. */
export const PackageLabel = ({ label }: TPackageLabelProps) => {
  const { bars, width } = code39Bars(label.code);
  return (
    <SLabel aria-label={`Etiketa ${label.code}`}>
      <strong>{label.mealName}</strong>
      <SLabelMeta>
        {label.customer} · {label.orderNumber}
        <br />
        Za {formatLocalDate(label.consumptionDate)} · dostava{' '}
        {formatLocalDate(label.deliveryDate, false)}
      </SLabelMeta>
      <SLabelMeta>
        <b>Alergeni:</b>{' '}
        {label.allergens.length > 0 ? label.allergens.join(', ') : 'nema deklarisanih'}
      </SLabelMeta>
      {label.useByAt && (
        <SLabelMeta>
          <b>Upotrebiti do:</b> {formatInstant(label.useByAt)}
        </SLabelMeta>
      )}
      {label.storage && <SLabelMeta>{label.storage}</SLabelMeta>}
      {label.reheating && <SLabelMeta>{label.reheating}</SLabelMeta>}
      <SBarcode
        viewBox={`0 0 ${width} 40`}
        preserveAspectRatio="none"
        role="img"
        aria-label={label.code}
      >
        {bars.map((b) => (
          <rect key={b.x} x={b.x} y={0} width={b.width} height={40} />
        ))}
      </SBarcode>
      <SLabelMeta>
        <b>{label.code}</b> · serija {label.batchCode} · {label.kitchenName}
      </SLabelMeta>
    </SLabel>
  );
};
