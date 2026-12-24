'use client';

import { ApiError, type TAddress, unwrap } from '@fitpack/api-client';
import { addressSchema, type TAddressForm } from '@fitpack/contracts';
import { Alert, Input, Skeleton } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeferredValue, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { apiErrorText, applyApiError } from '@/lib/form-errors';
import type { TStepProps } from '@/lib/plan';
import { useDraft, useDrafts, useScreens } from '@/lib/wizard';
import { LocationPicker } from '../location-picker';
import type { TLatLng } from '../location-picker/types';
import { OptionCards } from '../option-cards';
import { WizardStep } from '../wizard-step';
import { SCoverage, SGrid, SRow } from './styles';

const NEW = 'NEW';
const FORM_DRAFT = 'ADDRESS.form';
const round = (n: number) => Math.round(n * 1e5) / 1e5;
const NEW_ADDRESS_SCREENS = ['pin', 'street', 'extras'] as const;
type TScreen = 'city' | 'list' | (typeof NEW_ADDRESS_SCREENS)[number];
type TCity = { id: string; name: string; slug: string; centerLat: number; centerLng: number };

/** The city a website visitor picked (`?grad=`), remembered for the first onboarding question. */
const websiteCity = () => {
  if (typeof window === 'undefined') return null;
  try {
    return new URLSearchParams(window.location.search).get('grad');
  } catch {
    return null;
  }
};

/**
 * City first (ADR 034), then a saved address in that city or a new one in three short screens:
 * map pin → street → courier details. After the first order the city changes only by request.
 */
export const AddressStep = (props: TStepProps) => {
  const addresses = useQuery({
    queryKey: ['me', 'addresses'],
    queryFn: () => unwrap(api.GET('/v1/me/addresses')),
  });
  const cities = useQuery({
    queryKey: ['public', 'cities'],
    queryFn: () => unwrap(api.GET('/v1/public/cities')),
  });
  const myCity = useQuery({
    queryKey: ['me', 'city'],
    queryFn: () => unwrap(api.GET('/v1/me/city')),
  });
  if (addresses.isPending || cities.isPending || myCity.isPending) return <Skeleton height={320} />;
  const list = (cities.data ?? []) as TCity[];
  if (list.length === 0) {
    return <Alert tone="warning">Dostava trenutno nije dostupna ni u jednom gradu.</Alert>;
  }
  return (
    <AddressFlow
      {...props}
      saved={addresses.data ?? []}
      cities={list}
      currentCityId={myCity.data?.city?.id ?? null}
      canChooseCity={!!myCity.data?.canChooseFreely || !myCity.data?.city}
    />
  );
};

