'use client';

import { type TCookieCategoryAdmin, unwrap } from '@fitpack/api-client';
import {
  Alert,
  Badge,
  Button,
  IconButton,
  Icon,
  Input,
  Modal,
  Skeleton,
  Table,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { SGrid, SMuted, SRow, SStack } from '../catalog-layout';
import { ConfirmDialog } from '../confirm-dialog';
import { PageHeader } from '../page-header';
import { CATEGORIES_KEY, DRAFT_KEY, UNPUBLISHED_NOTE } from './data';

const errorText = (e: unknown) => [errorMessage(e), ...errorLines(e)].join(' ');
type TEditing = TCookieCategoryAdmin | 'new' | null;

const CategoryEditor = ({ editing, onClose }: { editing: TEditing; onClose: () => void }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ key: '', label: '', description: '', sortOrder: '50' });
  const [prev, setPrev] = useState<TEditing>(null);
  if (editing !== prev) {
    setPrev(editing);
    if (editing) {
      setForm(
        editing === 'new'
          ? { key: '', label: '', description: '', sortOrder: '50' }
          : {
              key: editing.key,
              label: editing.label,
              description: editing.description,
              sortOrder: String(editing.sortOrder),
            },
      );
    }
  }
  const isNew = editing === 'new';
  const save = useMutation({
    mutationFn: () => {
      const body = {
        label: form.label.trim(),
        description: form.description.trim(),
        sortOrder: Number(form.sortOrder) || 0,
      };
      return unwrap(
        isNew
          ? api.POST('/v1/admin/privacy/cookies/categories', { body: { ...body, key: form.key } })
          : api.PUT('/v1/admin/privacy/cookies/categories/{id}', {
              params: { path: { id: (editing as TCookieCategoryAdmin).id } },
              body,
            }),
      );
    },
    onSuccess: (rows) => {
      queryClient.setQueryData(CATEGORIES_KEY, rows);
      void queryClient.invalidateQueries({ queryKey: DRAFT_KEY });
      save.reset();
      onClose();
    },
  });
  return (
    <Modal
      open={editing !== null}
      onClose={onClose}
      title={isNew ? 'Nova kategorija' : 'Izmena kategorije'}
      description={UNPUBLISHED_NOTE}
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={
              form.label.trim().length < 2 ||
              form.description.trim().length < 10 ||
              (isNew && !form.key)
            }
          >
            Sačuvaj
          </Button>
        </>
      }
    >
      <SStack $gap={4}>
        {save.error && <Alert tone="danger">{errorText(save.error)}</Alert>}
        <SGrid $min={200}>
          <Input
            label="Ključ (za kod)"
            hint={isNew ? 'npr. personalization; ne menja se posle čuvanja' : 'Ključ se ne menja.'}
            value={form.key}
            disabled={!isNew}
            onChange={(e) => setForm({ ...form, key: e.target.value.toLowerCase() })}
          />
          <Input
            label="Redosled"
            type="number"
            value={form.sortOrder}
            onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
          />
        </SGrid>
        <Input
          label="Naziv"
          value={form.label}
          maxLength={80}
          onChange={(e) => setForm({ ...form, label: e.target.value })}
        />
        <Textarea
          label="Opis svrhe (prikazuje se posetiocima)"
          rows={4}
          maxLength={1000}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </SStack>
    </Modal>
  );
};

