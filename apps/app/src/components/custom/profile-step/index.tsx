'use client';

import { type TNutrition, unwrap } from '@fitpack/api-client';
import { profileStepSchema, type TProfileStepForm } from '@fitpack/contracts';
import { Checkbox, Input, SegmentedControl, Skeleton } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { api } from '@/lib/api';
import { apiErrorText, applyApiError } from '@/lib/form-errors';
import {
  ACTIVITY_OPTIONS,
  ageFrom,
  CONSENT_TEXT,
  GOAL_OPTIONS,
  NUTRITION_KEY,
  SEX_OPTIONS,
  type TActivity,
  type TGoal,
  type TSex,
  type TTraining,
  TRAINING_OPTIONS,
  useNutrition,
} from '@/lib/nutrition';
import type { TStepProps } from '@/lib/plan';
import { readPlanIntent } from '@/lib/plan-intent';
import { useDraft, useScreens } from '@/lib/wizard';
import { ChoiceTiles } from '../choice-tiles';
import { NutritionTargets } from '../nutrition-targets';
import { OptionCards } from '../option-cards';
import { WizardStep } from '../wizard-step';
import { SBig, SConsent, SDays } from './styles';

type TBody = {
  wants: '' | 'yes' | 'no';
  consent: boolean;
  sex: TSex | '';
  birthDate: string;
  heightCm: string;
  weightKg: string;
  dailyActivity: TActivity | '';
  trainingDays: string;
  trainingType: TTraining | '';
  goal: TGoal | '';
  pregnant: '' | 'yes' | 'no';
};

const knownSex = (sex: string) => SEX_OPTIONS.find((o) => o.value === sex)?.value;

const fromProfile = (n: TNutrition | undefined, skipped: boolean): TBody => {
  const p = n?.profile;
  return {
    wants: p ? 'yes' : skipped ? 'no' : '',
    consent: !!p && !n?.consentOutdated,
    // Older profiles may hold no sex; the question is then open again.
    sex: (p ? knownSex(p.sex) : readPlanIntent()?.sex) ?? '',
    birthDate: p?.birthDate ?? '',
    heightCm: p ? String(Number(p.heightCm)) : '',
    weightKg: n?.latestWeightKg ? String(Number(n.latestWeightKg)) : '',
    dailyActivity: (p?.dailyActivity as TActivity) ?? '',
    trainingDays: p ? String(p.trainingDaysPerWeek) : '',
    trainingType: p && p.trainingType !== 'NONE' ? (p.trainingType as TTraining) : '',
    goal: (p?.goal as TGoal) ?? '',
    pregnant: p ? (p.pregnantOrBreastfeeding ? 'yes' : 'no') : '',
  };
};

const decimal = (v: string) => Number(v.replace(',', '.'));

/** "O vama": name, optional body questions for a calorie estimate, then a phone number. */
export const ProfileStep = (props: TStepProps) => {
  const nutrition = useNutrition();
  if (nutrition.isPending) return <Skeleton height={320} />;
  return <ProfileFlow {...props} nutrition={nutrition.data} />;
};

