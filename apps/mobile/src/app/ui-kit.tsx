import { Redirect } from 'expo-router';
import { Screen } from '@/components/custom/screen';
import { UiKitShowcase } from '@/components/custom/ui-kit-showcase';

/** Development-only component gallery (opened from Profile). */
const UiKitScreen = () => {
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <Screen>
      <UiKitShowcase />
    </Screen>
  );
};

export default UiKitScreen;
