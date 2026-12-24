'use client';

import type { Route } from 'next';
import { type TMenuCycleSummary, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Input, Modal, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage, fieldError, formatDate, plural } from '@/lib/catalog';
import { MENU_STATUS_LABELS, MENU_STATUS_TONES, PLAN_KEYS } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SMuted, SRow, SRowLink, SStack } from '../catalog-layout';
import { PageAction } from '../page-action';
import { ConfirmDialog } from '../confirm-dialog';
import { KitchenPicker } from '../kitchen-picker';

const days = (n: number) => `${n} ${plural(n, 'dan', 'dana', 'dana')}`;

/** "od 1. dec 2026, ponavlja se" / "1. dec – 20. dec 2026" / "nije objavljen". */
export const validity = (m: Pick<TMenuCycleSummary, 'startDate' | 'endDate' | 'status'>) =>
  !m.startDate
    ? 'Još nije objavljen'
    : m.endDate
      ? `${formatDate(m.startDate)} – ${formatDate(m.endDate)}`
      : `od ${formatDate(m.startDate)}, ponavlja se`;

const CreateMenuModal = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [kitchenId, setKitchenId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const create = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/admin/menus', { body: { kitchenId: kitchenId!, name, lengthDays: 1 } })),
    onSuccess: async (menu) => {
      await queryClient.invalidateQueries({ queryKey: PLAN_KEYS.menus });
      onClose();
      router.push(`/menus/${menu.id}` as Route);
    },
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novi meni"
      description="Počinjete od jednog dana i dodajete dane i obroke. Kad ga objavite, meni se ponavlja: posle poslednjeg dana opet ide prvi."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            onClick={() => create.mutate()}
            loading={create.isPending}
            disabled={!kitchenId || name.trim().length < 2}
          >
            Napravi meni
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        {create.isError && <Alert tone="danger">{errorMessage(create.error)}</Alert>}
        <KitchenPicker value={kitchenId} onChange={setKitchenId} />
        <Input
          label="Naziv"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="npr. Zimski meni"
          error={fieldError(create.error, 'name')}
          data-autofocus
        />
      </SStack>
    </Modal>
  );
};

/** Menus per kitchen as repeating rotations (ADR 025). */
export const MenuRotations = () => {
  const can = useCan();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<TMenuCycleSummary | null>(null);
  const query = useQuery({
    queryKey: PLAN_KEYS.menus,
    queryFn: () => unwrap(api.GET('/v1/admin/menus')),
  });
  const copy = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/v1/admin/menus/{id}/copy', { params: { path: { id } }, body: {} })),
    onSuccess: async (menu) => {
      await queryClient.invalidateQueries({ queryKey: PLAN_KEYS.menus });
      router.push(`/menus/${menu.id}` as Route);
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE('/v1/admin/menus/{id}', { params: { path: { id } } })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: PLAN_KEYS.menus });
      setDeleting(null);
    },
  });
  const canWrite = can('menus.write');
  return (
    <SStack>
      {canWrite && (
        <PageAction>
          <Button onClick={() => setCreating(true)}>Novi meni</Button>
        </PageAction>
      )}
      {copy.isError && <Alert tone="danger">{errorMessage(copy.error)}</Alert>}
      {query.isError ? (
        <Alert tone="danger">{errorMessage(query.error)}</Alert>
      ) : (
        <Table caption="Meniji" aria-busy={query.isFetching}>
          <thead>
            <tr>
              <th scope="col">Meni</th>
              <th scope="col">Rotacija</th>
              <th scope="col">Važi</th>
              <th scope="col">Danas</th>
              <th scope="col">Status</th>
              {canWrite && <th scope="col">Radnje</th>}
            </tr>
          </thead>
          <tbody>
            {query.data?.map((m) => (
              <tr key={m.id}>
                <td>
                  <SRowLink href={`/menus/${m.id}` as Route}>{m.name}</SRowLink>
                  <br />
                  <SMuted>
                    {m.kitchenName} · {m.optionCount}{' '}
                    {plural(m.optionCount, 'obrok', 'obroka', 'obroka')}
                  </SMuted>
                </td>
                <td>{days(m.lengthDays)}</td>
                <td>{validity(m)}</td>
                <td>
                  {m.todayDayIndex ? <Badge tone="accent">Dan {m.todayDayIndex}</Badge> : '—'}
                </td>
                <td>
                  <Badge tone={MENU_STATUS_TONES[m.status as keyof typeof MENU_STATUS_TONES]}>
                    {MENU_STATUS_LABELS[m.status as keyof typeof MENU_STATUS_LABELS]}
                  </Badge>
                </td>
                {canWrite && (
                  <td>
                    <SRow>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => copy.mutate(m.id)}
                        loading={copy.isPending && copy.variables === m.id}
                      >
                        Kopiraj
                      </Button>
                      {m.status === 'DRAFT' && (
                        <Button size="sm" variant="danger-soft" onClick={() => setDeleting(m)}>
                          Obriši
                        </Button>
                      )}
                    </SRow>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <CreateMenuModal open={creating} onClose={() => setCreating(false)} />
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => {
          remove.reset();
          setDeleting(null);
        }}
        title={`Obrisati nacrt „${deleting?.name ?? ''}“?`}
        description="Nacrt nikad nije objavljen, pa se briše sa svim danima i obrocima."
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        pending={remove.isPending}
        error={remove.isError ? errorMessage(remove.error) : null}
      />
    </SStack>
  );
};
