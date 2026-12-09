'use client';

import { type TCmsPage, type TFaqEntry, unwrap } from '@fitpack/api-client';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  Input,
  Select,
  Skeleton,
  Table,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { formatDateTime } from '@/lib/plans';
import { SGrid, SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';

const KIND_LABELS: Record<string, string> = {
  PAGE: 'Stranica',
  LEGAL: 'Pravni tekst',
  BLOG: 'Blog',
};
type TKind = 'PAGE' | 'LEGAL' | 'BLOG';
const EMPTY = { slug: '', kind: 'PAGE' as TKind, title: '', summary: '', body: '' };
const PAGES = ['admin', 'cms-pages'] as const;
const FAQ = ['admin', 'faq'] as const;

const PageEditor = ({
  page,
  onDone,
}: {
  page: TCmsPage | null;
  onDone: (p?: TCmsPage) => void;
}) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() =>
    page
      ? {
          slug: page.slug,
          kind: page.kind as TKind,
          title: page.title,
          summary: page.summary ?? '',
          body: page.body,
        }
      : EMPTY,
  );
  const [reviewer, setReviewer] = useState('');
  const body = { ...form, summary: form.summary || undefined };
  const done = (p: TCmsPage) => {
    void queryClient.invalidateQueries({ queryKey: PAGES });
    onDone(p);
  };
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        page
          ? api.PUT('/v1/admin/content/pages/{id}', { params: { path: { id: page.id } }, body })
          : api.POST('/v1/admin/content/pages', { body }),
      ),
    onSuccess: done,
  });
  const publish = useMutation({
    mutationFn: (on: boolean) =>
      unwrap(
        on
          ? api.POST('/v1/admin/content/pages/{id}/publish', { params: { path: { id: page!.id } } })
          : api.POST('/v1/admin/content/pages/{id}/unpublish', {
              params: { path: { id: page!.id } },
            }),
      ),
    onSuccess: done,
  });
  const review = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/content/pages/{id}/legal-review', {
          params: { path: { id: page!.id } },
          body: { reviewer },
        }),
      ),
    onSuccess: done,
  });
  const error = save.error ?? publish.error ?? review.error;
  return (
    <Card as="section" padding="lg" aria-labelledby="editor">
      <SStack $gap={4}>
        <SSectionHeader>
          <div>
            <SSectionTitle id="editor">{page ? page.title : 'Nova stranica'}</SSectionTitle>
            <p>
              Dozvoljeno: naslovi (##), pasusi, liste (-), **podebljano**, _kurziv_ i
              [veza](https://…). Izmena pravnog teksta poništava pravni pregled.
            </p>
          </div>
          {page && (
            <SRow>
              <Badge tone={page.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                {page.status === 'PUBLISHED' ? 'Objavljeno' : 'Nacrt'}
              </Badge>
              <SMuted>v{page.version}</SMuted>
            </SRow>
          )}
        </SSectionHeader>
        {error && (
          <Alert tone="danger">{[errorMessage(error), ...errorLines(error)].join(' ')}</Alert>
        )}
        <SGrid $min={200}>
          <Input
            label="Naslov"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Input
            label="Adresa (slug)"
            hint="mala slova, cifre i crtice"
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })}
          />
          <Select
            label="Vrsta"
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value as TKind })}
            options={Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }))}
          />
        </SGrid>
        <Input
          label="Kratak opis (za pretragu i pregled)"
          value={form.summary}
          onChange={(e) => setForm({ ...form, summary: e.target.value })}
        />
        <Textarea
          label="Tekst"
          rows={16}
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
        />
        <SRow>
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={!form.title || !form.slug || !form.body}
          >
            Sačuvaj
          </Button>
          {page && (
            <Button
              variant="outline"
              onClick={() => publish.mutate(page.status !== 'PUBLISHED')}
              loading={publish.isPending}
            >
              {page.status === 'PUBLISHED' ? 'Povuci sa sajta' : 'Objavi'}
            </Button>
          )}
          <Button variant="ghost" onClick={() => onDone()}>
            Zatvori
          </Button>
        </SRow>
        {page?.kind === 'LEGAL' && (
          <SStack $gap={3}>
            {page.legalReviewedAt ? (
              <Alert tone="success">
                Pravno pregledao: {page.legalReviewer} · {formatDateTime(page.legalReviewedAt)}{' '}
                (verzija {page.version})
              </Alert>
            ) : (
              <Alert tone="warning">
                Nije pravno pregledano — sajt prikazuje napomenu „čeka pravni pregled”.
              </Alert>
            )}
            <SRow>
              <Input
                label="Pregledao (ime i kancelarija)"
                value={reviewer}
                onChange={(e) => setReviewer(e.target.value)}
              />
              <Button
                variant="secondary"
                onClick={() => review.mutate()}
                loading={review.isPending}
                disabled={reviewer.trim().length < 3}
              >
                Upiši pravni pregled
              </Button>
            </SRow>
          </SStack>
        )}
      </SStack>
    </Card>
  );
};

