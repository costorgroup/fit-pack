'use client';

import { type TContactChannels, unwrap } from '@fitpack/api-client';
import { Alert, Button, Input, Skeleton, Table } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { SGrid, SMuted, SStack } from '../catalog-layout';
import { FormModal } from '../form-modal';
import { PageAction } from '../page-action';

const KEY = ['admin', 'contact-channels'] as const;
const PATH = '/v1/admin/content/contact';

const FIELDS: { key: keyof TContactChannels; label: string; placeholder: string }[] = [
  { key: 'supportPhone', label: 'Broj telefona', placeholder: '+381 …' },
  { key: 'viberPhone', label: 'Viber broj', placeholder: '+381 …' },
  { key: 'whatsappPhone', label: 'WhatsApp broj', placeholder: '+381 …' },
  { key: 'supportEmail', label: 'E-pošta', placeholder: 'kontakt@…' },
  { key: 'instagramUrl', label: 'Instagram', placeholder: 'https://www.instagram.com/…' },
  { key: 'facebookUrl', label: 'Facebook', placeholder: 'https://www.facebook.com/…' },
  { key: 'tiktokUrl', label: 'TikTok', placeholder: 'https://www.tiktok.com/@…' },
  { key: 'appStoreUrl', label: 'App Store', placeholder: 'https://apps.apple.com/…' },
  { key: 'playStoreUrl', label: 'Google Play', placeholder: 'https://play.google.com/…' },
];

/** Phone, chats, networks and store links of the website (ADR 045). */
export const ContactChannels = () => {
  const [isEditing, setIsEditing] = useState(false);
  const current = useQuery({ queryKey: KEY, queryFn: () => unwrap(api.GET(PATH)) });
  return (
    <SStack>
      {current.data && (
        <PageAction>
          <Button onClick={() => setIsEditing(true)}>Izmeni</Button>
        </PageAction>
      )}
      {current.isPending && <Skeleton height={320} />}
      {current.error && <Alert tone="danger">{errorMessage(current.error)}</Alert>}
      {current.data && isEditing && (
        <ContactForm data={current.data} onDone={() => setIsEditing(false)} />
      )}
      {current.data && (
        <Table caption="Kontakt i mreže">
          <thead>
            <tr>
              <th scope="col">Kanal</th>
              <th scope="col">Na sajtu</th>
            </tr>
          </thead>
          <tbody>
            {FIELDS.map((f) => (
              <tr key={f.key}>
                <th scope="row">{f.label}</th>
                <td>{current.data[f.key] || <SMuted>Nije uneto</SMuted>}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </SStack>
  );
};

const ContactForm = ({ data, onDone }: { data: TContactChannels; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(data);
  const save = useMutation({
    mutationFn: () => unwrap(api.PUT(PATH, { body: form })),
    onSuccess: (saved) => {
      queryClient.setQueryData(KEY, saved);
      onDone();
    },
  });
  return (
    <FormModal
      title="Kontakt i mreže"
      description="Prazno polje sklanja taj kontakt sa sajta. Linkove prodavnica unesite tek kad je aplikacija objavljena; do tada piše „Uskoro“."
      onClose={onDone}
      onSubmit={() => save.mutate()}
      submitting={save.isPending}
      error={save.error}
    >
      <SGrid $min={240}>
        {FIELDS.map((f) => (
          <Input
            key={f.key}
            label={f.label}
            placeholder={f.placeholder}
            value={form[f.key] ?? ''}
            onChange={(e) => setForm({ ...form, [f.key]: e.target.value.trimStart() })}
          />
        ))}
      </SGrid>
    </FormModal>
  );
};
