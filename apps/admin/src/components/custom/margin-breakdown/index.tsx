'use client';

import { Alert, Badge } from '@fitpack/ui-web';
import { formatRsd } from '@/lib/catalog';
import { MARGIN_LABELS, MARGIN_TONES, type TMarginStatus } from '@/lib/plans';
import { SDefinitionList, SRow, SStack } from '../catalog-layout';
import type { TMarginBreakdownProps } from './types';

/** Cost layers of one package price (spec §8.2): net revenue, variable costs, margins. */
export const MarginBreakdown = ({ margin, gross }: TMarginBreakdownProps) => {
  const status = margin.status as TMarginStatus;
  return (
    <SStack $gap={3}>
      <SRow>
        <Badge tone={MARGIN_TONES[status]}>{MARGIN_LABELS[status]}</Badge>
        {margin.contributionPercent && (
          <span>
            Doprinos {margin.contributionPercent}% (minimum {margin.minContributionPercent}%)
          </span>
        )}
      </SRow>
      {status === 'COST_UNKNOWN' && (
        <Alert tone="danger">
          Trošak nije poznat (nema odobrenog recepta za neki obrok ili pretpostavki troškova).
          Ovakva cena se ne objavljuje bez obrazloženja.
        </Alert>
      )}
      <SDefinitionList>
        <dt>Cena (bruto)</dt>
        <dd>{formatRsd(gross)}</dd>
        <dt>Neto prihod</dt>
        <dd>{formatRsd(margin.net)}</dd>
        <dt>PDV</dt>
        <dd>{formatRsd(margin.vat)}</dd>
        <dt>Namirnice i ambalaža ({margin.mealCount} obroka)</dt>
        <dd>{formatRsd(margin.material)}</dd>
        <dt>Otpad (rezerva)</dt>
        <dd>{formatRsd(margin.waste)}</dd>
        <dt>Rad i energija</dt>
        <dd>{formatRsd(margin.preparation)}</dd>
        <dt>Pakovanje</dt>
        <dd>{formatRsd(margin.packing)}</dd>
        <dt>Dostava ({margin.dropCount} dostava)</dt>
        <dd>{formatRsd(margin.delivery)}</dd>
        <dt>Provizija plaćanja</dt>
        <dd>{formatRsd(margin.payment)}</dd>
        <dt>Doprinos</dt>
        <dd>{formatRsd(margin.contribution)}</dd>
        <dt>Opšti troškovi</dt>
        <dd>{formatRsd(margin.overhead)}</dd>
        <dt>Procenjena operativna marža</dt>
        <dd>{formatRsd(margin.operatingMargin)}</dd>
        <dt>Najniža cena za minimalnu maržu</dt>
        <dd>{formatRsd(margin.minGross)}</dd>
      </SDefinitionList>
    </SStack>
  );
};
