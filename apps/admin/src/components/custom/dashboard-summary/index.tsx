'use client';

import { unwrap } from '@fitpack/api-client';
import { t } from '@fitpack/i18n';
import { Alert } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { SUMMARY_TILES } from './data';
import { SGrid, STile } from './styles';

export const DashboardSummary = () => {
  const summary = useQuery({
    queryKey: ['admin', 'summary'],
    queryFn: () => unwrap(api.GET('/v1/admin/dashboard/summary')),
  });
  if (summary.isError) return <Alert tone="danger">{t('common.errorGeneric')}</Alert>;
  return (
    <SGrid aria-busy={summary.isPending}>
      {SUMMARY_TILES.map((tile) => (
        <STile key={tile.key}>
          <dt>{tile.label}</dt>
          <dd>{summary.data ? summary.data[tile.key] : '–'}</dd>
        </STile>
      ))}
    </SGrid>
  );
};
