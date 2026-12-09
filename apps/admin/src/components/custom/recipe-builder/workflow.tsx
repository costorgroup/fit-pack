'use client';

import { ApiError, type TRecipeVersion, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Checkbox, Input, Modal, Textarea } from '@fitpack/ui-web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import {
  APPROVAL_PROBLEM_LABELS,
  CATALOG_KEYS,
  errorLines,
  errorMessage,
  formatDate,
  STATUS_LABELS,
  STATUS_TONES,
} from '@/lib/catalog';
import { useCan } from '@/lib/session';
import { SMuted, SRow, SSectionHeader, SSectionTitle, SStack } from '../catalog-layout';
import { CHECKLIST } from './data';

const problemText = (error: unknown) => {
  const problems = error instanceof ApiError ? (error.fieldErrors.approval ?? []) : [];
  return problems.length > 0
    ? problems.map((p) => APPROVAL_PROBLEM_LABELS[p] ?? p).join(' ')
    : errorLines(error).join(' ');
};

type TDialog = 'approve' | 'return' | 'retire' | null;

/** Draft → review → approved → retired. Approve, return and retire each open a dialog. */
export const Workflow = ({ version }: { version: TRecipeVersion }) => {
  const can = useCan();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<TDialog>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChecks({});
    setNote('');
    setReason('');
  }, [dialog]);

  const refresh = (data: TRecipeVersion) => {
    queryClient.setQueryData(CATALOG_KEYS.version(version.id), data);
    void queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.analysis(version.id) });
    void queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.recipes });
    void queryClient.invalidateQueries({ queryKey: CATALOG_KEYS.recipe(version.recipeId) });
    setDialog(null);
  };
  const path = { params: { path: { id: version.id } } };
  const submit = useMutation({
    mutationFn: () => unwrap(api.POST('/v1/admin/recipe-versions/{id}/submit', path)),
    onSuccess: refresh,
  });
  const approve = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/recipe-versions/{id}/approve', {
          ...path,
          body: {
            checks: {
              allergensReviewed: !!checks.allergensReviewed,
              nutritionReviewed: !!checks.nutritionReviewed,
              packagingReviewed: !!checks.packagingReviewed,
              foodSafetyReviewed: !!checks.foodSafetyReviewed,
            },
            note: note.trim() || null,
          },
        }),
      ),
    onSuccess: refresh,
  });
  const giveBack = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/admin/recipe-versions/{id}/return', { ...path, body: { reason } })),
    onSuccess: refresh,
  });
  const retire = useMutation({
    mutationFn: () =>
      unwrap(api.POST('/v1/admin/recipe-versions/{id}/retire', { ...path, body: { reason } })),
    onSuccess: refresh,
  });
  const newVersion = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/admin/recipes/{id}/versions', {
          params: { path: { id: version.recipeId } },
        }),
      ),
    onSuccess: (v) => router.push(`/recipes/${version.recipeId}/versions/${v.id}`),
  });
  const close = () => {
    approve.reset();
    giveBack.reset();
    retire.reset();
    setDialog(null);
  };
  const inlineError = [submit, newVersion].find((m) => m.isError)?.error;

  return (
    <Card as="section" padding="lg" aria-labelledby="workflow-title">
      <SSectionHeader>
        <SSectionTitle id="workflow-title">Odobravanje</SSectionTitle>
        <Badge tone={STATUS_TONES[version.status]}>{STATUS_LABELS[version.status]}</Badge>
      </SSectionHeader>
      <SStack $gap={4}>
        {inlineError && (
          <Alert tone="danger" title={errorMessage(inlineError)}>
            {problemText(inlineError)}
          </Alert>
        )}
        {version.status === 'DRAFT' && (
          <>
            <SMuted>
              Kada su namirnice, koraci i porcije gotovi, pošaljite recept šefu kuhinje na pregled.
              Do tada izmene se čuvaju odmah.
            </SMuted>
            {can('recipes.write') && (
              <SRow>
                <Button onClick={() => submit.mutate()} loading={submit.isPending}>
                  Pošalji na pregled
                </Button>
              </SRow>
            )}
          </>
        )}
        {version.status === 'IN_REVIEW' && (
          <>
            <SMuted>
              Verzija čeka pregled. Odobrenjem se trošak, nutritivne vrednosti i alergeni trajno
              beleže.
            </SMuted>
            {can('recipes.approve') && (
              <SRow>
                {can('allergens.review') && (
                  <Button onClick={() => setDialog('approve')}>Odobri…</Button>
                )}
                <Button variant="secondary" onClick={() => setDialog('return')}>
                  Vrati u nacrt…
                </Button>
              </SRow>
            )}
          </>
        )}
        {version.status === 'APPROVED' && (
          <>
            <SMuted>
              Odobreno {formatDate(version.approvedAt)}
              {version.approvalNote ? ` · ${version.approvalNote}` : ''}
            </SMuted>
            <SRow>
              {can('recipes.write') && (
                <Button onClick={() => newVersion.mutate()} loading={newVersion.isPending}>
                  Nova verzija za izmene
                </Button>
              )}
              {can('recipes.approve') && (
                <Button variant="danger-soft" onClick={() => setDialog('retire')}>
                  Povuci…
                </Button>
              )}
            </SRow>
          </>
        )}
        {version.status === 'RETIRED' && can('recipes.write') && (
          <SRow>
            <Button onClick={() => newVersion.mutate()} loading={newVersion.isPending}>
              Nova verzija
            </Button>
          </SRow>
        )}
      </SStack>

      <Modal
        open={dialog === 'approve'}
        onClose={close}
        title={`Odobravanje: ${version.recipeName} v${version.version}`}
        description="Potvrdite svaku stavku. Posle odobrenja verzija se ne menja."
        actions={
          <>
            <Button variant="secondary" onClick={close}>
              Otkaži
            </Button>
            <Button
              onClick={() => approve.mutate()}
              loading={approve.isPending}
              disabled={!CHECKLIST.every((c) => checks[c.key])}
            >
              Odobri verziju
            </Button>
          </>
        }
      >
        <SStack $gap={3}>
          {approve.isError && (
            <Alert tone="danger" title={errorMessage(approve.error)}>
              {problemText(approve.error)}
            </Alert>
          )}
          {CHECKLIST.map((c) => (
            <Checkbox
              key={c.key}
              label={c.label}
              checked={!!checks[c.key]}
              onChange={(e) => setChecks((s) => ({ ...s, [c.key]: e.target.checked }))}
            />
          ))}
          <Textarea
            label="Napomena uz odobrenje (opciono)"
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </SStack>
      </Modal>

      <Modal
        open={dialog === 'return'}
        onClose={close}
        title="Vrati u nacrt"
        description="Autor recepta vidi razlog u revizionom tragu."
        actions={
          <>
            <Button variant="secondary" onClick={close}>
              Otkaži
            </Button>
            <Button
              onClick={() => giveBack.mutate()}
              loading={giveBack.isPending}
              disabled={reason.trim().length < 3}
            >
              Vrati u nacrt
            </Button>
          </>
        }
      >
        <SStack $gap={3}>
          {giveBack.isError && <Alert tone="danger">{errorMessage(giveBack.error)}</Alert>}
          <Input
            label="Razlog"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            data-autofocus
          />
        </SStack>
      </Modal>

      <Modal
        open={dialog === 'retire'}
        onClose={close}
        role="alertdialog"
        size="sm"
        title={`Povući ${version.recipeName} v${version.version}?`}
        description="Povučena verzija se ne nudi u novim menijima. Postojeći meniji i porudžbine ostaju kakvi jesu."
        actions={
          <>
            <Button variant="secondary" onClick={close}>
              Otkaži
            </Button>
            <Button
              variant="danger"
              onClick={() => retire.mutate()}
              loading={retire.isPending}
              disabled={reason.trim().length < 3}
            >
              Povuci verziju
            </Button>
          </>
        }
      >
        <SStack $gap={3}>
          {retire.isError && <Alert tone="danger">{errorMessage(retire.error)}</Alert>}
          <Input
            label="Razlog povlačenja"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            data-autofocus
          />
        </SStack>
      </Modal>
    </Card>
  );
};
