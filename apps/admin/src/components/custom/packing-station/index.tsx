'use client';

import { type TManifest, unwrap } from '@fitpack/api-client';
import { formatInstant, formatLocalDate } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { KITCHEN_KEYS, localToday, plusDays } from '@/lib/kitchen';
import { SMuted, SNum, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { KitchenPicker } from '../kitchen-picker';
import { PackageLabel } from '../package-label';
import { SAllergyNote, SLabels, SPrintArea, SPrintHide, SScan } from './styles';

const ManifestPanel = ({ manifest }: { manifest: TManifest }) => {
  const queryClient = useQueryClient();
  const [code, setCode] = useState('');
  const [lastOk, setLastOk] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const labels = useQuery({
    queryKey: KITCHEN_KEYS.labels(manifest.id),
    queryFn: () =>
      unwrap(api.GET('/v1/admin/manifests/{id}/labels', { params: { path: { id: manifest.id } } })),
    enabled: showLabels,
  });
  const scan = useMutation({
    mutationFn: (value: string) =>
      unwrap(
        api.POST('/v1/admin/manifests/{id}/scan', {
          params: { path: { id: manifest.id } },
          body: { code: value },
        }),
      ),
    onSuccess: (_data, value) => {
      setLastOk(value);
      setCode('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'manifests'] });
    },
    onSettled: () => input.current?.focus(),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = code.trim().toUpperCase();
    if (value) scan.mutate(value);
  };

  return (
    <Card as="section" padding="lg" aria-labelledby="box">
      <SStack $gap={4}>
        <SPrintHide>
          <SSectionHeader>
            <div>
              <SSectionTitle id="box">
                {manifest.customer} · {manifest.orderNumber}
              </SSectionTitle>
              <p>
                Dostava {formatLocalDate(manifest.deliveryDate)} u {manifest.windowLabel} ·{' '}
                <SNum>
                  {manifest.verifiedCount}/{manifest.unitCount}
                </SNum>{' '}
                provereno
              </p>
              {manifest.customerAllergens.length > 0 && (
                <SAllergyNote>Alergije kupca: {manifest.customerAllergens.join(', ')}</SAllergyNote>
              )}
            </div>
            <Badge tone={manifest.status === 'VERIFIED' ? 'success' : 'warning'}>
              {manifest.status === 'VERIFIED' ? 'Kutija proverena' : 'Pakovanje u toku'}
            </Badge>
          </SSectionHeader>
          <SScan onSubmit={submit}>
            <Input
              ref={input}
              label="Skenirajte ili upišite kod obroka"
              placeholder="U…"
              autoComplete="off"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Button type="submit" loading={scan.isPending} disabled={!code.trim()}>
              Proveri
            </Button>
          </SScan>
          {scan.error && (
            <Alert tone="danger">
              <strong>Ne pakujte ovaj obrok.</strong>{' '}
              {[errorMessage(scan.error), ...errorLines(scan.error)].join(' ')}
            </Alert>
          )}
          {!scan.error && lastOk && (
            <Alert tone="success">Obrok {lastOk} je u ispravnoj kutiji.</Alert>
          )}
          <Table caption="Obroci u kutiji">
            <thead>
              <tr>
                <th scope="col">Kod</th>
                <th scope="col">Obrok</th>
                <th scope="col">Dan</th>
                <th scope="col">Alergeni</th>
                <th scope="col">Upotrebiti do</th>
                <th scope="col">Stanje</th>
              </tr>
            </thead>
            <tbody>
              {manifest.units.map((u) => (
                <tr key={u.code}>
                  <td>
                    <SNum>{u.code}</SNum>
                  </td>
                  <td>
                    {u.mealName}
                    <br />
                    <SMuted>
                      {u.slotLabel} · serija {u.batchCode}
                    </SMuted>
                  </td>
                  <td>{formatLocalDate(u.consumptionDate)}</td>
                  <td>{u.allergens.length ? u.allergens.join(', ') : '—'}</td>
                  <td>{u.useByAt ? formatInstant(u.useByAt) : '—'}</td>
                  <td>
                    <Badge tone={u.status === 'VERIFIED' ? 'success' : 'neutral'}>
                      {u.status === 'VERIFIED' ? 'Provereno' : 'Čeka sken'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          <SRow>
            <Button variant="outline" onClick={() => setShowLabels((v) => !v)}>
              {showLabels ? 'Sakrij etikete' : 'Prikaži etikete'}
            </Button>
            {showLabels && labels.data && (
              <Button onClick={() => window.print()}>Štampaj etikete</Button>
            )}
          </SRow>
        </SPrintHide>
        {showLabels && (
          <SPrintArea aria-label="Etikete za štampu">
            {labels.isPending && <Skeleton height={160} />}
            {labels.data && (
              <SLabels>
                {labels.data.map((l) => (
                  <PackageLabel key={l.code} label={l} />
                ))}
              </SLabels>
            )}
          </SPrintArea>
        )}
      </SStack>
    </Card>
  );
};

/** Packing station (spec §12.4): boxes per delivery, scan-to-verify, printable labels. */
export const PackingStation = () => {
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [date, setDate] = useState(() => plusDays(localToday(), 1));
  const [selected, setSelected] = useState<string | null>(null);
  const manifests = useQuery({
    queryKey: KITCHEN_KEYS.manifests(kitchenId, date),
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/kitchens/{id}/manifests', {
          params: { path: { id: kitchenId! }, query: { date } },
        }),
      ),
    enabled: !!kitchenId && /^\d{4}-\d{2}-\d{2}$/.test(date),
  });
  const current = manifests.data?.find((m) => m.id === selected) ?? null;
  const done = manifests.data?.filter((m) => m.status === 'VERIFIED').length ?? 0;

  return (
    <SStack>
      <SPrintHide>
        <SStack $gap={4}>
          <SRow>
            <KitchenPicker value={kitchenId} onChange={setKitchenId} />
            <Input
              label="Datum dostave"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setSelected(null);
              }}
            />
          </SRow>
          {manifests.error && <Alert tone="danger">{errorMessage(manifests.error)}</Alert>}
          {manifests.data && (
            <Card as="section" padding="lg" aria-labelledby="boxes">
              <SSectionHeader>
                <div>
                  <SSectionTitle id="boxes">Kutije za {formatLocalDate(date)}</SSectionTitle>
                  <p>
                    <SNum>
                      {done}/{manifests.data.length}
                    </SNum>{' '}
                    kutija provereno. Kutija nastaje kada se serija spakuje u proizvodnji.
                  </p>
                </div>
              </SSectionHeader>
              <Table caption="Kutije">
                <thead>
                  <tr>
                    <th scope="col">Kupac</th>
                    <th scope="col">Termin</th>
                    <th scope="col">Obroci</th>
                    <th scope="col">Stanje</th>
                    <th scope="col">Radnja</th>
                  </tr>
                </thead>
                <tbody>
                  {manifests.data.map((m) => (
                    <tr key={m.id}>
                      <td>
                        {m.customer}
                        <br />
                        <SMuted>{m.orderNumber}</SMuted>
                      </td>
                      <td>{m.windowLabel}</td>
                      <td>
                        <SNum>
                          {m.verifiedCount}/{m.unitCount}
                        </SNum>
                      </td>
                      <td>
                        <Badge tone={m.status === 'VERIFIED' ? 'success' : 'warning'}>
                          {m.status === 'VERIFIED' ? 'Proverena' : 'Otvorena'}
                        </Badge>
                      </td>
                      <td>
                        <Button
                          size="sm"
                          variant={m.id === selected ? 'primary' : 'outline'}
                          onClick={() => setSelected(m.id)}
                        >
                          Pakuj
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {manifests.data.length === 0 && (
                    <tr>
                      <td colSpan={5}>
                        <SMuted>Nema spakovanih serija za ovaj datum.</SMuted>
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </Card>
          )}
        </SStack>
      </SPrintHide>
      {current && <ManifestPanel key={current.id} manifest={current} />}
    </SStack>
  );
};
