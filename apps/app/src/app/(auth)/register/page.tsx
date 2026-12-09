import type { Metadata } from 'next';
import { RegisterForm } from '@/components/custom/register-form';

export const metadata: Metadata = { title: 'Registracija' };

const Page = () => <RegisterForm />;

export default Page;
