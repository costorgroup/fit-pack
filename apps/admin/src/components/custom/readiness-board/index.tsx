'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { Alert, Badge, Card, Skeleton, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { SMuted, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';

const STATUS = {
  PASS: { tone: 'success', label: 'U redu' },
  WARN: { tone: 'warning', label: 'Upozorenje' },
  BLOCKER: { tone: 'danger', label: 'Blokira' },
  MANUAL: { tone: 'info', label: 'Ručna provera' },
} as const;

/** Production readiness (spec §26): what blocks real payments and real food. */
export const ReadinessBoard = () => {
  const ready = useQuery({
    queryKey: ['admin', 'readiness'],
    queryFn: () => unwrap(api.GET('/v1/admin/system/readiness')),
  });
  if (ready.isPending) return <Skeleton height={300} />;
  if (ready.error) return <Alert tone="danger">{errorMessage(ready.error)}</Alert>;
  const r = ready.data;
  const areas = [...new Set(r.items.map((i) => i.area))];
  return (
    <SStack>
      <Alert
        tone={r.blockers > 0 ? 'danger' : 'success'}
        title={
          r.blockers > 0 ? `${r.blockers} stavki blokira pokretanje` : 'Nema blokirajućih stavki'
        }
      >
        Okruženje: {r.environment} · {r.warnings} upozorenja · provereno{' '}
        {formatInstant(r.checkedAt)}. Ručne stavke se potvrđuju po kontrolnoj listi u
        docs/launch-readiness.md.
      </Alert>
      {areas.map((area) => (
        <Card key={area} as="section" padding="lg" aria-labelledby={`area-${area}`}>
          <SSectionHeader>
            <SSectionTitle id={`area-${area}`}>{area}</SSectionTitle>
          </SSectionHeader>
          <Table caption={area}>
            <thead>
              <tr>
                <th scope="col">Stavka</th>
                <th scope="col">Stanje</th>
                <th scope="col">Rešava</th>
              </tr>
            </thead>
            <tbody>
              {r.items
                .filter((i) => i.area === area)
                .map((i) => (
                  <tr key={i.key}>
                    <td>
                      {i.title}
                      <br />
                      <SMuted>{i.detail}</SMuted>
                    </td>
                    <td>
                      <Badge tone={STATUS[i.status].tone}>{STATUS[i.status].label}</Badge>
                    </td>
                    <td>{i.owner}</td>
                  </tr>
                ))}
            </tbody>
          </Table>
        </Card>
      ))}
    </SStack>
  );
};
