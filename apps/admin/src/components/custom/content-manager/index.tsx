'use client';

import { type TCmsPage, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Input, Select, Skeleton, Table, Textarea } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { formatDateTime } from '@/lib/plans';
import { SGrid, SMuted, SRow, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';
import { PageAction } from '../page-action';
import { LangSwitch, type TContentLang } from './lang-switch';

const KIND_LABELS: Record<string, string> = {
  PAGE: 'Stranica',
  LEGAL: 'Pravni tekst',
  BLOG: 'Blog',
};
type TKind = 'PAGE' | 'LEGAL' | 'BLOG';
const EMPTY = {
  slug: '',
  kind: 'PAGE' as TKind,
  title: '',
  summary: '',
  body: '',
  titleEn: '',
  summaryEn: '',
  bodyEn: '',
};
const PAGES = ['admin', 'cms-pages'] as const;

const PageEditor = ({ page, onDone }: { page: TCmsPage | null; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() =>
    page
      ? {
          slug: page.slug,
          kind: page.kind as TKind,
          title: page.title,
          summary: page.summary ?? '',
          body: page.body,
          titleEn: page.titleEn ?? '',
          summaryEn: page.summaryEn ?? '',
          bodyEn: page.bodyEn ?? '',
        }
      : EMPTY,
  );
  const [reviewer, setReviewer] = useState('');
  const body = { ...form, summary: form.summary || undefined };
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: PAGES });
    onDone();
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
  const [lang, setLang] = useState<TContentLang>('sr');
  const error = save.error ?? publish.error ?? review.error;
  const [saved] = useState(form);
  const isChanged = JSON.stringify(saved) !== JSON.stringify(form);
  const isEnglish = lang === 'en' && form.kind !== 'LEGAL';
  return (
    <FormModal
      title={page ? page.title : 'Nova stranica'}
      description="Dozvoljeno: naslovi (##), pasusi, liste (-), **podebljano**, _kurziv_ i [veza](https://…)."
      onClose={() => onDone()}
      onSubmit={() => save.mutate()}
      submitting={save.isPending}
      submitDisabled={!form.title || !form.slug || !form.body}
      error={error}
      secondary={
        page && (
          <Button
            variant="outline"
            onClick={() => publish.mutate(page.status !== 'PUBLISHED')}
            loading={publish.isPending}
            disabled={isChanged}
          >
            {page.status === 'PUBLISHED' ? 'Povuci sa sajta' : 'Objavi'}
          </Button>
        )
      }
    >
      {form.kind !== 'LEGAL' && <LangSwitch value={lang} onChange={setLang} />}
      {isEnglish ? (
        <>
          <Input
            label="Naslov na engleskom"
            hint="Prazno polje na engleskom sajtu prikazuje srpski tekst."
            value={form.titleEn}
            onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
          />
          <Input
            label="Kratak opis na engleskom"
            value={form.summaryEn}
            onChange={(e) => setForm({ ...form, summaryEn: e.target.value })}
          />
          <Textarea
            label="Tekst na engleskom"
            rows={12}
            value={form.bodyEn}
            onChange={(e) => setForm({ ...form, bodyEn: e.target.value })}
          />
        </>
      ) : (
        <>
          <Input
            label="Naslov"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <SGrid $min={200}>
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
            rows={12}
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
          />
        </>
      )}
      {page?.kind === 'LEGAL' && (
        <>
          {page.legalReviewedAt ? (
            <Alert tone="success">
              Pravno pregledao: {page.legalReviewer} · {formatDateTime(page.legalReviewedAt)}{' '}
              (verzija {page.version}). Izmena teksta poništava pregled.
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
              disabled={reviewer.trim().length < 3 || isChanged}
            >
              Upiši pravni pregled
            </Button>
          </SRow>
        </>
      )}
    </FormModal>
  );
};

/** Pages of the website (spec §15.7), incl. legal texts with their review. */
export const PageList = () => {
  const [editing, setEditing] = useState<TCmsPage | 'new' | null>(null);
  const pages = useQuery({
    queryKey: PAGES,
    queryFn: () => unwrap(api.GET('/v1/admin/content/pages')),
  });
  return (
    <SStack>
      <PageAction>
        <Button onClick={() => setEditing('new')}>Nova stranica</Button>
      </PageAction>
      {editing && (
        <PageEditor page={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
      )}
      {pages.isPending && <Skeleton height={300} />}
      {pages.error && <Alert tone="danger">{errorMessage(pages.error)}</Alert>}
      {pages.data && (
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
      )}
    </SStack>
  );
};
