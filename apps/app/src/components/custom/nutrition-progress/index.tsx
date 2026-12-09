'use client';

import { unwrap } from '@fitpack/api-client';
import {
  Alert,
  Button,
  Card,
  FoodIllustration,
  Input,
  Modal,
  Select,
  Skeleton,
  Table,
} from '@fitpack/ui-web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import {
  ACTIVITY_OPTIONS,
  GOAL_OPTIONS,
  label,
  NUTRITION_KEY,
  RECOMMENDATION_KEY,
  REMINDER_OPTIONS,
  SEX_OPTIONS,
  type TTraining,
  TRAINING_LABEL,
  useNutrition,
} from '@/lib/nutrition';
import { NutritionTargets } from '../nutrition-targets';
import { WeightChart } from './chart';
import { NutritionEditor } from './editor';
import {
  SActions,
  SAddRow,
  SCardTitle,
  SEmpty,
  SFacts,
  SGrid,
  SHeader,
  SMuted,
  SPage,
  SStats,
} from './styles';

const kg = (v: string | number) =>
  `${Number(v).toLocaleString('sr-RS', { maximumFractionDigits: 1 })} kg`;
const SOURCE = { ONBOARDING: 'Podešavanje', PROFILE: 'Profil', REMINDER: 'Podsetnik' } as const;

