'use client';

import { type TConsentConfigDto, unwrap } from '@fitpack/api-client';
import type { TConsentConfig } from '@fitpack/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  CookieConsentPreview,
  Modal,
  SegmentedControl,
  Skeleton,
  Table,
  Textarea,
} from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { formatDateTime } from '@/lib/plans';
import { useCan } from '@/lib/session';
import { SBigNumber, SGrid, SMuted, SRow, SSectionTitle, SStack } from '../catalog-layout';
import { ConfirmDialog } from '../confirm-dialog';
import { PageHeader } from '../page-header';
import { CATEGORIES_KEY, DEFINITIONS_KEY, DRAFT_KEY, REVISIONS_KEY } from './data';

const errorText = (e: unknown) => [errorMessage(e), ...errorLines(e)].join(' ');
const APPS = [
  { value: 'WEBSITE', label: 'Sajt' },
  { value: 'APP', label: 'Aplikacija' },
  { value: 'ADMIN', label: 'Administracija' },
  { value: 'MOBILE', label: 'Telefon' },
] as const;
type TApp = (typeof APPS)[number]['value'];

/** The banner and settings exactly as one application will show them. */
const PreviewModal = ({
  title,
  preview,
  onClose,
}: {
  title: string;
  preview: Record<TApp, TConsentConfigDto> | null;
  onClose: () => void;
}) => {
  const [app, setApp] = useState<TApp>('WEBSITE');
  const config = preview?.[app];
  return (
    <Modal
      open={preview !== null}
      onClose={onClose}
      size="lg"
      title={title}
      description="Pregled: ništa se ne čuva i ništa se ne učitava."
      actions={<Button onClick={onClose}>Zatvori</Button>}
    >
      <SStack $gap={4}>
        <SegmentedControl
          legend="Aplikacija"
          value={app}
          onChange={setApp}
          options={APPS.map((a) => ({ value: a.value, label: a.label }))}
        />
        {config && <CookieConsentPreview key={app} config={config as unknown as TConsentConfig} />}
      </SStack>
    </Modal>
  );
};