const AddressFlow = ({
  saved: allSaved,
  cities,
  currentCityId,
  canChooseCity,
  ...props
}: TStepProps & {
  saved: TAddress[];
  cities: TCity[];
  currentCityId: string | null;
  canChooseCity: boolean;
}) => {
  const { onboarding, onDone } = props;
  const queryClient = useQueryClient();
  const [cityId, setCityId] = useState<string>(
    currentCityId ??
      cities.find((c) => c.slug === websiteCity())?.id ??
      (cities.length === 1 ? cities[0]!.id : ''),
  );
  const city = cities.find((c) => c.id === cityId) ?? cities[0]!;
  const cityName = city.name;
  // Only addresses in the chosen city can be used (ADR 034).
  const saved = allSaved.filter((a) => a.cityId === city.id);
  const chooseCity = useMutation({
    mutationFn: () => unwrap(api.PUT('/v1/me/city', { body: { cityId } })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['me', 'city'] });
      await queryClient.invalidateQueries({ queryKey: ['me', 'addresses'] });
      screens.next();
    },
  });
  const [choice, setChoice] = useState<string>(
    saved.some((a) => a.id === onboarding.addressId)
      ? onboarding.addressId!
      : saved.length > 0
        ? ''
        : NEW,
  );
  const addressKeys: readonly TScreen[] =
    saved.length === 0
      ? NEW_ADDRESS_SCREENS
      : choice === NEW
        ? ['list', ...NEW_ADDRESS_SCREENS]
        : ['list'];
  const keys: readonly TScreen[] = canChooseCity ? ['city', ...addressKeys] : addressKeys;
  const screens = useScreens(keys, props);

  const [location, setLocation] = useDraft<TLatLng | null>('ADDRESS.location', null);
  const [source, setSource] = useDraft<'USER_PINNED' | 'DEVICE_LOCATION'>(
    'ADDRESS.source',
    'USER_PINNED',
  );
  const [formError, setFormError] = useState<string | null>(null);
  const deferred = useDeferredValue(location);
  const coverage = useQuery({
    queryKey: [
      'public',
      'serviceability',
      deferred && round(deferred.lat),
      deferred && round(deferred.lng),
    ],
    queryFn: () =>
      unwrap(
        api.GET('/v1/public/serviceability', {
          params: { query: { lat: deferred!.lat, lng: deferred!.lng } },
        }),
      ),
    enabled: !!deferred,
    staleTime: 60_000,
  });
  const drafts = useDrafts();
  const { register, handleSubmit, setError, formState, trigger, getValues, setValue } =
    useForm<TAddressForm>({
      resolver: zodResolver(addressSchema),
      defaultValues: drafts.has(FORM_DRAFT)
        ? (drafts.get(FORM_DRAFT) as TAddressForm)
        : { street: '', houseNumber: '', postalCode: '34000' },
    });
  const { isDirty, isSubmitSuccessful } = formState;
  // A half-written address is kept on "Nazad"; a saved one is offered in the list instead.
  useEffect(
    () => () => {
      if (isSubmitSuccessful) drafts.clear('ADDRESS.');
      else if (isDirty) drafts.set(FORM_DRAFT, getValues());
    },
    [drafts, getValues, isDirty, isSubmitSuccessful],
  );

  const choose = useMutation({
    mutationFn: (addressId: string) =>
      unwrap(api.PUT('/v1/me/onboarding/steps/address', { body: { addressId } })),
    onSuccess: onDone,
  });

  const saveNew = handleSubmit(async (values) => {
    setFormError(null);
    if (!location) {
      setFormError('Označite lokaciju na mapi.');
      return;
    }
    try {
      const created = await unwrap(
        api.POST('/v1/me/addresses', {
          body: {
            ...values,
            postalCode: values.postalCode || undefined,
            lat: location.lat,
            lng: location.lng,
            locationSource: source,
          },
        }),
      );
      await queryClient.invalidateQueries({ queryKey: ['me', 'addresses'] });
      choose.mutate(created.id);
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.code === 'ADDRESS_NOT_SERVICEABLE'
          ? 'Ova lokacija je van zone dostave. Vratite se i proverite pin na mapi.'
          : applyApiError(error, setError, [
              'street',
              'houseNumber',
              'postalCode',
              'entrance',
              'floor',
              'apartment',
              'intercom',
              'deliveryNotes',
            ]),
      );
    }
  });

  // In the zone and in the chosen city.
  const ok =
    location && coverage.data
      ? coverage.data.serviceable && coverage.data.cityId === city.id
      : null;

  if (screens.key === 'city') {
    return (
      <WizardStep
        screenKey="city"
        title="U kom gradu želite dostavu?"
        hint="Adresu birate u ovom gradu. Kasnije grad menjate zahtevom u profilu."
        illustration="location"
        error={chooseCity.isError ? apiErrorText(chooseCity.error) : null}
        submitting={chooseCity.isPending}
        submitDisabled={!cityId}
        onBack={screens.back}
        onSubmit={(event) => {
          event.preventDefault();
          if (cityId === currentCityId) screens.next();
          else chooseCity.mutate();
        }}
      >
        <OptionCards
          legend="Grad"
          value={cityId}
          onChange={(id) => {
            setCityId(id);
            setChoice('');
            setLocation(null);
          }}
          options={cities.map((c) => ({
            value: c.id,
            label: c.name,
            illustration: 'location' as const,
          }))}
        />
      </WizardStep>
    );
  }

  if (screens.key === 'list') {
    return (
      <WizardStep
        screenKey="list"
        title="Gde da dostavljamo?"
        hint={`Grad: ${cityName}. Izaberite sačuvanu adresu ili dodajte novu.`}
        illustration="home"
        error={choose.isError ? apiErrorText(choose.error) : null}
        submitting={choose.isPending}
        submitDisabled={!choice}
        onBack={screens.back}
        onSubmit={(event) => {
          event.preventDefault();
          if (choice === NEW) screens.next();
          else choose.mutate(choice);
        }}
      >
        <OptionCards
          legend="Adresa dostave"
          value={choice}
          onChange={setChoice}
          options={[
            ...saved.map((a) => ({
              value: a.id,
              label: `${a.street} ${a.houseNumber}`,
              description: [a.cityName, a.zoneName].filter(Boolean).join(' · '),
              illustration: 'home' as const,
            })),
            {
              value: NEW,
              label: 'Nova adresa',
              description: 'Označite je na mapi, proverićemo da li dostavljamo.',
              illustration: 'location' as const,
            },
          ]}
        />
      </WizardStep>
    );
  }

  if (screens.key === 'pin') {
    return (
      <WizardStep
        screenKey="pin"
        title="Označite gde dostavljamo"
        hint="Ukucajte ulicu i broj ili pomerite mapu. Odmah proveravamo da li dostavljamo."
        wide
        moreHint={false}
        submitDisabled={!location || ok !== true}
        onBack={screens.back}
        onSubmit={(event) => {
          event.preventDefault();
          screens.next();
        }}
      >
        <LocationPicker
          city={city}
          value={location}
          status={
            <SCoverage $ok={location ? ok : null} role="status" aria-live="polite">
              {!location
                ? `Grad: ${cityName}. Potražite adresu ili pomerite mapu.`
                : ok === null
                  ? 'Proveravam zonu dostave…'
                  : ok
                    ? Number(coverage.data?.surcharge ?? 0) > 0
                      ? 'Dostavljamo ovde. Preko 5 km od centra paketi mogu biti skuplji.'
                      : 'Dostavljamo na ovu lokaciju.'
                    : coverage.data?.serviceable
                      ? `Ova lokacija nije u gradu ${cityName}.`
                      : 'Ova lokacija je van zone dostave.'}
            </SCoverage>
          }
          onChange={(value, how) => {
            setLocation(value);
            setSource(how);
          }}
          onFound={(address) => {
            setValue('street', address.street, { shouldDirty: true });
            setValue('houseNumber', address.houseNumber ?? '', { shouldDirty: true });
            if (address.postalCode) setValue('postalCode', address.postalCode);
          }}
        />
      </WizardStep>
    );
  }

  if (screens.key === 'street') {
    return (
      <WizardStep
        screenKey="street"
        title="Ulica i broj"
        hint="Kako piše na zgradi, da dostavljač ne mora da traži."
        illustration="home"
        onBack={screens.back}
        onSubmit={async (event) => {
          event.preventDefault();
          if (await trigger(['street', 'houseNumber', 'postalCode'])) screens.next();
        }}
      >
        <SRow>
          <Input
            label="Ulica"
            autoComplete="address-line1"
            autoFocus
            {...register('street')}
            error={formState.errors.street?.message}
          />
          <Input
            label="Broj"
            {...register('houseNumber')}
            error={formState.errors.houseNumber?.message}
          />
        </SRow>
        <Input
          label="Poštanski broj"
          inputMode="numeric"
          autoComplete="postal-code"
          {...register('postalCode')}
          error={formState.errors.postalCode?.message}
        />
      </WizardStep>
    );
  }

  return (
    <WizardStep
      screenKey="extras"
      title="Još par detalja za dostavljača"
      hint="Sve je opciono, ali pomaže da paket stigne brže."
      illustration="truck"
      error={formError ?? (choose.isError ? apiErrorText(choose.error) : null)}
      submitLabel="Sačuvaj adresu"
      submitting={formState.isSubmitting || choose.isPending}
      onBack={screens.back}
      onSubmit={saveNew}
    >
      <SGrid>
        <Input label="Ulaz (opciono)" {...register('entrance')} />
        <Input label="Sprat (opciono)" {...register('floor')} />
        <Input label="Stan (opciono)" {...register('apartment')} />
        <Input label="Interfon (opciono)" {...register('intercom')} />
      </SGrid>
      <Input
        label="Napomena za dostavljača (opciono)"
        placeholder="npr. zvoniti dva puta"
        {...register('deliveryNotes')}
        error={formState.errors.deliveryNotes?.message}
      />
    </WizardStep>
  );
};
