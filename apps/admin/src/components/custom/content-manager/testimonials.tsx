'use client';

import { type TTestimonial, unwrap } from '@fitpack/api-client';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Input,
  Modal,
  Skeleton,
  Table,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { SGrid, SMuted, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';
import { PageAction } from '../page-action';
import { SActions } from './styles';
import { LangSwitch, type TContentLang } from './lang-switch';

const KEY = ['admin', 'testimonials'] as const;
const PATH = '/v1/admin/content/testimonials';
const ENTRY_PATH = '/v1/admin/content/testimonials/{id}';

const toForm = (entry: TTestimonial | null) => ({
  authorName: entry?.authorName ?? '',
  detail: entry?.detail ?? '',
  quote: entry?.quote ?? '',
  quoteEn: entry?.quoteEn ?? '',
  sortOrder: String(entry?.sortOrder ?? 100),
  consentConfirmed: entry?.consentConfirmed ?? false,
  isPublished: entry?.isPublished ?? false,
});

const TestimonialForm = ({ entry, onDone }: { entry: TTestimonial | null; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() => toForm(entry));
  const [lang, setLang] = useState<TContentLang>('sr');
  const save = useMutation({
    mutationFn: () => {
      const body = { ...form, sortOrder: Number(form.sortOrder) || 0 };
      return unwrap(
        entry
          ? api.PUT(ENTRY_PATH, { params: { path: { id: entry.id } }, body })
          : api.POST(PATH, { body }),
      );
    },
    onSuccess: (list) => {
      queryClient.setQueryData(KEY, list);
      onDone();
    },
  });
  return (
    <FormModal
      title={entry ? 'Uredi utisak' : 'Novi utisak'}
      onClose={onDone}
      onSubmit={() => save.mutate()}
      submitting={save.isPending}
      submitDisabled={form.authorName.trim().length < 2 || form.quote.trim().length < 10}
      error={save.error}
    >
      <LangSwitch value={lang} onChange={setLang} />
      {lang === 'sr' ? (
        <>
          <Textarea
            label="Utisak"
            rows={4}
            maxLength={600}
            value={form.quote}
            onChange={(e) => setForm({ ...form, quote: e.target.value })}
          />
        </>
      ) : (
        <>
          <Textarea
            label="Utisak na engleskom (opciono)"
            rows={4}
            maxLength={600}
            value={form.quoteEn}
            onChange={(e) => setForm({ ...form, quoteEn: e.target.value })}
          />
        </>
      )}
      <SGrid $min={200}>
        <Input
          label="Ime kupca"
          value={form.authorName}
          onChange={(e) => setForm({ ...form, authorName: e.target.value })}
        />
        <Input
          label="Ispod imena (opciono)"
          placeholder="npr. FitBalance, tri nedelje"
          value={form.detail}
          onChange={(e) => setForm({ ...form, detail: e.target.value })}
        />
        <Input
          label="Redosled"
          inputMode="numeric"
          value={form.sortOrder}
          onChange={(e) => setForm({ ...form, sortOrder: e.target.value.replace(/\D/g, '') })}
        />
      </SGrid>
      <Checkbox
        label="Kupac je pristao da objavimo njegovo ime i utisak"
        checked={form.consentConfirmed}
        onChange={(e) =>
          setForm({
            ...form,
            consentConfirmed: e.target.checked,
            isPublished: e.target.checked && form.isPublished,
          })
        }
      />
      <Checkbox
        label="Objavljeno"
        checked={form.isPublished}
        disabled={!form.consentConfirmed}
        onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
      />
    </FormModal>
  );
};

const DeleteDialog = ({ entry, onDone }: { entry: TTestimonial; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE(ENTRY_PATH, { params: { path: { id: entry.id } } })),
    onSuccess: (list) => {
      queryClient.setQueryData(KEY, list);
      onDone();
    },
  });
  return (
    <Modal
      open
      role="alertdialog"
      size="sm"
      title="Obrisati utisak?"
      description="Brisanje je trajno. Ako samo ne treba da se vidi na sajtu, isključite „Objavljeno“."
      onClose={onDone}
      actions={
        <>
          <Button variant="ghost" onClick={onDone}>
            Otkaži
          </Button>
          <Button variant="danger" onClick={() => remove.mutate()} loading={remove.isPending}>
            Obriši
          </Button>
        </>
      }
    >
      {remove.error && <Alert tone="danger">{errorMessage(remove.error)}</Alert>}
    </Modal>
  );
};

/** Utisci kupaca: list, with create and edit in a dialog. */
export const TestimonialList = () => {
  const [editing, setEditing] = useState<TTestimonial | 'new' | null>(null);
  const [deleting, setDeleting] = useState<TTestimonial | null>(null);
  const list = useQuery({ queryKey: KEY, queryFn: () => unwrap(api.GET(PATH)) });
  return (
    <SStack>
      <PageAction>
        <Button onClick={() => setEditing('new')}>Novi utisak</Button>
      </PageAction>
      {editing && (
        <TestimonialForm
          entry={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      )}
      {deleting && <DeleteDialog entry={deleting} onDone={() => setDeleting(null)} />}
      {list.isPending && <Skeleton height={240} />}
      {list.error && <Alert tone="danger">{errorMessage(list.error)}</Alert>}
      {list.data && (
        <Table caption="Utisci kupaca">
          <thead>
            <tr>
              <th scope="col">Kupac</th>
              <th scope="col">Utisak</th>
              <th scope="col">Stanje</th>
              <th scope="col">Radnje</th>
            </tr>
          </thead>
          <tbody>
            {list.data.map((e) => (
              <tr key={e.id}>
                <td>
                  <strong>{e.authorName}</strong>
                  <br />
                  <SMuted>{e.detail}</SMuted>
                </td>
                <td>{e.quote}</td>
                <td>
                  <Badge tone={e.isPublished ? 'success' : 'neutral'}>
                    {e.isPublished ? 'Objavljeno' : 'Nacrt'}
                  </Badge>
                </td>
                <td>
                  <SActions>
                    <Button size="sm" variant="outline" onClick={() => setEditing(e)}>
                      Uredi
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleting(e)}>
                      Obriši
                    </Button>
                  </SActions>
                </td>
              </tr>
            ))}
            {list.data.length === 0 && (
              <tr>
                <td colSpan={4}>
                  <SMuted>Još nema unosa.</SMuted>
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      )}
    </SStack>
  );
};
