import styled from '@emotion/native';
import { ApiError, type TAddress, unwrap } from '@fitpack/api-client';
import { addressSchema, type TAddressForm } from '@fitpack/contracts';
import { Alert, Input } from '@fitpack/ui-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { LocationMap } from '../../location-map';
import type { TLatLng } from '../../location-map/types';
import { OptionCards } from '../../option-cards';
import { WizardStep } from '../../wizard-step';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { TStepProps } from '../types';
import { useDraft, useDrafts, useScreens } from '../use-screens';

const FORM_DRAFT = 'ADDRESS.form';

const SCoverage = styled.Text<{ $ok: boolean | null }>(({ theme, $ok }) => ({
  ...theme.typography.fonts.semibold,
  fontSize: theme.typography.sizesNumber.sm,
  color:
    $ok === null
      ? theme.colors.text.secondary
      : $ok
        ? theme.colors.success.text
        : theme.colors.danger.text,
}));

const NEW = 'NEW';
const round = (n: number) => Math.round(n * 1e5) / 1e5;
type TField =
  | 'street'
  | 'houseNumber'
  | 'postalCode'
  | 'entrance'
  | 'floor'
  | 'apartment'
  | 'intercom'
  | 'deliveryNotes';
const LABELS: Record<TField, string> = {
  street: 'Ulica',
  houseNumber: 'Broj',
  postalCode: 'Poštanski broj',
  entrance: 'Ulaz (opciono)',
  floor: 'Sprat (opciono)',
  apartment: 'Stan (opciono)',
  intercom: 'Interfon (opciono)',
  deliveryNotes: 'Napomena za dostavljača (opciono)',
};

type TCity = { id: string; name: string; slug: string; centerLat: number; centerLng: number };

