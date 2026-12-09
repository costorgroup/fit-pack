import { t } from '@fitpack/i18n';
import { Button, Card } from '@fitpack/ui-native';
import { Stack, useRouter } from 'expo-router';
import { Screen } from '@/components/custom/screen';

const NotFoundScreen = () => {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: t('common.notFound') }} />
      <Screen>
        <Card>
          <Button label={t('nav.home')} onPress={() => router.replace('/')} />
        </Card>
      </Screen>
    </>
  );
};

export default NotFoundScreen;
