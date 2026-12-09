import { redirect } from 'next/navigation';

/** Earlier address of two-step sign-in (now Moj nalog → Potvrda u dva koraka, ADR 028). */
const Page = () => redirect('/account/two-step');

export default Page;
