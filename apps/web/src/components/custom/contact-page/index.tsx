'use client';

import Link from 'next/link';
import { routes } from '@/lib/routes';
import { ContactLinks } from '../contact-links';
import { useHref, useText } from '../locale-provider';
import { ContactForm } from './contact-form';
import { TEXT } from './data';
import { SIntro, SPage } from './styles';
import type { TContactPageProps } from './types';

/** Channels on the left, the form on the right; messages arrive in admin → Podrška. */
export const ContactPage = ({ channels }: TContactPageProps) => {
  const text = useText(TEXT);
  const href = useHref();
  return (
    <SPage>
      <SIntro>
        <h1>{text.title}</h1>
        <p>{text.intro}</p>
        <ContactLinks channels={channels} look="list" />
        <Link href={href(routes.faq)}>{text.faq}</Link>
      </SIntro>
      <ContactForm />
    </SPage>
  );
};