/** Admin › Pravno i privatnost › Kategorije kolačića (ADR 037). */
export const CookieCategoryManager = () => {
  const queryClient = useQueryClient();
  const list = useQuery({
    queryKey: CATEGORIES_KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/privacy/cookies/categories')),
  });
  const [editing, setEditing] = useState<TEditing>(null);
  const [archiving, setArchiving] = useState<TCookieCategoryAdmin | null>(null);
  const onRows = (rows: TCookieCategoryAdmin[]) => {
    queryClient.setQueryData(CATEGORIES_KEY, rows);
    void queryClient.invalidateQueries({ queryKey: DRAFT_KEY });
  };
  const archive = useMutation({
    mutationFn: (c: TCookieCategoryAdmin) =>
      unwrap(
        c.status === 'ARCHIVED'
          ? api.POST('/v1/admin/privacy/cookies/categories/{id}/restore', {
              params: { path: { id: c.id } },
            })
          : api.POST('/v1/admin/privacy/cookies/categories/{id}/archive', {
              params: { path: { id: c.id } },
            }),
      ),
    onSuccess: (rows) => {
      onRows(rows);
      setArchiving(null);
    },
  });
  const reorder = useMutation({
    mutationFn: (ids: string[]) =>
      unwrap(api.PUT('/v1/admin/privacy/cookies/categories/order', { body: { ids } })),
    onSuccess: onRows,
  });
  const move = (index: number, delta: number) => {
    const ids = (list.data ?? []).map((c) => c.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    reorder.mutate(ids);
  };

  return (
    <SStack $gap={4}>
      <PageHeader
        title="Kategorije kolačića"
        description="Svrhe za koje posetioci daju saglasnost. Ključ je stalan (koristi ga kod i zapisi o saglasnosti) i ne koristi se ponovo ni posle arhiviranja. Neophodna kategorija je uvek uključena."
        actions={<Button onClick={() => setEditing('new')}>Nova kategorija</Button>}
      />
      <Alert tone="info">{UNPUBLISHED_NOTE}</Alert>
      {list.error && <Alert tone="danger">{errorText(list.error)}</Alert>}
      {reorder.error && <Alert tone="danger">{errorText(reorder.error)}</Alert>}
      {list.isPending ? (
        <Skeleton height={200} />
      ) : (
        <Table caption="Kategorije kolačića">
          <thead>
            <tr>
              <th scope="col">Redosled</th>
              <th scope="col">Kategorija</th>
              <th scope="col">Unosi</th>
              <th scope="col">Objavljena verzija</th>
              <th scope="col">Stanje</th>
              <th scope="col">Radnje</th>
            </tr>
          </thead>
          <tbody>
            {list.data?.map((c, i) => (
              <tr key={c.id}>
                <td>
                  <SRow>
                    <IconButton
                      size="sm"
                      variant="ghost"
                      label={`Pomeri gore: ${c.label}`}
                      icon={<Icon name="chevronLeft" style={{ transform: 'rotate(90deg)' }} />}
                      disabled={i === 0 || reorder.isPending}
                      onClick={() => move(i, -1)}
                    />
                    <IconButton
                      size="sm"
                      variant="ghost"
                      label={`Pomeri dole: ${c.label}`}
                      icon={<Icon name="chevronRight" style={{ transform: 'rotate(90deg)' }} />}
                      disabled={i === (list.data?.length ?? 0) - 1 || reorder.isPending}
                      onClick={() => move(i, 1)}
                    />
                  </SRow>
                </td>
                <td>
                  <strong>{c.label}</strong> <SMuted>({c.key})</SMuted>
                  {c.required && (
                    <>
                      {' '}
                      <Badge tone="accent">Obavezna</Badge>
                    </>
                  )}
                  <br />
                  <SMuted>{c.description}</SMuted>
                </td>
                <td>
                  {c.activeEntries}
                  {c.integrationKeys.length > 0 && (
                    <>
                      <br />
                      <SMuted>Integracije: {c.integrationKeys.join(', ')}</SMuted>
                    </>
                  )}
                </td>
                <td>{c.publishedVersion > 0 ? `v${c.publishedVersion}` : 'nije objavljena'}</td>
                <td>
                  <Badge tone={c.status === 'ACTIVE' ? 'success' : 'neutral'}>
                    {c.status === 'ACTIVE' ? 'Aktivna' : 'Arhivirana'}
                  </Badge>
                </td>
                <td>
                  <SRow>
                    <Button size="sm" variant="secondary" onClick={() => setEditing(c)}>
                      Izmeni
                    </Button>
                    {!c.required && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          archive.reset();
                          setArchiving(c);
                        }}
                      >
                        {c.status === 'ARCHIVED' ? 'Vrati' : 'Arhiviraj'}
                      </Button>
                    )}
                  </SRow>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <CategoryEditor editing={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={archiving !== null}
        onClose={() => setArchiving(null)}
        title={archiving?.status === 'ARCHIVED' ? 'Vratiti kategoriju?' : 'Arhivirati kategoriju?'}
        description={archiving ? `${archiving.label} (${archiving.key})` : undefined}
        confirmLabel={archiving?.status === 'ARCHIVED' ? 'Vrati' : 'Arhiviraj'}
        confirmVariant={archiving?.status === 'ARCHIVED' ? 'primary' : 'danger'}
        pending={archive.isPending}
        error={archive.error ? errorText(archive.error) : null}
        onConfirm={() => archive.mutate(archiving!)}
      >
        {archiving && archiving.status !== 'ARCHIVED' && (
          <SMuted>
            {archiving.activeEntries > 0
              ? `Kategorija ima ${archiving.activeEntries} aktivnih unosa${
                  archiving.integrationKeys.length
                    ? ` i integracije ${archiving.integrationKeys.join(', ')}`
                    : ''
                }: premestite ih ili arhivirajte pre arhiviranja kategorije.`
              : 'Ključ ostaje zauzet; ranije saglasnosti ostaju sačuvane.'}
          </SMuted>
        )}
      </ConfirmDialog>
    </SStack>
  );
};
