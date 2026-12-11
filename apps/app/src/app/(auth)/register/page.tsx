import type { Metadata } from 'next';
import { RegisterForm } from '@/components/custom/register-form';
import { RegistrationClosed } from '@/components/custom/registration-closed';
import { getPublicFeatures } from '@/lib/features';

export const metadata: Metadata = { title: 'Registracija' };

const Page = async () => {
  const { registrationEnabled } = await getPublicFeatures();
  return registrationEnabled ? <RegisterForm /> : <RegistrationClosed />;
};

export default Page;