/**
 * City first (ADR 034), then a saved address in that city or a new one in three screens: map
 * pin → street → courier details. After the first order the city changes only by request.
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
  if (addresses.isPending || cities.isPending || myCity.isPending) return null;
  const list = (cities.data ?? []) as TCity[];
  if (list.length === 0)
    return <Alert tone="warning" message="Dostava trenutno nije dostupna ni u jednom gradu." />;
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
    currentCityId ?? (cities.length === 1 ? cities[0]!.id : ''),
  );
  const city = cities.find((c) => c.id === cityId) ?? cities[0]!;
  const center = { latitude: Number(city.centerLat), longitude: Number(city.centerLng) };
  const cityName = city.name;
  const saved = allSaved.filter((a) => a.cityId === city.id);
  const [choice, setChoice] = useState<string>(
    saved.some((a) => a.id === onboarding.addressId)
      ? onboarding.addressId!
      : saved.length
        ? ''
        : NEW,
  );
  type TKey = 'city' | 'list' | 'pin' | 'street' | 'extras';
  const addressKeys: readonly TKey[] =
    saved.length === 0
      ? ['pin', 'street', 'extras']
      : choice === NEW
        ? ['list', 'pin', 'street', 'extras']
        : ['list'];
  const screens = useScreens<TKey>(canChooseCity ? ['city', ...addressKeys] : addressKeys, props);
  const chooseCity = useMutation({
    mutationFn: () => unwrap(api.PUT('/v1/me/city', { body: { cityId } })),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['me', 'city'] });
      await queryClient.invalidateQueries({ queryKey: ['me', 'addresses'] });
      screens.next();
    },
  });
  const [location, setLocation] = useDraft<TLatLng | null>('ADDRESS.location', null);
  const [source, setSource] = useDraft<'USER_PINNED' | 'DEVICE_LOCATION'>(
    'ADDRESS.source',
    'USER_PINNED',
  );
  const [formError, setFormError] = useState<string | null>(null);
  const coverage = useQuery({
    queryKey: [
      'public',
      'serviceability',
      location && round(location.latitude),
      location && round(location.longitude),
    ],
    queryFn: () =>
      unwrap(
        api.GET('/v1/public/serviceability', {
          params: { query: { lat: location!.latitude, lng: location!.longitude } },
        }),
      ),
    enabled: !!location,
  });
  // In the zone and in the chosen city.
  const ok =
    location && coverage.data
      ? coverage.data.serviceable && coverage.data.cityId === city.id
      : null;
  const drafts = useDrafts();
  const { control, handleSubmit, formState, trigger, getValues, setValue } = useForm<TAddressForm>({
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
    if (!location) return setFormError('Označite lokaciju na mapi.');
    try {
      const created = await unwrap(
        api.POST('/v1/me/addresses', {
          body: {
            ...values,
            postalCode: values.postalCode || undefined,
            lat: location.latitude,
            lng: location.longitude,
            locationSource: source,
          },
        }),
      );
      await queryClient.invalidateQueries({ queryKey: ['me', 'addresses'] });
      choose.mutate(created.id);
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.code === 'ADDRESS_NOT_SERVICEABLE'
          ? 'Ova lokacija je van zone dostave. Vratite se i proverite pin.'
          : errorMessage(error),
      );
    }
  });
  const field = (name: TField, extra: Partial<Parameters<typeof Input>[0]> = {}) => (
    <Controller
      key={name}
      control={control}
      name={name}
      render={({ field: f }) => (
        <Input
          label={LABELS[name]}
          value={f.value ?? ''}
          onChangeText={f.onChange}
          error={formState.errors[name]?.message}
          {...extra}
        />
      )}
    />
  );

  if (screens.key === 'city')
    return (
      <WizardStep
        screenKey="city"
        title="U kom gradu želite dostavu?"
        hint="Adresu birate u ovom gradu. Kasnije grad menjate zahtevom u profilu."
        illustration="location"
        error={chooseCity.isError ? errorMessage(chooseCity.error) : null}
        submitting={chooseCity.isPending}
        submitDisabled={!cityId}
        onBack={screens.back}
        onSubmit={() => (cityId === currentCityId ? screens.next() : chooseCity.mutate())}
      >
        <OptionCards
          legend="Grad"
          value={cityId}
          onChange={(id) => {
            setCityId(id);
            setChoice('');
            setLocation(null);
          }}
          options={cities.map((c) => ({ value: c.id, label: c.name, illustration: 'location' }))}
        />
      </WizardStep>
    );

  if (screens.key === 'list')
    return (
      <WizardStep
        screenKey="list"
        title="Gde da dostavljamo?"
        hint={`Grad: ${cityName}. Izaberite sačuvanu adresu ili dodajte novu.`}
        illustration="home"
        error={choose.isError ? errorMessage(choose.error) : null}
        submitting={choose.isPending}
        submitDisabled={!choice}
        onBack={screens.back}
        onSubmit={() => (choice === NEW ? screens.next() : choose.mutate(choice))}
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
              illustration: 'home',
            })),
            {
              value: NEW,
              label: 'Nova adresa',
              description: 'Označite je na mapi, proverićemo da li dostavljamo.',
              illustration: 'location',
            },
          ]}
        />
      </WizardStep>
    );
  if (screens.key === 'pin')
    return (
      <WizardStep
        screenKey="pin"
        title="Označite gde dostavljamo"
        hint="Ukucajte ulicu i broj ili pomerite mapu do ulaza u zgradu."
        submitDisabled={!location || ok !== true}
        onBack={screens.back}
        onSubmit={screens.next}
      >
        <LocationMap
          citySlug={city.slug}
          initialCenter={location ?? center}
          isPlaced={!!location}
          onFound={(address) => {
            setValue('street', address.street, { shouldDirty: true });
            setValue('houseNumber', address.houseNumber ?? '', { shouldDirty: true });
            if (address.postalCode) setValue('postalCode', address.postalCode);
          }}
          onChange={(value, how) => {
            setLocation(value);
            setSource(how);
          }}
        />
        <SCoverage $ok={location ? ok : null} accessibilityLiveRegion="polite">
          {!location
            ? `Grad: ${cityName}. Potražite adresu ili pomerite mapu.`
            : ok === null
              ? 'Proveravam zonu dostave…'
              : ok
                ? Number(coverage.data?.surcharge ?? 0) > 0
                  ? 'Dostavljamo ovde. Preko 5 km od centra paketi mogu biti skuplji.'
                  : 'Dostavljamo na ovu lokaciju.'
                : 'Ova lokacija je van zone dostave.'}
        </SCoverage>
      </WizardStep>
    );
  if (screens.key === 'street')
    return (
      <WizardStep
        screenKey="street"
        title="Ulica i broj"
        hint="Kako piše na zgradi."
        illustration="home"
        onBack={screens.back}
        onSubmit={() =>
          void trigger(['street', 'houseNumber', 'postalCode']).then(
            (valid) => valid && screens.next(),
          )
        }
      >
        {field('street', { autoComplete: 'street-address', autoFocus: true })}
        {field('houseNumber')}
        {field('postalCode', { keyboardType: 'number-pad', autoComplete: 'postal-code' })}
      </WizardStep>
    );
  return (
    <WizardStep
      screenKey="extras"
      title="Još par detalja za dostavljača"
      hint="Sve je opciono, ali pomaže da paket stigne brže."
      illustration="truck"
      error={formError ?? (choose.isError ? errorMessage(choose.error) : null)}
      submitLabel="Sačuvaj adresu"
      submitting={formState.isSubmitting || choose.isPending}
      onBack={screens.back}
      onSubmit={() => void saveNew()}
    >
      {(['entrance', 'floor', 'apartment', 'intercom', 'deliveryNotes'] as const).map((n) =>
        field(n),
      )}
    </WizardStep>
  );
};
