import { type TNutrition, unwrap } from '@fitpack/api-client';
import {
  ACTIVITY_OPTIONS,
  ageFrom,
  decimalInput,
  GOAL_OPTIONS,
  NUTRITION_CONSENT_TEXT,
  profileStepSchema,
  SEX_OPTIONS,
  type TActivity,
  type TGoal,
  type TProfileStepForm,
  type TSex,
  type TTraining,
  TRAINING_OPTIONS,
} from '@fitpack/contracts';
import { Checkbox, Input, SegmentedControl } from '@fitpack/ui-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { birthFromIso, birthToIso, NUTRITION_KEY, RECOMMENDATION_KEY } from '@/lib/nutrition';
import { ChoiceTiles } from '../../choice-tiles';
import { NutritionTargets } from '../../nutrition-targets';
import { OptionCards } from '../../option-cards';
import { WizardStep } from '../../wizard-step';
import type { TStepProps } from '../types';
import { useDraft, useScreens } from '../use-screens';

type TBody = {
  wants: '' | 'yes' | 'no';
  consent: boolean;
  sex: TSex | '';
  birth: string;
  heightCm: string;
  weightKg: string;
  dailyActivity: TActivity | '';
  trainingDays: string;
  trainingType: TTraining | '';
  goal: TGoal | '';
  pregnant: '' | 'yes' | 'no';
};

const fromProfile = (n: TNutrition | undefined): TBody => {
  const p = n?.profile;
  return {
    wants: p ? 'yes' : '',
    consent: !!p && !n?.consentOutdated,
    sex: SEX_OPTIONS.find((o) => o.value === p?.sex)?.value ?? '',
    birth: birthFromIso(p?.birthDate),
    heightCm: p ? String(Number(p.heightCm)) : '',
    weightKg: n?.latestWeightKg ? String(Number(n.latestWeightKg)) : '',
    dailyActivity: (p?.dailyActivity as TActivity) ?? '',
    trainingDays: p ? String(p.trainingDaysPerWeek) : '',
    trainingType: p && p.trainingType !== 'NONE' ? (p.trainingType as TTraining) : '',
    goal: (p?.goal as TGoal) ?? '',
    pregnant: p ? (p.pregnantOrBreastfeeding ? 'yes' : 'no') : '',
  };
};

