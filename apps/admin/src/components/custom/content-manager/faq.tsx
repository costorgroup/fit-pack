'use client';

import { type TFaqEntry, unwrap } from '@fitpack/api-client';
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

const KEY = ['admin', 'faq'] as const;
const PATH = '/v1/admin/content/faq';
const ENTRY_PATH = '/v1/admin/content/faq/{id}';

const toForm = (entry: TFaqEntry | null) => ({
  category: entry?.category ?? 'Opšte',
  question: entry?.question ?? '',
  answer: entry?.answer ?? '',
  sortOrder: String(entry?.sortOrder ?? 100),
  isPublished: entry?.isPublished ?? false,
  questionEn: entry?.questionEn ?? '',
  answerEn: entry?.answerEn ?? '',
});

const FaqForm = ({ entry, onDone }: { entry: TFaqEntry | null; onDone: () => void }) => {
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
      title={entry ? 'Uredi pitanje' : 'Novo pitanje'}
      onClose={onDone}
      onSubmit={() => save.mutate()}
      submitting={save.isPending}
      submitDisabled={form.question.length < 5 || form.answer.length < 5}
      error={save.error}
    >
      <LangSwitch value={lang} onChange={setLang} />
      {lang === 'sr' ? (
        <>
          <Input
            label="Pitanje"
            value={form.question}
            onChange={(e) => setForm({ ...form, question: e.target.value })}
          />
          <Textarea
            label="Odgovor"
            rows={5}
            value={form.answer}
            onChange={(e) => setForm({ ...form, answer: e.target.value })}
          />
        </>
      ) : (
        <>
          <Input
            label="Pitanje na engleskom (opciono)"
            value={form.questionEn}
            onChange={(e) => setForm({ ...form, questionEn: e.target.value })}
          />
          <Textarea
            label="Odgovor na engleskom (opciono)"
            rows={5}
            value={form.answerEn}
            onChange={(e) => setForm({ ...form, answerEn: e.target.value })}
          />
        </>
      )}
      <SGrid $min={200}>
        <Input
          label="Kategorija"
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
        />
        <Input
          label="Redosled"
          inputMode="numeric"
          value={form.sortOrder}
          onChange={(e) => setForm({ ...form, sortOrder: e.target.value.replace(/\D/g, '') })}
        />
      </SGrid>
      <Checkbox
        label="Objavljeno na sajtu"
        checked={form.isPublished}
        onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
      />
    </FormModal>
  );
};

const DeleteDialog = ({ entry, onDone }: { entry: TFaqEntry; onDone: () => void }) => {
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
      title="Obrisati pitanje?"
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

/** Česta pitanja: list, with create and edit in a dialog. */
export const FaqList = () => {
  const [editing, setEditing] = useState<TFaqEntry | 'new' | null>(null);
  const [deleting, setDeleting] = useState<TFaqEntry | null>(null);
  const list = useQuery({ queryKey: KEY, queryFn: () => unwrap(api.GET(PATH)) });
  return (
    <SStack>
      <PageAction>
        <Button onClick={() => setEditing('new')}>Novo pitanje</Button>
      </PageAction>
      {editing && (
        <FaqForm entry={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      )}
      {deleting && <DeleteDialog entry={deleting} onDone={() => setDeleting(null)} />}
      {list.isPending && <Skeleton height={240} />}
      {list.error && <Alert tone="danger">{errorMessage(list.error)}</Alert>}
      {list.data && (
        <Table caption="Česta pitanja">
          <thead>
            <tr>
              <th scope="col">Pitanje</th>
              <th scope="col">Kategorija</th>
              <th scope="col">Stanje</th>
              <th scope="col">Radnje</th>
            </tr>
          </thead>
          <tbody>
            {list.data.map((e) => (
              <tr key={e.id}>
                <td>{e.question}</td>
                <td>
                  {e.category} <SMuted>· {e.sortOrder}</SMuted>
                </td>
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
