'use client';

import { type TNutrition, unwrap } from '@fitpack/api-client';
import { Alert, Button, Checkbox, Input, Modal, Select } from '@fitpack/ui-web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import {
  ACTIVITY_OPTIONS,
  CONSENT_TEXT,
  GOAL_OPTIONS,
  NUTRITION_KEY,
  RECOMMENDATION_KEY,
  SEX_OPTIONS,
  type TActivity,
  type TGoal,
  type TSex,
  type TTraining,
  TRAINING_LABEL,
} from '@/lib/nutrition';
import { SFormGrid } from './styles';

const decimal = (v: string) => Number(v.replace(',', '.'));

const initial = (n: TNutrition | undefined) => ({
  sex: (SEX_OPTIONS.find((o) => o.value === n?.profile?.sex)?.value ?? '') as TSex | '',
  birthDate: n?.profile?.birthDate ?? '',
  heightCm: n?.profile ? String(Number(n.profile.heightCm)) : '',
  weightKg: n?.latestWeightKg ? String(Number(n.latestWeightKg)) : '',
  dailyActivity: (n?.profile?.dailyActivity ?? '') as TActivity | '',
  trainingDays: String(n?.profile?.trainingDaysPerWeek ?? 0),
  trainingType: (n?.profile?.trainingType ?? 'NONE') as TTraining,
  goal: (n?.profile?.goal ?? '') as TGoal | '',
  pregnant: n?.profile?.pregnantOrBreastfeeding ?? false,
  consent: !!n?.profile && !n.consentOutdated,
});

/** All body data on one form (profile page); onboarding asks the same one screen at a time. */
export const NutritionEditor = ({
  nutrition,
  open,
  onClose,
}: {
  nutrition: TNutrition | undefined;
  open: boolean;
  onClose: () => void;
}) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(() => initial(nutrition));
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setForm(initial(nutrition));
  }, [open, nutrition]);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/nutrition', {
          body: {
            sex: form.sex as TSex,
            birthDate: form.birthDate,
            heightCm: decimal(form.heightCm),
            weightKg: decimal(form.weightKg),
            dailyActivity: form.dailyActivity as TActivity,
            trainingDaysPerWeek: Number(form.trainingDays),
            trainingType: Number(form.trainingDays) === 0 ? 'NONE' : form.trainingType,
            goal: form.goal as TGoal,
            pregnantOrBreastfeeding: form.sex !== 'MALE' && form.pregnant,
            consent: form.consent,
            source: 'PROFILE',
            ...(nutrition?.profile ? {} : { reminderWeeks: 4 as const }),
          },
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(NUTRITION_KEY, data);
      void queryClient.invalidateQueries({ queryKey: RECOMMENDATION_KEY });
      onClose();
    },
  });
  const ready =
    form.sex &&
    form.birthDate &&
    form.heightCm &&
    form.weightKg &&
    form.dailyActivity &&
    form.goal &&
    form.consent;
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={nutrition?.profile ? 'Izmeni podatke o sebi' : 'Izračunaj dnevne potrebe'}
      description="Procena kalorija se odmah preračunava. Novu težinu beležimo u istoriju."
      actions={
        <>
          <Button variant="secondary" onClick={onClose}>
            Otkaži
          </Button>
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!ready}>
            Sačuvaj
          </Button>
        </>
      }
    >
      {save.isError && <Alert tone="danger">{apiErrorText(save.error)}</Alert>}
      <SFormGrid>
        <Select
          label="Pol"
          placeholder="Izaberite"
          options={SEX_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          value={form.sex}
          onChange={(e) => set('sex', e.target.value as TSex)}
        />
        <Input
          label="Datum rođenja"
          type="date"
          value={form.birthDate}
          onChange={(e) => set('birthDate', e.target.value)}
        />
        <Input
          label="Visina"
          endAdornment="cm"
          inputMode="decimal"
          value={form.heightCm}
          onChange={(e) => set('heightCm', e.target.value)}
        />
        <Input
          label="Težina"
          endAdornment="kg"
          inputMode="decimal"
          value={form.weightKg}
          onChange={(e) => set('weightKg', e.target.value)}
        />
        <Select
          label="Svakodnevna aktivnost"
          placeholder="Izaberite"
          options={ACTIVITY_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          value={form.dailyActivity}
          onChange={(e) => set('dailyActivity', e.target.value as TActivity)}
        />
        <Select
          label="Treninga nedeljno"
          options={['0', '1', '2', '3', '4', '5', '6', '7'].map((d) => ({ value: d, label: d }))}
          value={form.trainingDays}
          onChange={(e) => set('trainingDays', e.target.value)}
        />
        <Select
          label="Vrsta treninga"
          options={Object.entries(TRAINING_LABEL)
            .filter(([v]) => v !== 'NONE')
            .map(([value, label]) => ({ value, label }))}
          value={form.trainingType === 'NONE' ? 'STRENGTH' : form.trainingType}
          onChange={(e) => set('trainingType', e.target.value as TTraining)}
          disabled={form.trainingDays === '0'}
        />
        <Select
          label="Cilj"
          placeholder="Izaberite"
          options={GOAL_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          value={form.goal}
          onChange={(e) => set('goal', e.target.value as TGoal)}
        />
      </SFormGrid>
      {form.sex && form.sex !== 'MALE' && (
        <Checkbox
          label="Trudna sam ili dojim (ne predlažemo smanjen unos)"
          checked={form.pregnant}
          onChange={(e) => set('pregnant', e.target.checked)}
        />
      )}
      <Checkbox
        label={CONSENT_TEXT}
        checked={form.consent}
        onChange={(e) => set('consent', e.target.checked)}
      />
    </Modal>
  );
};