/** "O vama": name, optional body questions for a calorie estimate, then a phone number. */
export const ProfileStep = ({ nutrition, ...props }: TStepProps & { nutrition?: TNutrition }) => {
  const { onboarding, onDone } = props;
  const queryClient = useQueryClient();
  const [body, setBody] = useDraft<TBody>('PROFILE.body', () => {
    const from = fromProfile(nutrition);
    const skipped = onboarding.steps.some((s) => s.step === 'PROFILE' && s.completed);
    return !from.wants && skipped ? { ...from, wants: 'no' } : from;
  });
  const [result, setResult] = useState<TNutrition | null>(nutrition?.profile ? nutrition : null);
  const set = <K extends keyof TBody>(key: K, value: TBody[K]) =>
    setBody((b) => ({ ...b, [key]: value }));
  const bodyScreens =
    body.wants === 'yes'
      ? [
          'sex',
          'birth',
          'height',
          'weight',
          'activity',
          'training',
          ...(body.trainingDays !== '' && body.trainingDays !== '0' ? ['trainingType'] : []),
          'goal',
          ...(body.sex && body.sex !== 'MALE' ? ['pregnancy'] : []),
          'results',
        ]
      : [];
  const screens = useScreens(['name', 'body', ...bodyScreens, 'phone'], props);
  const [formError, setFormError] = useState<string | null>(null);
  const { control, handleSubmit, formState, trigger } = useForm<TProfileStepForm>({
    resolver: zodResolver(profileStepSchema),
    defaultValues: {
      displayName: onboarding.displayName ?? '',
      phone: onboarding.phoneE164 ?? '',
    },
  });
  const name = useWatch({ control, name: 'displayName' })?.trim();
  const phone = useWatch({ control, name: 'phone' })?.trim();

  const saveBody = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/me/nutrition', {
          body: {
            sex: body.sex as TSex,
            birthDate: birthToIso(body.birth),
            heightCm: decimalInput(body.heightCm),
            weightKg: decimalInput(body.weightKg),
            dailyActivity: body.dailyActivity as TActivity,
            trainingDaysPerWeek: Number(body.trainingDays || 0),
            trainingType:
              body.trainingDays === '0' || !body.trainingType ? 'NONE' : body.trainingType,
            goal: body.goal as TGoal,
            pregnantOrBreastfeeding: body.sex !== 'MALE' && body.pregnant === 'yes',
            consent: body.consent,
            source: 'ONBOARDING',
            ...(nutrition?.profile ? {} : { reminderWeeks: 4 as const }),
          },
        }),
      ),
    onSuccess: (data) => {
      queryClient.setQueryData(NUTRITION_KEY, data);
      void queryClient.invalidateQueries({ queryKey: RECOMMENDATION_KEY });
      setResult(data);
      screens.next();
    },
  });
  const saveProfile = handleSubmit(async (values) => {
    setFormError(null);
    try {
      onDone(await unwrap(api.PUT('/v1/me/onboarding/steps/profile', { body: values })));
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });

  const lastQuestion = bodyScreens[bodyScreens.length - 2];
  const answer = () => (screens.key === lastQuestion ? saveBody.mutate() : screens.next());
  const common = {
    screenKey: screens.key,
    onBack: screens.back,
    onSubmit: answer,
    error: screens.key === lastQuestion && saveBody.isError ? errorMessage(saveBody.error) : null,
    submitting: saveBody.isPending,
    submitLabel: screens.key === lastQuestion ? 'Izračunaj' : undefined,
  };
  const age = ageFrom(birthToIso(body.birth));
  const height = decimalInput(body.heightCm);
  const weight = decimalInput(body.weightKg);

  switch (screens.key) {
    case 'name':
      return (
        <WizardStep
          screenKey="name"
          eyebrow="Dobro došli"
          title="Kako da vas zovemo?"
          hint="Ime koristimo u porukama i na etiketi vašeg paketa."
          illustration="smile"
          onBack={screens.back}
          onSubmit={() => void trigger('displayName').then((ok) => ok && screens.next())}
        >
          <Controller
            control={control}
            name="displayName"
            render={({ field }) => (
              <Input
                label="Ime"
                value={field.value}
                onChangeText={field.onChange}
                autoComplete="given-name"
                autoFocus
                error={formState.errors.displayName?.message}
              />
            )}
          />
        </WizardStep>
      );
    case 'body':
      return (
        <WizardStep
          screenKey="body"
          title={name ? `${name}, želite li preporuku kalorija?` : 'Želite li preporuku kalorija?'}
          hint="Uz nekoliko kratkih pitanja procenićemo koliko vam treba dnevno i predložiti paket."
          illustration="scale"
          onBack={screens.back}
          submitDisabled={!body.wants || (body.wants === 'yes' && !body.consent)}
          onSubmit={screens.next}
        >
          <OptionCards
            legend="Preporuka kalorija"
            value={body.wants}
            onChange={(v) => set('wants', v as TBody['wants'])}
            options={[
              {
                value: 'yes',
                label: 'Da, izračunajte mi',
                description: 'Oko 2 minuta: telo, aktivnost i cilj.',
                illustration: 'flame',
              },
              {
                value: 'no',
                label: 'Preskoči, biram sam',
                description: 'Možete se vratiti kasnije u profilu.',
                illustration: 'bowl',
              },
            ]}
          />
          {body.wants === 'yes' ? (
            <Checkbox
              label={NUTRITION_CONSENT_TEXT}
              checked={body.consent}
              onChange={(v) => set('consent', v)}
            />
          ) : null}
        </WizardStep>
      );
    case 'sex':
      return (
        <WizardStep
          {...common}
          title="Vaš pol"
          hint="Utiče na osnovnu potrošnju energije."
          submitDisabled={!body.sex}
        >
          <ChoiceTiles
            legend="Pol"
            multiple={false}
            size="lg"
            options={SEX_OPTIONS.map((o) => ({ ...o, caption: o.description }))}
            selected={body.sex ? [body.sex] : []}
            onChange={([v]) => v && set('sex', v as TSex)}
          />
        </WizardStep>
      );
    case 'birth':
      return (
        <WizardStep
          {...common}
          title="Kada ste rođeni?"
          hint="Godine menjaju dnevne potrebe. Kalorije računamo od 18 godina."
          illustration="cake"
          submitDisabled={!(age >= 14 && age <= 110)}
        >
          <Input
            label="Datum rođenja"
            placeholder="DD.MM.GGGG"
            keyboardType="numbers-and-punctuation"
            value={body.birth}
            onChangeText={(v) => set('birth', v)}
            error={
              body.birth.length >= 8 && !(age >= 14 && age <= 110) ? 'Proverite datum.' : undefined
            }
          />
        </WizardStep>
      );
    case 'height':
      return (
        <WizardStep
          {...common}
          title="Koliko ste visoki?"
          illustration="ruler"
          submitDisabled={!(height >= 120 && height <= 230)}
        >
          <Input
            label="Visina (cm)"
            keyboardType="decimal-pad"
            value={body.heightCm}
            onChangeText={(v) => set('heightCm', v)}
            placeholder="npr. 175"
            autoFocus
          />
        </WizardStep>
      );
    case 'weight':
      return (
        <WizardStep
          {...common}
          title="Koliko trenutno imate kilograma?"
          hint="Ovaj podatak vidite samo vi."
          illustration="scale"
          submitDisabled={!(weight >= 35 && weight <= 300)}
        >
          <Input
            label="Težina (kg)"
            keyboardType="decimal-pad"
            value={body.weightKg}
            onChangeText={(v) => set('weightKg', v)}
            placeholder="npr. 72,5"
            autoFocus
          />
        </WizardStep>
      );
    case 'activity':
      return (
        <WizardStep
          {...common}
          title="Kakav vam je običan dan?"
          hint="Bez treninga, samo posao i kretanje."
          submitDisabled={!body.dailyActivity}
        >
          <OptionCards
            legend="Svakodnevna aktivnost"
            value={body.dailyActivity}
            onChange={(v) => set('dailyActivity', v as TActivity)}
            options={ACTIVITY_OPTIONS}
          />
        </WizardStep>
      );
    case 'training':
      return (
        <WizardStep
          {...common}
          title="Koliko puta nedeljno trenirate?"
          illustration="dumbbell"
          submitDisabled={body.trainingDays === ''}
        >
          <SegmentedControl
            legend="Treninga nedeljno"
            value={body.trainingDays || 'x'}
            onChange={(v) => set('trainingDays', v)}
            options={['0', '1', '2', '3', '4', '5', '6', '7'].map((d) => ({ value: d, label: d }))}
            fullWidth
          />
        </WizardStep>
      );
    case 'trainingType':
      return (
        <WizardStep
          {...common}
          title="Kako najčešće trenirate?"
          submitDisabled={!body.trainingType}
        >
          <ChoiceTiles
            legend="Vrsta treninga"
            multiple={false}
            size="lg"
            options={TRAINING_OPTIONS.map((o) => ({ ...o, caption: o.description }))}
            selected={body.trainingType ? [body.trainingType] : []}
            onChange={([v]) => v && set('trainingType', v as TTraining)}
          />
        </WizardStep>
      );
    case 'goal':
      return (
        <WizardStep {...common} title="Šta vam je cilj?" submitDisabled={!body.goal}>
          <OptionCards
            legend="Cilj"
            value={body.goal}
            onChange={(v) => set('goal', v as TGoal)}
            options={GOAL_OPTIONS}
          />
        </WizardStep>
      );
    case 'pregnancy':
      return (
        <WizardStep
          {...common}
          title="Da li ste trudni ili dojite?"
          hint="Tada nikad ne predlažemo smanjen unos kalorija."
          illustration="heart"
          submitDisabled={!body.pregnant}
        >
          <OptionCards
            legend="Trudnoća ili dojenje"
            value={body.pregnant}
            onChange={(v) => set('pregnant', v as TBody['pregnant'])}
            options={[
              { value: 'no', label: 'Ne' },
              { value: 'yes', label: 'Da, trudna sam ili dojim' },
            ]}
          />
        </WizardStep>
      );
    case 'results':
      return (
        <WizardStep
          screenKey="results"
          eyebrow="Vaša procena"
          title={result?.targets ? 'Ovo vam treba dnevno' : 'Sačuvali smo vaše podatke'}
          hint="Na osnovu ovoga predložićemo paket i porciju."
          illustration="party"
          onBack={screens.back}
          onSubmit={screens.next}
        >
          {result ? (
            <NutritionTargets targets={result.targets} status={result.targetsStatus} />
          ) : null}
        </WizardStep>
      );
    default:
      return (
        <WizardStep
          screenKey="phone"
          title={name ? `Drago nam je, ${name}! Kako da vas dobijemo?` : 'Kako da vas dobijemo?'}
          hint="Dostavljač zove samo ako ne može da pronađe adresu."
          illustration="phone"
          error={formError}
          submitting={formState.isSubmitting}
          submitLabel={phone ? 'Nastavi' : 'Preskoči'}
          onBack={screens.back}
          onSubmit={() => void saveProfile()}
        >
          <Controller
            control={control}
            name="phone"
            render={({ field }) => (
              <Input
                label="Telefon (opciono)"
                value={field.value ?? ''}
                onChangeText={field.onChange}
                keyboardType="phone-pad"
                autoComplete="tel"
                placeholder="064 123 4567"
                error={formState.errors.phone?.message}
              />
            )}
          />
        </WizardStep>
      );
  }
};
