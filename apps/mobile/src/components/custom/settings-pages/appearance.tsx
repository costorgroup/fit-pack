import { ThemeModePicker } from '../theme-mode-picker';
import { SettingsNote, SettingsSection } from '../settings-list';

export const AppearancePage = () => (
  <SettingsSection title="Tema">
    <ThemeModePicker />
    <SettingsNote>
      Izbor se čuva na ovom telefonu. Sistemska tema prati podešavanje telefona.
    </SettingsNote>
  </SettingsSection>
);