/** Admin › Pravno i privatnost › Objava i istorija saglasnosti (ADR 037). */
export const ConsentPublisher = () => {
  const queryClient = useQueryClient();
  const can = useCan();
  const draft = useQuery({
    queryKey: DRAFT_KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/privacy/cookies/draft')),
  });
  const revisions = useQuery({
    queryKey: REVISIONS_KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/privacy/cookies/revisions')),
  });
  const stats = useQuery({
    queryKey: [...REVISIONS_KEY, 'stats'],
    queryFn: () => unwrap(api.GET('/v1/admin/privacy/cookies/stats')),
  });
  const [summary, setSummary] = useState('');
  const [extraMaterial, setExtraMaterial] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [previewing, setPreviewing] = useState<{
    title: string;
    preview: Record<TApp, TConsentConfigDto>;
  } | null>(null);
  const [loadingRevision, setLoadingRevision] = useState<string | null>(null);

  const required = draft.data?.requiredMaterialKeys ?? [];
  const material = [...new Set([...required, ...extraMaterial])];
  const changes = draft.data?.changes ?? [];
  const publish = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/privacy/cookies/publish', {
          body: {
            changeSummary: summary.trim(),
            materialKeys: extraMaterial,
            confirm: true,
            expectedNumber: draft.data?.publishedNumber ?? null,
          },
        }),
      ),
    onSuccess: () => {
      setConfirming(false);
      setSummary('');
      setExtraMaterial([]);
      for (const key of [DRAFT_KEY, REVISIONS_KEY, DEFINITIONS_KEY, CATEGORIES_KEY]) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });
  const openRevision = async (id: string, number: number) => {
    setLoadingRevision(id);
    try {
      const detail = await unwrap(
        api.GET('/v1/admin/privacy/cookies/revisions/{id}', { params: { path: { id } } }),
      );
      setPreviewing({ title: `Revizija ${number}`, preview: detail.preview });
    } finally {
      setLoadingRevision(null);
    }
  };
  const canPublish = can('legal.publish');
  const hasChanges = changes.length > 0 || draft.data?.publishedNumber === null;

  return (
    <SStack $gap={4}>
      <PageHeader
        title="Objava i istorija saglasnosti"
        description="Objava zamrzava kategorije i registar u nepromenljivu reviziju koju sajt, aplikacija i administracija odmah koriste. Bitna izmena (nova tehnologija, dobavljač, duže trajanje) poništava ranije dozvole te kategorije i posetioci se pitaju ponovo; odbijanje nikada ne postaje dozvola."
      />
      {draft.error && <Alert tone="danger">{errorText(draft.error)}</Alert>}
      {draft.isPending ? (
        <Skeleton height={200} />
      ) : (
        draft.data && (
          <Card as="section" padding="lg" aria-labelledby="unpublished">
            <SStack $gap={4}>
              <SSectionTitle id="unpublished">
                {draft.data.publishedNumber
                  ? `Neobjavljene izmene (posle revizije ${draft.data.publishedNumber})`
                  : 'Prva objava'}
              </SSectionTitle>
              {changes.length === 0 ? (
                <SMuted>
                  {draft.data.publishedNumber
                    ? 'Nema izmena u odnosu na objavljenu reviziju.'
                    : 'Objavite prvu reviziju da bi posetioci videli popis tehnologija.'}
                </SMuted>
              ) : (
                <ul>
                  {changes.map((c, i) => (
                    <li key={i}>
                      {c.material && <Badge tone="warning">bitno</Badge>} {c.description}{' '}
                      <SMuted>({c.categoryKey})</SMuted>
                    </li>
                  ))}
                </ul>
              )}
              {draft.data.optionalKeys.length > 0 && hasChanges && (
                <SStack $gap={3}>
                  <SMuted>
                    Kategorije za koje se saglasnost traži ponovo (otkrivene bitne izmene su uvek
                    uključene; dodajte i druge ako se svrha suštinski promenila):
                  </SMuted>
                  <SRow>
                    {draft.data.optionalKeys.map((key) => (
                      <Checkbox
                        key={key}
                        label={key}
                        checked={material.includes(key)}
                        disabled={required.includes(key)}
                        onChange={(e) =>
                          setExtraMaterial((list) =>
                            e.target.checked ? [...list, key] : list.filter((k) => k !== key),
                          )
                        }
                      />
                    ))}
                  </SRow>
                </SStack>
              )}
              <Textarea
                label="Opis izmena (za istoriju)"
                rows={3}
                maxLength={1000}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
              <SRow>
                <Button
                  variant="secondary"
                  onClick={() =>
                    setPreviewing({
                      title: 'Pregled pre objave',
                      preview: draft.data!.preview as Record<TApp, TConsentConfigDto>,
                    })
                  }
                >
                  Pregled banera i podešavanja
                </Button>
                {canPublish ? (
                  <Button
                    onClick={() => {
                      publish.reset();
                      setConfirming(true);
                    }}
                    disabled={!hasChanges || summary.trim().length < 5}
                  >
                    Objavi reviziju
                  </Button>
                ) : (
                  <SMuted>Objavu radi administrator sa dozvolom za objavljivanje.</SMuted>
                )}
              </SRow>
            </SStack>
          </Card>
        )
      )}
      {stats.data?.revisionNumber && (
        <SGrid $min={180}>
          {[
            ['Prihvati sve', stats.data.acceptAll],
            ['Samo neophodni', stats.data.necessaryOnly],
            ['Prilagođeno', stats.data.custom],
            ['Povučeno', stats.data.withdraw],
          ].map(([label, n]) => (
            <Card key={label as string} padding="md">
              <SStack $gap={3}>
                <SMuted>
                  {label} · revizija {stats.data!.revisionNumber}
                </SMuted>
                <SBigNumber>{n as number}</SBigNumber>
              </SStack>
            </Card>
          ))}
        </SGrid>
      )}
      <SSectionTitle>Istorija revizija</SSectionTitle>
      {revisions.isPending ? (
        <Skeleton height={160} />
      ) : revisions.data?.length === 0 ? (
        <SMuted>Još nijedna revizija nije objavljena.</SMuted>
      ) : (
        <Table caption="Objavljene revizije">
          <thead>
            <tr>
              <th scope="col">Revizija</th>
              <th scope="col">Objavljeno</th>
              <th scope="col">Opis</th>
              <th scope="col">Ponovo pitano</th>
              <th scope="col">Zapisi</th>
              <th scope="col">Radnje</th>
            </tr>
          </thead>
          <tbody>
            {revisions.data?.map((r) => (
              <tr key={r.id}>
                <td>{r.number}</td>
                <td>
                  {formatDateTime(r.publishedAt)}
                  <br />
                  <SMuted>{r.publishedBy}</SMuted>
                </td>
                <td>{r.changeSummary}</td>
                <td>{r.materialKeys.length ? r.materialKeys.join(', ') : '—'}</td>
                <td>{r.receipts}</td>
                <td>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={loadingRevision === r.id}
                    onClick={() => void openRevision(r.id, r.number)}
                  >
                    Pregled
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <PreviewModal
        title={previewing?.title ?? ''}
        preview={previewing?.preview ?? null}
        onClose={() => setPreviewing(null)}
      />
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Objaviti novu reviziju?"
        description="Revizija odmah važi na sajtu, u aplikaciji i administraciji i ne može se menjati."
        confirmLabel="Objavi"
        confirmVariant="primary"
        pending={publish.isPending}
        error={publish.error ? errorText(publish.error) : null}
        onConfirm={() => publish.mutate()}
      >
        <Alert tone={material.length ? 'warning' : 'info'}>
          {material.length
            ? `Ranije dozvole za: ${material.join(', ')} prestaju da važe; posetioci se pitaju ponovo. Odbijanja ostaju odbijanja.`
            : 'Ranije odluke posetilaca ostaju na snazi.'}
        </Alert>
      </ConfirmDialog>
    </SStack>
  );
};