const ProfileFlow = ({ nutrition, ...props }: TStepProps & { nutrition?: TNutrition }) => {
  const { onboarding, onDone } = props;
  const queryClient = useQueryClient();
  const [body, setBody] = useDraft<TBody>('PROFILE.body', () =>
    fromProfile(
      nutrition,
      onboarding.steps.some((s) => s.step === 'PROFILE' && s.completed),
    ),
  );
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
  const { register, handleSubmit, setError, formState, trigger, control } =
    useForm<TProfileStepForm>({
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
            birthDate: body.birthDate,
            heightCm: decimal(body.heightCm),
            weightKg: decimal(body.weightKg),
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
      void queryClient.invalidateQueries({ queryKey: ['me', 'nutrition', 'recommendation'] });
      setResult(data);
      screens.next();
    },
  });

  const saveProfile = handleSubmit(async (values) => {
    setFormError(null);
    try {
      onDone(await unwrap(api.PUT('/v1/me/onboarding/steps/profile', { body: values })));
    } catch (error) {
      setFormError(applyApiError(error, setError, ['displayName', 'phone']));
    }
  });

  const next = (event: FormEvent) => {
    event.preventDefault();
    screens.next();
  };
  // The last body question saves the profile, then shows the result.
  const lastQuestion = bodyScreens[bodyScreens.length - 2];
  const answer = (event: FormEvent) => {
    event.preventDefault();
    if (screens.key === lastQuestion) saveBody.mutate();
    else screens.next();
  };
  const common = {
    screenKey: screens.key,
    onBack: screens.back,
    error: screens.key === lastQuestion && saveBody.isError ? apiErrorText(saveBody.error) : null,
    submitting: saveBody.isPending,
    submitLabel: screens.key === lastQuestion ? 'Izračunaj' : undefined,
  };
  const age = ageFrom(body.birthDate);
  const height = decimal(body.heightCm);
  const weight = decimal(body.weightKg);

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
          onSubmit={async (event) => {
            event.preventDefault();
            if (await trigger('displayName')) screens.next();
          }}
        >
          <Input
            label="Ime"
            autoComplete="given-name"
            autoFocus
            {...register('displayName')}
            error={formState.errors.displayName?.message}
          />
        </WizardStep>
      );
    case 'body':
      return (
        <WizardStep
          screenKey="body"
          title={name ? `${name}, želite li preporuku kalorija?` : 'Želite li preporuku kalorija?'}
          hint="Uz nekoliko kratkih pitanja procenićemo koliko vam treba dnevno i predložiti paket i porciju."
          illustration="scale"
          onBack={screens.back}
          submitDisabled={!body.wants || (body.wants === 'yes' && !body.consent)}
          onSubmit={next}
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
          {body.wants === 'yes' && (
            <SConsent>
              <Checkbox
                label={CONSENT_TEXT}
                checked={body.consent}
                onChange={(e) => set('consent', e.target.checked)}
              />
            </SConsent>
          )}
        </WizardStep>
      );
    case 'sex':
      return (
        <WizardStep
          {...common}
          title="Vaš pol"
          hint="Utiče na osnovnu potrošnju energije u formuli."
          submitDisabled={!body.sex}
          onSubmit={answer}
        >
          <ChoiceTiles
            legend="Pol"
            hideLegend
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
          onSubmit={answer}
        >
          <SBig>
            <Input
              label="Datum rođenja"
              type="date"
              value={body.birthDate}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(e) => set('birthDate', e.target.value)}
              error={body.birthDate && !(age >= 14 && age <= 110) ? 'Proverite datum.' : undefined}
            />
          </SBig>
        </WizardStep>
      );
    case 'height':
      return (
        <WizardStep
          {...common}
          title="Koliko ste visoki?"
          illustration="ruler"
          submitDisabled={!(height >= 120 && height <= 230)}
          onSubmit={answer}
        >
          <SBig>
            <Input
              label="Visina"
              inputMode="decimal"
              endAdornment="cm"
              autoFocus
              value={body.heightCm}
              onChange={(e) => set('heightCm', e.target.value)}
              placeholder="npr. 175"
            />
          </SBig>
        </WizardStep>
      );
    case 'weight':
      return (
        <WizardStep
          {...common}
          title="Koliko trenutno imate kilograma?"
          hint="Ovaj podatak vidite samo vi. Pratimo ga da bismo pratili napredak."
          illustration="scale"
          submitDisabled={!(weight >= 35 && weight <= 300)}
          onSubmit={answer}
        >
          <SBig>
            <Input
              label="Težina"
              inputMode="decimal"
              endAdornment="kg"
              autoFocus
              value={body.weightKg}
              onChange={(e) => set('weightKg', e.target.value)}
              placeholder="npr. 72,5"
            />
          </SBig>
        </WizardStep>
      );
    case 'activity':
      return (
        <WizardStep
          {...common}
          title="Kakav vam je običan dan?"
          hint="Bez treninga, samo posao i svakodnevno kretanje."
          submitDisabled={!body.dailyActivity}
          onSubmit={answer}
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
          onSubmit={answer}
        >
          <SDays>
            <SegmentedControl
              legend="Treninga nedeljno"
              value={(body.trainingDays || 'x') as string}
              onChange={(v) => set('trainingDays', v)}
              options={['0', '1', '2', '3', '4', '5', '6', '7'].map((d) => ({
                value: d,
                label: d,
              }))}
            />
            <p>
              {body.trainingDays === '0'
                ? 'Bez treninga, i to je u redu.'
                : body.trainingDays
                  ? `${body.trainingDays}× nedeljno`
                  : 'Izaberite broj.'}
            </p>
          </SDays>
        </WizardStep>
      );
    case 'trainingType':
      return (
        <WizardStep
          {...common}
          title="Kako najčešće trenirate?"
          submitDisabled={!body.trainingType}
          onSubmit={answer}
          wide
        >
          <ChoiceTiles
            legend="Vrsta treninga"
            hideLegend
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
        <WizardStep
          {...common}
          title="Šta vam je cilj?"
          submitDisabled={!body.goal}
          onSubmit={answer}
        >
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
          onSubmit={answer}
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
          hint="Na osnovu ovoga predložićemo paket i porciju kada izaberete obroke."
          illustration="party"
          wide
          onBack={screens.back}
          onSubmit={next}
        >
          {result && <NutritionTargets targets={result.targets} status={result.targetsStatus} />}
        </WizardStep>
      );
    default:
      return (
        <WizardStep
          screenKey="phone"
          title={name ? `Drago nam je, ${name}! Kako da vas dobijemo?` : 'Kako da vas dobijemo?'}
          hint="Dostavljač zove samo ako ne može da pronađe adresu. Možete i da preskočite."
          illustration="phone"
          error={formError}
          submitting={formState.isSubmitting}
          submitLabel={phone ? 'Nastavi' : 'Preskoči'}
          onBack={screens.back}
          onSubmit={saveProfile}
        >
          <Input
            label="Telefon (opciono)"
            type="tel"
            autoComplete="tel"
            placeholder="064 123 4567"
            autoFocus
            {...register('phone')}
            error={formState.errors.phone?.message}
          />
        </WizardStep>
      );
  }
};
