import { unwrap } from '@fitpack/api-client';
import {
  ACTIVITY_OPTIONS,
  decimalInput,
  GOAL_OPTIONS,
  NUTRITION_CONSENT_TEXT,
  SEX_OPTIONS,
  type TActivity,
  type TGoal,
  type TSex,
  type TTraining,
  TRAINING_LABEL,
} from '@fitpack/contracts';
import { Alert, Button, Checkbox, Input, Select } from '@fitpack/ui-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { SLead, STitle } from '@/components/custom/form-layout';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import {
  birthFromIso,
  birthToIso,
  NUTRITION_KEY,
  RECOMMENDATION_KEY,
  useNutrition,
} from '@/lib/nutrition';

type TForm = {
  sex: TSex | '';
  birth: string;
  heightCm: string;
  weightKg: string;
  dailyActivity: TActivity | '';
  trainingDays: string;
  trainingType: TTraining;
  goal: TGoal | '';
  pregnant: boolean;
  consent: boolean;
};

const DAY_OPTIONS = ['0', '1', '2', '3', '4', '5', '6', '7'].map((d) => ({ value: d, label: d }));
const TRAINING_OPTIONS = (Object.entries(TRAINING_LABEL) as [TTraining, string][])
  .filter(([v]) => v !== 'NONE')
  .map(([value, label]) => ({ value, label }));
const plain = (options: readonly { value: string; label: string }[]) =>
  options.map(({ value, label }) => ({ value, label }));

/** All body data on one screen (Moji ciljevi); onboarding asks the same one question at a time. */
const NutritionEditorScreen = () => {
  const nutrition = useNutrition();
  if (!nutrition.data)
    return (
      <Screen>
        {nutrition.isError ? (
          <Alert tone="danger" message={errorMessage(nutrition.error)} />
        ) : (
          <ActivityIndicator />
        )}
      </Screen>
    );
  return <Editor />;
};

const Editor = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const n = useNutrition().data!;
  const p = n.profile;
  const [form, setForm] = useState<TForm>({
    sex: (SEX_OPTIONS.find((o) => o.value === p?.sex)?.value ?? '') as TSex | '',
    birth: birthFromIso(p?.birthDate),
    heightCm: p ? String(Number(p.heightCm)) : '',
    weightKg: n.latestWeightKg ? String(Number(n.latestWeightKg)) : '',
    dailyActivity: (p?.dailyActivity ?? '') as TActivity | '',
    trainingDays: String(p?.trainingDaysPerWeek ?? 0),
    trainingType: (p?.trainingType ?? 'NONE') as TTraining,
    goal: (p?.goal ?? '') as TGoal | '',
    pregnant: p?.pregnantOrBreastfeeding ?? false,
    consent: !!p && !n.consentOutdated,
  });
  const set = <K extends keyof TForm>(key: K, value: TForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const birthDate = birthToIso(form.birth);
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/nutrition', {
          body: {
            sex: form.sex as TSex,
            birthDate,
            heightCm: decimalInput(form.heightCm),
            weightKg: decimalInput(form.weightKg),
            dailyActivity: form.dailyActivity as TActivity,
            trainingDaysPerWeek: Number(form.trainingDays),
            trainingType:
              Number(form.trainingDays) === 0
                ? 'NONE'
                : form.trainingType === 'NONE'
                  ? 'STRENGTH'
                  : form.trainingType,
            goal: form.goal as TGoal,
            pregnantOrBreastfeeding: form.sex !== 'MALE' && form.pregnant,
            consent: form.consent,
            source: 'PROFILE',
            ...(p ? {} : { reminderWeeks: 4 as const }),
          },
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(NUTRITION_KEY, data);
      void queryClient.invalidateQueries({ queryKey: RECOMMENDATION_KEY });
      router.back();
    },
  });
  const ready =
    form.sex &&
    birthDate &&
    form.heightCm &&
    form.weightKg &&
    form.dailyActivity &&
    form.goal &&
    form.consent;

  return (
    <Screen>
      <STitle accessibilityRole="header">
        {p ? 'Izmeni podatke o sebi' : 'Izračunaj dnevne potrebe'}
      </STitle>
      <SLead>Procena kalorija se odmah preračunava. Novu težinu beležimo u istoriju.</SLead>
      {save.isError ? <Alert tone="danger" message={errorMessage(save.error)} /> : null}
      <Select
        label="Pol"
        placeholder="Izaberite"
        options={plain(SEX_OPTIONS)}
        value={form.sex}
        onChange={(v) => set('sex', v as TSex)}
      />
      <Input
        label="Datum rođenja"
        placeholder="DD.MM.GGGG"
        keyboardType="numbers-and-punctuation"
        value={form.birth}
        onChangeText={(v) => set('birth', v)}
        error={form.birth.length >= 8 && !birthDate ? 'Unesite datum kao 17.05.1994.' : undefined}
      />
      <Input
        label="Visina"
        endAdornment="cm"
        keyboardType="decimal-pad"
        value={form.heightCm}
        onChangeText={(v) => set('heightCm', v)}
      />
      <Input
        label="Težina"
        endAdornment="kg"
        keyboardType="decimal-pad"
        value={form.weightKg}
        onChangeText={(v) => set('weightKg', v)}
      />
      <Select
        label="Svakodnevna aktivnost"
        placeholder="Izaberite"
        options={plain(ACTIVITY_OPTIONS)}
        value={form.dailyActivity}
        onChange={(v) => set('dailyActivity', v as TActivity)}
      />
      <Select
        label="Treninga nedeljno"
        options={DAY_OPTIONS}
        value={form.trainingDays}
        onChange={(v) => set('trainingDays', v)}
      />
      <Select
        label="Vrsta treninga"
        options={TRAINING_OPTIONS}
        value={form.trainingType === 'NONE' ? 'STRENGTH' : form.trainingType}
        onChange={(v) => set('trainingType', v as TTraining)}
        disabled={form.trainingDays === '0'}
      />
      <Select
        label="Cilj"
        placeholder="Izaberite"
        options={plain(GOAL_OPTIONS)}
        value={form.goal}
        onChange={(v) => set('goal', v as TGoal)}
      />
      {form.sex && form.sex !== 'MALE' ? (
        <Checkbox
          label="Trudna sam ili dojim (ne predlažemo smanjen unos)"
          checked={form.pregnant}
          onChange={(v) => set('pregnant', v)}
        />
      ) : null}
      <Checkbox
        label={NUTRITION_CONSENT_TEXT}
        checked={form.consent}
        onChange={(v) => set('consent', v)}
      />
      <Button
        label="Sačuvaj"
        size="lg"
        fullWidth
        loading={save.isPending}
        disabled={!ready}
        onPress={() => save.mutate()}
      />
    </Screen>
  );
};

export default NutritionEditorScreen;
