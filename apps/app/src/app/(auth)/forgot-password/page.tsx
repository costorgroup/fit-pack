import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/custom/forgot-password-form';

export const metadata: Metadata = { title: 'Zaboravljena lozinka' };

const Page = () => <ForgotPasswordForm />;

export default Page;
