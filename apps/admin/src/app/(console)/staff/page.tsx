import type { Metadata } from 'next';
import { StaffManager } from '@/components/custom/staff-manager';

export const metadata: Metadata = { title: 'Zaposleni' };

/** The header (with its "Dodaj zaposlenog" action) is rendered by StaffManager. */
const Page = () => <StaffManager />;

export default Page;
