'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Card, Input, Skeleton, Table } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, formatRsd } from '@/lib/catalog';
import { localToday, plusDays } from '@/lib/kitchen';
import {
  SDefinitionList,
  SMuted,
  SNum,
  SRow,
  SSectionHeader,
  SSectionTitle,
  SStack,
} from '../catalog-layout';

const METHOD_LABELS: Record<string, string> = {
  CARD: 'Kartica',
  IPS: 'IPS',
  COD: 'Pouzeće',
  BANK_TRANSFER: 'Uplata',
};
const SEVERITY = { BLOCKER: 'danger', WARNING: 'warning', INFO: 'info' } as const;
const SEVERITY_LABELS = { BLOCKER: 'Hitno', WARNING: 'Proveriti', INFO: 'Info' } as const;

/** Payment reconciliation (spec §13.2, §15.7): money in/out and every mismatch. */
export const FinanceOverview = () => {
  const [range, setRange] = useState(() => ({
    from: plusDays(localToday(), -6),
    to: localToday(),
  }));
  const rec = useQuery({
    queryKey: ['admin', 'reconciliation', range.from, range.to],
    queryFn: () =>
      unwrap(api.GET('/v1/admin/finance/reconciliation', { params: { query: range } })),
    enabled: range.from <= range.to,
  });
  const r = rec.data;
  return (
    <SStack>
      <SRow>
        <Input
          label="Od"
          type="date"
          value={range.from}
          onChange={(e) => setRange({ ...range, from: e.target.value })}
        />
        <Input
          label="Do"
          type="date"
          value={range.to}
          onChange={(e) => setRange({ ...range, to: e.target.value })}
        />
      </SRow>
      {rec.isPending && <Skeleton height={240} />}
      {rec.error && <Alert tone="danger">{errorMessage(rec.error)}</Alert>}
      {r && (
        <>
          <Card as="section" padding="lg" aria-labelledby="money">
            <SSectionHeader>
              <div>
                <SSectionTitle id="money">Novac u periodu</SSectionTitle>
                <p>
                  Iz knjige uplata (ne iz porudžbina): onlajn naplata, pouzeće, povraćaji i krediti.
                </p>
              </div>
            </SSectionHeader>
            <SDefinitionList>
              <dt>Naplaćeno onlajn</dt>
              <dd>{formatRsd(r.captured)}</dd>
              <dt>Naplaćeno pouzećem</dt>
              <dd>{formatRsd(r.codCollected)}</dd>
              <dt>Vraćeno novca</dt>
              <dd>{formatRsd(r.refunded)}</dd>
              <dt>Odobren kredit</dt>
              <dd>{formatRsd(r.credited)}</dd>
              <dt>Neto primljeno</dt>
              <dd>{formatRsd(r.netReceived)}</dd>
              <dt>Gotovina usaglašena</dt>
              <dd>
                {formatRsd(r.codReconciled)} (razlika {formatRsd(r.codDiscrepancy)})
              </dd>
              <dt>Fiskalnih računa izdato</dt>
              <dd>{r.fiscalIssued}</dd>
            </SDefinitionList>
            {r.byMethod.length > 0 && (
              <Table caption="Po načinu plaćanja">
                <thead>
                  <tr>
                    <th scope="col">Način</th>
                    <th scope="col">Primljeno</th>
                    <th scope="col">Vraćeno</th>
                  </tr>
                </thead>
                <tbody>
                  {r.byMethod.map((m) => (
                    <tr key={m.method}>
                      <td>{METHOD_LABELS[m.method] ?? m.method}</td>
                      <td>
                        <SNum>{formatRsd(m.received)}</SNum>
                      </td>
                      <td>
                        <SNum>{formatRsd(m.returned)}</SNum>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
          <Card as="section" padding="lg" aria-labelledby="issues">
            <SSectionHeader>
              <div>
                <SSectionTitle id="issues">Neusaglašeno</SSectionTitle>
                <p>
                  Ništa se ne ispravlja automatski: svaka stavka ima porudžbinu i zahteva odluku.
                </p>
              </div>
              <Badge tone={r.issues.some((i) => i.severity === 'BLOCKER') ? 'danger' : 'success'}>
                {r.issues.length === 0 ? 'Sve usaglašeno' : `${r.issues.length} stavki`}
              </Badge>
            </SSectionHeader>
            {r.issues.length === 0 ? (
              <SMuted>Uplate, knjiženja, gotovina i fiskalni računi se slažu.</SMuted>
            ) : (
              <Table caption="Neusaglašene stavke">
                <thead>
                  <tr>
                    <th scope="col">Važnost</th>
                    <th scope="col">Opis</th>
                    <th scope="col">Porudžbina</th>
                    <th scope="col">Iznos</th>
                  </tr>
                </thead>
                <tbody>
                  {r.issues.map((i, n) => (
                    <tr key={`${i.kind}-${i.orderNumber}-${n}`}>
                      <td>
                        <Badge tone={SEVERITY[i.severity]}>{SEVERITY_LABELS[i.severity]}</Badge>
                      </td>
                      <td>{i.message}</td>
                      <td>{i.orderNumber ?? '—'}</td>
                      <td>{i.amount ? formatRsd(i.amount) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card>
        </>
      )}
    </SStack>
  );
};
