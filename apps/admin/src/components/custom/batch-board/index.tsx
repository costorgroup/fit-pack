'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { Alert, Badge, Button, Card, Input, Select, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage, formatQty, formatRsd, TIER_LABELS } from '@/lib/catalog';
import { BATCH_STATUS_LABELS, batchTone, KITCHEN_KEYS } from '@/lib/kitchen';
import { useCan } from '@/lib/session';
import { SGrid, SMuted, SNum, SRow, SStack } from '../catalog-layout';
import { SBatchHeader, SCheckList, SShort, SSteps } from './styles';
import type { TBatchBoardProps, TBatchCardProps } from './types';

type TAction = 'reserve' | 'start' | 'approve' | 'pack';

const BatchCard = ({ batch, onChanged }: TBatchCardProps) => {
  const can = useCan();
  const path = { params: { path: { id: batch.id } } };
  const [produced, setProduced] = useState(String(batch.plannedPortions));
  const [wasted, setWasted] = useState('0');
  const [check, setCheck] = useState({
    checkName: batch.requiredChecks[0] ?? '',
    result: 'PASS' as 'PASS' | 'FAIL',
    measurement: '',
    correctiveAction: '',
  });
  const [rejectReason, setRejectReason] = useState('');

  const action = useMutation({
    mutationFn: (kind: TAction) => {
      if (kind === 'reserve')
        return unwrap(api.POST('/v1/admin/production-batches/{id}/reserve', path));
      if (kind === 'start')
        return unwrap(api.POST('/v1/admin/production-batches/{id}/start', path));
      if (kind === 'approve')
        return unwrap(api.POST('/v1/admin/production-batches/{id}/approve', path));
      return unwrap(api.POST('/v1/admin/production-batches/{id}/pack', path));
    },
    onSuccess: onChanged,
  });
  const complete = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/production-batches/{id}/complete', {
          ...path,
          body: { producedPortions: Number(produced), wastedPortions: Number(wasted) },
        }),
      ),
    onSuccess: onChanged,
  });
  const record = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/production-batches/{id}/checks', {
          ...path,
          body: {
            checkName: check.checkName,
            result: check.result,
            measurement: check.measurement || undefined,
            correctiveAction: check.correctiveAction || undefined,
          },
        }),
      ),
    onSuccess: () => {
      setCheck((c) => ({ ...c, measurement: '', correctiveAction: '' }));
      onChanged();
    },
  });
  const reject = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/production-batches/{id}/reject', {
          ...path,
          body: { reason: rejectReason },
        }),
      ),
    onSuccess: onChanged,
  });
  const error = action.error ?? complete.error ?? record.error ?? reject.error;
  const latest = new Map(batch.checks.map((c) => [c.checkName, c] as const));
  const canRelease = can('production.release');
  const status = batch.status;
  const active = !['PACKED', 'RELEASED', 'REJECTED'].includes(status);

  return (
    <Card as="article" padding="lg" aria-label={`Serija ${batch.code}`}>
      <SStack $gap={4}>
        <SBatchHeader>
          <div>
            <h3>{batch.recipeName}</h3>
            <p>
              <SNum>{batch.code}</SNum> ·{' '}
              {TIER_LABELS[batch.portionTier as keyof typeof TIER_LABELS]} porcija ·{' '}
              <SNum>{batch.plannedPortions}</SNum> porcija
              {batch.producedPortions !== null && (
                <>
                  {' '}
                  · urađeno <SNum>{batch.producedPortions}</SNum>, otpis{' '}
                  <SNum>{batch.wastedPortions}</SNum>
                </>
              )}
            </p>
            <p>
              Materijal: procena {formatRsd(batch.estimatedMaterialCost)}
              {batch.actualMaterialCost && <> · stvarno {formatRsd(batch.actualMaterialCost)}</>}
              {batch.useByAt && <> · upotrebiti do {formatInstant(batch.useByAt)}</>}
            </p>
          </div>
          <Badge tone={batchTone(status)}>{BATCH_STATUS_LABELS[status] ?? status}</Badge>
        </SBatchHeader>

        {error && (
          <Alert tone="danger">{[errorMessage(error), ...errorLines(error)].join(' ')}</Alert>
        )}
        {batch.rejectedReason && <Alert tone="danger">Odbačena: {batch.rejectedReason}</Alert>}

        <Table caption={`Sastojci serije ${batch.code}`}>
          <thead>
            <tr>
              <th scope="col">Sastojak</th>
              <th scope="col">Potrebno</th>
              <th scope="col">Rezervisano</th>
              <th scope="col">Izdato</th>
            </tr>
          </thead>
          <tbody>
            {batch.requirements.map((r) => {
              const missing = Number(r.required) - Number(r.reserved) - Number(r.consumed);
              return (
                <tr key={r.name}>
                  <td>{r.name}</td>
                  <td>
                    <SNum>{formatQty(r.required, r.canonicalUnit)}</SNum>
                  </td>
                  <td>
                    <SNum>{formatQty(r.reserved, r.canonicalUnit)}</SNum>{' '}
                    {missing > 0.00005 && (
                      <SShort>nedostaje {formatQty(missing.toFixed(4), r.canonicalUnit)}</SShort>
                    )}
                  </td>
                  <td>
                    <SNum>{formatQty(r.consumed, r.canonicalUnit)}</SNum>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>

        {batch.steps.length > 0 && (
          <SSteps>
            <summary>Postupak ({batch.steps.length} koraka)</summary>
            <ol>
              {batch.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </SSteps>
        )}

        <div>
          <SMuted>Obavezne kontrole</SMuted>
          <SCheckList>
            {batch.requiredChecks.map((name) => {
              const c = latest.get(name);
              return (
                <li key={name}>
                  <Badge
                    tone={
                      c?.result === 'PASS' ? 'success' : c?.result === 'FAIL' ? 'danger' : 'neutral'
                    }
                  >
                    {c ? (c.result === 'PASS' ? 'Prošla' : 'Nije prošla') : 'Nije upisana'}
                  </Badge>
                  {name}
                  {c?.measurement && <SMuted>· {c.measurement}</SMuted>}
                  {c?.correctiveAction && <SMuted>· korekcija: {c.correctiveAction}</SMuted>}
                </li>
              );
            })}
          </SCheckList>
        </div>

        {canRelease && status === 'PLANNED' && (
          <SRow>
            {can('production.lock') && !batch.fullyCovered && (
              <Button
                variant="outline"
                onClick={() => action.mutate('reserve')}
                loading={action.isPending && action.variables === 'reserve'}
              >
                Dopuni rezervaciju
              </Button>
            )}
            <Button
              onClick={() => action.mutate('start')}
              loading={action.isPending && action.variables === 'start'}
            >
              Počni — izdaj sastojke
            </Button>
            {!batch.fullyCovered && (
              <SMuted>Pre početka sve mora biti rezervisano (primite robu).</SMuted>
            )}
          </SRow>
        )}

        {canRelease && status === 'IN_PROGRESS' && (
          <SGrid $min={160}>
            <Input
              label="Ispravne porcije"
              inputMode="numeric"
              value={produced}
              onChange={(e) => setProduced(e.target.value.replace(/\D/g, ''))}
            />
            <Input
              label="Otpisane porcije"
              inputMode="numeric"
              value={wasted}
              onChange={(e) => setWasted(e.target.value.replace(/\D/g, ''))}
            />
            <Button
              onClick={() => complete.mutate()}
              loading={complete.isPending}
              disabled={!produced}
            >
              Završi seriju
            </Button>
          </SGrid>
        )}

        {canRelease && (status === 'IN_PROGRESS' || status === 'QC_PENDING') && (
          <SGrid $min={180}>
            <Select
              label="Kontrola"
              value={check.checkName}
              onChange={(e) => setCheck({ ...check, checkName: e.target.value })}
              options={batch.requiredChecks.map((c) => ({ value: c, label: c }))}
            />
            <Select
              label="Rezultat"
              value={check.result}
              onChange={(e) => setCheck({ ...check, result: e.target.value as 'PASS' | 'FAIL' })}
              options={[
                { value: 'PASS', label: 'Prošla' },
                { value: 'FAIL', label: 'Nije prošla' },
              ]}
            />
            <Input
              label="Merenje"
              placeholder="npr. 78 °C"
              value={check.measurement}
              onChange={(e) => setCheck({ ...check, measurement: e.target.value })}
            />
            {check.result === 'FAIL' && (
              <Input
                label="Korektivna radnja"
                value={check.correctiveAction}
                onChange={(e) => setCheck({ ...check, correctiveAction: e.target.value })}
              />
            )}
            <Button
              variant="secondary"
              onClick={() => record.mutate()}
              loading={record.isPending}
              disabled={!check.checkName}
            >
              Upiši kontrolu
            </Button>
          </SGrid>
        )}

        <SRow>
          {canRelease && status === 'QC_PENDING' && (
            <Button
              onClick={() => action.mutate('approve')}
              loading={action.isPending && action.variables === 'approve'}
            >
              Odobri za pakovanje
            </Button>
          )}
          {can('packing.verify') && status === 'APPROVED_FOR_PACKING' && (
            <Button
              onClick={() => action.mutate('pack')}
              loading={action.isPending && action.variables === 'pack'}
            >
              Napravi etikete i rasporedi u kutije
            </Button>
          )}
          {(status === 'PACKED' || status === 'RELEASED') && (
            <SMuted>
              <SNum>{batch.unitCount}</SNum> obeleženih obroka — proverite ih na stanici za
              pakovanje.
            </SMuted>
          )}
        </SRow>

        {canRelease && active && (
          <SRow>
            <Input
              label="Razlog odbacivanja"
              hideLabel
              placeholder="Razlog odbacivanja serije"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
            />
            <Button
              variant="danger-soft"
              onClick={() => reject.mutate()}
              loading={reject.isPending}
              disabled={rejectReason.trim().length < 3}
            >
              Odbaci seriju
            </Button>
          </SRow>
        )}
      </SStack>
    </Card>
  );
};

/** Batches of a locked production plan: issue, complete, QC, approve, pack (ADR 011). */
export const BatchBoard = ({ planId }: TBatchBoardProps) => {
  const queryClient = useQueryClient();
  const key = KITCHEN_KEYS.plan(planId);
  const plan = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(api.GET('/v1/admin/production-plans/{id}', { params: { path: { id: planId } } })),
  });
  const onChanged = () => {
    void queryClient.invalidateQueries({ queryKey: key });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'production-preview'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'stock'] });
  };
  if (plan.isPending) return <Skeleton height={240} />;
  if (plan.error) return <Alert tone="danger">{errorMessage(plan.error)}</Alert>;
  return (
    <SStack $gap={4}>
      <SMuted>Zaključano {formatInstant(plan.data.lockedAt)}</SMuted>
      {plan.data.batches.map((b) => (
        <BatchCard key={b.id} batch={b} onChanged={onChanged} />
      ))}
    </SStack>
  );
};