const FaqRow = ({ entry }: { entry: TFaqEntry | null }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() => ({
    category: entry?.category ?? 'Opšte',
    question: entry?.question ?? '',
    answer: entry?.answer ?? '',
    sortOrder: String(entry?.sortOrder ?? 100),
    isPublished: entry?.isPublished ?? false,
  }));
  const body = { ...form, sortOrder: Number(form.sortOrder) || 0 };
  const onSaved = (list: TFaqEntry[]) => {
    queryClient.setQueryData(FAQ, list);
    if (!entry)
      setForm({
        category: 'Opšte',
        question: '',
        answer: '',
        sortOrder: '100',
        isPublished: false,
      });
  };
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        entry
          ? api.PUT('/v1/admin/content/faq/{id}', { params: { path: { id: entry.id } }, body })
          : api.POST('/v1/admin/content/faq', { body }),
      ),
    onSuccess: onSaved,
  });
  const remove = useMutation({
    mutationFn: () =>
      unwrap(api.DELETE('/v1/admin/content/faq/{id}', { params: { path: { id: entry!.id } } })),
    onSuccess: onSaved,
  });
  return (
    <Card as="li" padding="md" muted>
      <SStack $gap={3}>
        <SGrid $min={160}>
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
          <Checkbox
            label="Objavljeno"
            checked={form.isPublished}
            onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
          />
        </SGrid>
        <Input
          label="Pitanje"
          value={form.question}
          onChange={(e) => setForm({ ...form, question: e.target.value })}
        />
        <Textarea
          label="Odgovor"
          rows={3}
          value={form.answer}
          onChange={(e) => setForm({ ...form, answer: e.target.value })}
        />
        {(save.error ?? remove.error) && (
          <Alert tone="danger">{errorMessage(save.error ?? remove.error)}</Alert>
        )}
        <SRow>
          <Button
            size="sm"
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={form.question.length < 5 || form.answer.length < 5}
          >
            {entry ? 'Sačuvaj' : 'Dodaj pitanje'}
          </Button>
          {entry && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => remove.mutate()}
              loading={remove.isPending}
            >
              Obriši
            </Button>
          )}
        </SRow>
      </SStack>
    </Card>
  );
};

/** Website content (spec §15.7, §16.1): pages, legal texts with review, FAQ. */
export const ContentManager = () => {
  const [editing, setEditing] = useState<TCmsPage | 'new' | null>(null);
  const pages = useQuery({
    queryKey: PAGES,
    queryFn: () => unwrap(api.GET('/v1/admin/content/pages')),
  });
  const faq = useQuery({ queryKey: FAQ, queryFn: () => unwrap(api.GET('/v1/admin/content/faq')) });
  if (pages.isPending) return <Skeleton height={300} />;
  if (pages.error) return <Alert tone="danger">{errorMessage(pages.error)}</Alert>;
  return (
    <SStack>
      {editing && (
        <PageEditor
          key={
            editing === 'new'
              ? 'new'
              : `${editing.id}-${editing.version}-${editing.status}-${editing.legalReviewedAt}`
          }
          page={editing === 'new' ? null : editing}
          onDone={(p) => setEditing(p ?? null)}
        />
      )}
      <Card as="section" padding="lg" aria-labelledby="pages">
        <SSectionHeader>
          <SSectionTitle id="pages">Stranice i pravni tekstovi</SSectionTitle>
          <Button size="sm" onClick={() => setEditing('new')}>
            Nova stranica
          </Button>
        </SSectionHeader>
        <Table caption="Stranice">
          <thead>
            <tr>
              <th scope="col">Naslov</th>
              <th scope="col">Vrsta</th>
              <th scope="col">Stanje</th>
              <th scope="col">Izmenjeno</th>
              <th scope="col">Radnja</th>
            </tr>
          </thead>
          <tbody>
            {pages.data.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.title}
                  <br />
                  <SMuted>/{p.slug}</SMuted>
                </td>
                <td>{KIND_LABELS[p.kind] ?? p.kind}</td>
                <td>
                  <Badge tone={p.status === 'PUBLISHED' ? 'success' : 'neutral'}>
                    {p.status === 'PUBLISHED' ? 'Objavljeno' : 'Nacrt'}
                  </Badge>{' '}
                  {p.kind === 'LEGAL' && !p.legalReviewedAt && (
                    <Badge tone="warning">čeka pravni pregled</Badge>
                  )}
                </td>
                <td>
                  <SMuted>
                    v{p.version} · {formatDateTime(p.updatedAt)}
                  </SMuted>
                </td>
                <td>
                  <Button size="sm" variant="outline" onClick={() => setEditing(p)}>
                    Uredi
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
      <Card as="section" padding="lg" aria-labelledby="faq">
        <SSectionHeader>
          <div>
            <SSectionTitle id="faq">Česta pitanja</SSectionTitle>
            <p>Na sajtu se prikazuju samo objavljena pitanja, po kategoriji i redosledu.</p>
          </div>
        </SSectionHeader>
        <SStack as="ul" $gap={3}>
          {(faq.data ?? []).map((f) => (
            <FaqRow key={`${f.id}-${f.question}-${f.isPublished}-${f.sortOrder}`} entry={f} />
          ))}
          <FaqRow entry={null} />
        </SStack>
      </Card>
    </SStack>
  );
};
