import type { Metadata } from 'next';
import { HouseholdManager } from '@/components/custom/household-manager';

export const metadata: Metadata = { title: 'Domaćinstvo' };

const Page = () => <HouseholdManager />;

export default Page;
