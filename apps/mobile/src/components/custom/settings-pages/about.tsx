import Constants from 'expo-constants';
import { usePublicBrand } from '@/lib/use-public-brand';
import { SettingsCard, SettingsNote, SettingsRow, SettingsSection } from '../settings-list';

export const AboutPage = () => {
  const brand = usePublicBrand();
  const extra = Constants.expoConfig?.extra as { variant?: string } | undefined;
  return (
    <SettingsSection>
      <SettingsCard>
        <SettingsRow icon="info" label="Aplikacija" value={brand.data?.companyName ?? 'FitPack'} />
        <SettingsRow
          icon="code"
          label="Verzija"
          value={`${Constants.expoConfig?.version ?? '—'} (${extra?.variant ?? '—'})`}
        />
      </SettingsCard>
      <SettingsNote>Uslovi korišćenja i politika privatnosti su na našem sajtu.</SettingsNote>
    </SettingsSection>
  );
};
