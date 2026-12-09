import { type TNutrition, unwrap } from '@fitpack/api-client';
import {
  ACTIVITY_OPTIONS,
  GOAL_OPTIONS,
  optionLabel,
  REMINDER_OPTIONS,
  SEX_OPTIONS,
  type TTraining,
  TRAINING_LABEL,
} from '@fitpack/contracts';
import { Alert, Button, Card, FoodGroupPicture, Input, Select } from '@fitpack/ui-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { ConfirmDialog } from '@/components/custom/confirm-dialog';
import { SCardTitle, SFact, SHint, SLead, SStrong, STitle } from '@/components/custom/form-layout';
import { NutritionTargets } from '@/components/custom/nutrition-targets';
import { Screen } from '@/components/custom/screen';
import { WeightChart } from '@/components/custom/weight-chart';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { kg, NUTRITION_KEY, RECOMMENDATION_KEY, shortDate, useNutrition } from '@/lib/nutrition';

const SOURCE: Record<string, string> = {
  ONBOARDING: 'Podešavanje',
  PROFILE: 'Profil',
  REMINDER: 'Podsetnik',
};

/** "Moji ciljevi" (ADR 018): estimated targets, weight history, body data and reminder. */
const ProgressScreen = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const nutrition = useNutrition();
  const [weight, setWeight] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const refresh = (data: TNutrition) => {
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

  if (nutrition.isPending)
    return (
      <Screen>
        <ActivityIndicator />
      </Screen>
    );
  if (nutrition.isError)
    return (
      <Screen>
        <Alert tone="danger" message={errorMessage(nutrition.error)} />
      </Screen>
    );
  const n = nutrition.data;
  const p = n.profile;
  const history = n.measurements;
  const first = history[history.length - 1];
  const change = first && n.latestWeightKg ? Number(n.latestWeightKg) - Number(first.weightKg) : 0;

  return (
    <Screen onRefresh={() => void nutrition.refetch()} refreshing={nutrition.isRefetching}>
      <STitle accessibilityRole="header">Moji ciljevi</STitle>
      <SLead>Dnevne potrebe, napredak i podaci na osnovu kojih ih računamo.</SLead>
      {!p ? (
        <Card>
          <FoodGroupPicture illustration="scale" size={72} />
          <SCardTitle accessibilityRole="header">Koliko vam treba dnevno?</SCardTitle>
          <SHint>
            Uz nekoliko podataka o sebi dobijate procenu kalorija i makronutrijenata, preporuku
            paketa i praćenje težine. Sve je opciono i možete obrisati u bilo kom trenutku.
          </SHint>
          <Button
            label="Izračunaj dnevne potrebe"
            fullWidth
            onPress={() => router.push('/nutrition')}
          />
        </Card>
      ) : (
        <>
          <NutritionTargets targets={n.targets} status={n.targetsStatus} />
          <Card>
            <SCardTitle accessibilityRole="header">Napredak</SCardTitle>
            <SFact>
              <SHint>Trenutno</SHint>
              <SStrong>{n.latestWeightKg ? kg(n.latestWeightKg) : '—'}</SStrong>
            </SFact>
            {history.length > 1 ? (
              <SFact>
                <SHint>Od {shortDate(first!.measuredAt)}</SHint>
                <SStrong>
                  {change > 0 ? '+' : change < 0 ? '−' : ''}
                  {kg(Math.abs(change))}
                </SStrong>
              </SFact>
            ) : null}
            {history.length > 1 ? (
              <WeightChart measurements={history} />
            ) : (
              <SHint>Dodajte novo merenje da biste videli grafikon napretka.</SHint>
            )}
            <Input
              label="Nova težina"
              endAdornment="kg"
              keyboardType="decimal-pad"
              value={weight}
              onChangeText={setWeight}
            />
            {add.isError ? <Alert tone="danger" message={errorMessage(add.error)} /> : null}
            <Button
              label="Dodaj merenje"
              fullWidth
              loading={add.isPending}
              disabled={!(Number(weight.replace(',', '.')) >= 35)}
              onPress={() => add.mutate()}
            />
          </Card>
          <Card>
            <SCardTitle accessibilityRole="header">Moji podaci</SCardTitle>
            {(
              [
                ['Pol', optionLabel(SEX_OPTIONS, p.sex)],
                ['Godine', String(n.targets?.ageYears ?? '—')],
                ['Visina', `${Number(p.heightCm).toLocaleString('sr-RS')} cm`],
                ['Dan', optionLabel(ACTIVITY_OPTIONS, p.dailyActivity)],
                [
                  'Trening',
                  p.trainingDaysPerWeek === 0
                    ? 'Ne treniram'
                    : `${p.trainingDaysPerWeek}× nedeljno · ${TRAINING_LABEL[p.trainingType as TTraining]}`,
                ],
                ['Cilj', optionLabel(GOAL_OPTIONS, p.goal)],
              ] as const
            ).map(([label, value]) => (
              <SFact key={label}>
                <SHint>{label}</SHint>
                <SStrong>{value}</SStrong>
              </SFact>
            ))}
            <Select
              label="Podseti me da ažuriram težinu"
              options={REMINDER_OPTIONS}
              value={p.reminderWeeks ? String(p.reminderWeeks) : ''}
              onChange={(v) => reminder.mutate(v)}
              hint="Pitamo vas na početnom ekranu da li se nešto promenilo."
            />
            <Button
              label="Izmeni podatke"
              variant="secondary"
              fullWidth
              onPress={() => router.push('/nutrition')}
            />
            <Button
              label="Obriši podatke o telu"
              variant="danger-soft"
              fullWidth
              onPress={() => setConfirmDelete(true)}
            />
          </Card>
          {history.length > 0 ? (
            <Card>
              <SCardTitle accessibilityRole="header">Istorija merenja</SCardTitle>
              {history.map((m) => (
                <SFact key={m.id} accessible>
                  <SHint>
                    {shortDate(m.measuredAt)} · {SOURCE[m.source] ?? m.source}
                  </SHint>
                  <SStrong>
                    {kg(m.weightKg)}
                    {m.heightCm ? ` · ${Number(m.heightCm).toLocaleString('sr-RS')} cm` : ''}
                  </SStrong>
                </SFact>
              ))}
            </Card>
          ) : null}
        </>
      )}
      <ConfirmDialog
        open={confirmDelete}
        title="Obrisati podatke o telu?"
        description="Brišemo pol, datum rođenja, visinu, aktivnost, cilj i celu istoriju težine. Plan i obroci ostaju isti."
        confirmLabel="Obriši"
        danger
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onClose={() => setConfirmDelete(false)}
      />
    </Screen>
  );
};

export default ProgressScreen;
