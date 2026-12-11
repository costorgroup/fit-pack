import { Button, FoodIllustration } from '@fitpack/ui-native';
import { useRouter } from 'expo-router';
import { SLead, STitle } from '../form-layout';
import { SActions, SClosed, SPicture } from './styles';

/** Shown instead of the sign-up form while an administrator has sign-up switched off (ADR 033). */
export const RegistrationClosed = () => {
  const router = useRouter();
  return (
    <SClosed>
      <SPicture>
        <FoodIllustration name="cloche" size={72} />
      </SPicture>
      <STitle accessibilityRole="header" style={{ textAlign: 'center' }}>
        Otvaranje naloga je trenutno zatvoreno
      </STitle>
      <SLead style={{ textAlign: 'center' }}>
        Uskoro otvaramo vrata za nove korisnike. Ako već imate nalog, prijavite se i nastavite gde
        ste stali.
      </SLead>
      <SActions>
        <Button
          label="Nazad na prijavu"
          size="lg"
          fullWidth
          onPress={() => router.replace('/login')}
        />
      </SActions>
    </SClosed>
  );
};
