import { createApiClient } from '@fitpack/api-client';
import { Alert, Button, Icon, Input, Textarea } from '@fitpack/ui-web';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { publicEnv } from '@/lib/public-env';
import { routes } from '@/lib/routes';
import { useHref, useText } from '../locale-provider';
import { TEXT } from './data';
import { SForm, SSent, STrap } from './styles';

const api = createApiClient({ baseUrl: publicEnv.apiUrl });

const send = async (form: FormData) => {
  const field = (name: string) => String(form.get(name) ?? '').trim();
  try {
    const { response } = await api.POST('/v1/public/contact', {
      body: {
        name: field('name'),
        email: field('email'),
        phone: field('phone'),
        message: field('message'),
        website: field('website'),
      },
    });
    return response.status;
  } catch {
    return 0;
  }
};

export const ContactForm = () => {
  const text = useText(TEXT);
  const href = useHref();
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    setIsSending(true);
    const status = await send(form);
    setIsSending(false);
    if (status === 200) setSentTo(String(form.get('email')).trim());
    else setError(status === 429 ? text.tooMany : text.error);
  };

  if (sentTo) {
    return (
      <SSent role="status">
        <Icon name="check" size={40} />
        <h2>{text.sentTitle}</h2>
        <p>{text.sentBody(sentTo)}</p>
        <Button variant="outline" onClick={() => setSentTo(null)}>
          {text.again}
        </Button>
      </SSent>
    );
  }
  return (
    // POST: without scripts the details must not end up in the address.
    <SForm method="post" onSubmit={(event) => void submit(event)}>
      <Input
        label={text.name}
        name="name"
        autoComplete="name"
        required
        minLength={2}
        maxLength={120}
      />
      <Input
        label={text.email}
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={254}
      />
      <Input label={text.phone} name="phone" type="tel" autoComplete="tel" maxLength={32} />
      <Textarea
        label={text.message}
        name="message"
        rows={6}
        required
        minLength={5}
        maxLength={5000}
        showCount={false}
      />
      {/* Only programs that fill every field find this one. */}
      <STrap aria-hidden="true">
        <input name="website" tabIndex={-1} autoComplete="off" />
      </STrap>
      {error && <Alert tone="danger">{error}</Alert>}
      <Button type="submit" size="lg" loading={isSending}>
        {text.send}
      </Button>
      <p>
        {text.privacy} <Link href={href(routes.privacy)}>{text.privacyLink}</Link>
      </p>
    </SForm>
  );
};
