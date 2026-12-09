'use client';

import { ApiError, type TAddress, unwrap } from '@fitpack/api-client';
import { addressSchema, type TAddressForm } from '@fitpack/contracts';
import { Alert, Input, Skeleton } from '@fitpack/ui-web';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { apiErrorText, applyApiError } from '@/lib/form-errors';
import type { TStepProps } from '@/lib/plan';
import { useScreens } from '@/lib/wizard';
import { LocationPicker } from '../location-picker';
import type { TLatLng } from '../location-picker/types';
import { OptionCards } from '../option-cards';
import { WizardStep } from '../wizard-step';
import { SCoverage, SGrid, SRow } from './styles';

const NEW = 'NEW';
const round = (n: number) => Math.round(n * 1e5) / 1e5;
const NEW_ADDRESS_SCREENS = ['pin', 'street', 'extras'] as const;
type TScreen = 'list' | (typeof NEW_ADDRESS_SCREENS)[number];

/** Saved address, or a new one in three short screens: map pin → street → courier details. */
export const AddressStep = (props: TStepProps) => {
  const addresses = useQuery({
    queryKey: ['me', 'addresses'],
    queryFn: () => unwrap(api.GET('/v1/me/addresses')),
  });
  const cities = useQuery({
    queryKey: ['public', 'cities'],
    queryFn: () => unwrap(api.GET('/v1/public/cities')),
  });
  if (addresses.isPending || cities.isPending) return <Skeleton height={320} />;
  const city = cities.data?.[0];
  if (!city) return <Alert tone="warning">Dostava trenutno nije dostupna ni u jednom gradu.</Alert>;
  return (
    <AddressFlow
      {...props}
      saved={addresses.data ?? []}
      center={{ lat: city.centerLat, lng: city.centerLng }}
      cityName={city.name}
    />
  );
};

const AddressFlow = ({
  saved,
  center,
  cityName,
  ...props
}: TStepProps & { saved: TAddress[]; center: TLatLng; cityName: string }) => {
  const { onboarding, onDone } = props;
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState<string>(
    saved.some((a) => a.id === onboarding.addressId)
      ? onboarding.addressId!
      : saved.length > 0
        ? ''
        : NEW,
  );
  const keys: readonly TScreen[] =
    saved.length === 0
      ? NEW_ADDRESS_SCREENS
      : choice === NEW
        ? ['list', ...NEW_ADDRESS_SCREENS]
        : ['list'];
  const screens = useScreens(keys, props);

  const [location, setLocation] = useState<TLatLng | null>(null);
  const [source, setSource] = useState<'USER_PINNED' | 'DEVICE_LOCATION'>('USER_PINNED');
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
  const { register, handleSubmit, setError, formState, trigger } = useForm<TAddressForm>({
    resolver: zodResolver(addressSchema),
    defaultValues: { street: '', houseNumber: '', postalCode: '34000' },
  });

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

  const ok = location && coverage.data ? coverage.data.serviceable : null;

  if (screens.key === 'list') {
    return (
      <WizardStep
        screenKey="list"
        title="Gde da dostavljamo?"
        hint="Izaberite sačuvanu adresu ili dodajte novu."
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
        hint="Pomerite mapu tako da je pin na ulazu u zgradu. Odmah proveravamo da li je u zoni dostave."
        illustration="location"
        wide
        submitDisabled={!location || ok !== true}
        onBack={screens.back}
        onSubmit={(event) => {
          event.preventDefault();
          screens.next();
        }}
      >
        <LocationPicker
          initialCenter={center}
          value={location}
          onChange={(value, how) => {
            setLocation(value);
            setSource(how);
          }}
        />
        <SCoverage $ok={location ? ok : null} role="status" aria-live="polite">
          {!location
            ? `Grad: ${cityName}. Pomerite mapu do vaše adrese.`
            : ok === null
              ? 'Proveravam zonu dostave…'
              : ok
                ? `Dostavljamo na ovu lokaciju (${coverage.data?.zoneName}).`
                : 'Ova lokacija je van zone dostave.'}
        </SCoverage>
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