/** "Moji ciljevi": estimated targets, weight history, body data and reminder settings. */
export const NutritionProgress = () => {
  const queryClient = useQueryClient();
  const nutrition = useNutrition();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [weight, setWeight] = useState('');
  const refresh = (data: unknown) => {
    queryClient.setQueryData(NUTRITION_KEY, data);
    void queryClient.invalidateQueries({ queryKey: RECOMMENDATION_KEY });
  };
  const add = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST('/v1/me/nutrition/measurements', {
          body: { weightKg: Number(weight.replace(',', '.')) },
        }),
      ),
    onSuccess: (data) => {
      refresh(data);
      setWeight('');
    },
  });
  const reminder = useMutation({
    mutationFn: (weeks: string) =>
      unwrap(
        api.PATCH('/v1/me/nutrition/reminder', {
          body: { reminderWeeks: weeks ? (Number(weeks) as 2 | 4 | 8) : null },
        }),
      ),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE('/v1/me/nutrition')),
    onSuccess: (data) => {
      refresh(data);
      setConfirmDelete(false);
    },
  });

  if (nutrition.isPending) return <Skeleton height={420} />;
  if (nutrition.isError) return <Alert tone="danger">{apiErrorText(nutrition.error)}</Alert>;
  const n = nutrition.data;
  const p = n.profile;
  const history = n.measurements;
  const first = history[history.length - 1];
  const change = first && n.latestWeightKg ? Number(n.latestWeightKg) - Number(first.weightKg) : 0;

  return (
    <SPage>
      <SHeader>
        <div>
          <h1>Moji ciljevi</h1>
          <p>Dnevne potrebe, napredak i podaci na osnovu kojih ih računamo.</p>
        </div>
        {p && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Izmeni podatke
          </Button>
        )}
      </SHeader>

      {!p ? (
        <Card padding="lg">
          <SEmpty>
            <FoodIllustration name="scale" size={72} />
            <SCardTitle>Koliko vam treba dnevno?</SCardTitle>
            <SMuted>
              Uz nekoliko podataka o sebi dobijate procenu kalorija i makronutrijenata, preporuku
              paketa i praćenje težine. Sve je opciono i možete obrisati u bilo kom trenutku.
            </SMuted>
            <Button onClick={() => setEditing(true)}>Izračunaj dnevne potrebe</Button>
          </SEmpty>
        </Card>
      ) : (
        <>
          <NutritionTargets targets={n.targets} status={n.targetsStatus} />
          <SGrid>
            <Card padding="lg" as="section" aria-labelledby="progress-title">
              <SCardTitle id="progress-title">Napredak</SCardTitle>
              <SStats>
                <div>
                  <span>Trenutno</span>
                  <strong>{n.latestWeightKg ? kg(n.latestWeightKg) : '—'}</strong>
                </div>
                {history.length > 1 && (
                  <div>
                    <span>Od {new Date(first!.measuredAt).toLocaleDateString('sr-Latn-RS')}</span>
                    <strong>
                      {change > 0 ? '+' : change < 0 ? '−' : ''}
                      {kg(Math.abs(change))}
                    </strong>
                  </div>
                )}
              </SStats>
              {history.length > 1 ? (
                <WeightChart measurements={history} />
              ) : (
                <SMuted>Dodajte novo merenje da biste videli grafikon napretka.</SMuted>
              )}
              <SAddRow
                onSubmit={(e) => {
                  e.preventDefault();
                  add.mutate();
                }}
              >
                <Input
                  label="Nova težina"
                  endAdornment="kg"
                  inputMode="decimal"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                />
                <Button
                  type="submit"
                  loading={add.isPending}
                  disabled={!(Number(weight.replace(',', '.')) >= 35)}
                >
                  Dodaj merenje
                </Button>
              </SAddRow>
              {add.isError && <Alert tone="danger">{apiErrorText(add.error)}</Alert>}
            </Card>
            <Card padding="lg" as="section" aria-labelledby="facts-title">
              <SCardTitle id="facts-title">Moji podaci</SCardTitle>
              <SFacts>
                <dt>Pol</dt>
                <dd>{label(SEX_OPTIONS, p.sex)}</dd>
                <dt>Godine</dt>
                <dd>{n.targets?.ageYears ?? '—'}</dd>
                <dt>Visina</dt>
                <dd>{Number(p.heightCm).toLocaleString('sr-RS')} cm</dd>
                <dt>Dan</dt>
                <dd>{label(ACTIVITY_OPTIONS, p.dailyActivity)}</dd>
                <dt>Trening</dt>
                <dd>
                  {p.trainingDaysPerWeek === 0
                    ? 'Ne treniram'
                    : `${p.trainingDaysPerWeek}× nedeljno · ${TRAINING_LABEL[p.trainingType as TTraining]}`}
                </dd>
                <dt>Cilj</dt>
                <dd>{label(GOAL_OPTIONS, p.goal)}</dd>
              </SFacts>
              <Select
                label="Podseti me da ažuriram težinu"
                options={REMINDER_OPTIONS}
                value={p.reminderWeeks ? String(p.reminderWeeks) : ''}
                onChange={(e) => reminder.mutate(e.target.value)}
                hint="Pitamo vas na početnoj strani da li se nešto promenilo."
              />
              <SActions style={{ marginTop: 16 }}>
                <Button variant="danger-soft" onClick={() => setConfirmDelete(true)}>
                  Obriši podatke o telu
                </Button>
              </SActions>
            </Card>
          </SGrid>
          {history.length > 0 && (
            <Table caption="Istorija merenja">
              <thead>
                <tr>
                  <th scope="col">Datum</th>
                  <th scope="col">Težina</th>
                  <th scope="col">Visina</th>
                  <th scope="col">Izvor</th>
                </tr>
              </thead>
              <tbody>
                {history.map((m) => (
                  <tr key={m.id}>
                    <td>{new Date(m.measuredAt).toLocaleDateString('sr-Latn-RS')}</td>
                    <td>{kg(m.weightKg)}</td>
                    <td>{m.heightCm ? `${Number(m.heightCm).toLocaleString('sr-RS')} cm` : '—'}</td>
                    <td>{SOURCE[m.source as keyof typeof SOURCE] ?? m.source}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </>
      )}

      <NutritionEditor nutrition={n} open={editing} onClose={() => setEditing(false)} />
      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        role="alertdialog"
        size="sm"
        title="Obrisati podatke o telu?"
        description="Brišemo pol, datum rođenja, visinu, aktivnost, cilj i celu istoriju težine. Plan i obroci ostaju isti."
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)} data-autofocus>
              Otkaži
            </Button>
            <Button variant="danger" onClick={() => remove.mutate()} loading={remove.isPending}>
              Obriši
            </Button>
          </>
        }
      />
    </SPage>
  );
};
