'use client';

import { type TFeatureSwitch, unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Input, Switch } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';
import { errorLines, errorMessage } from '@/lib/catalog';
import { SMuted, SRow, SStack } from '../catalog-layout';

const KEY = ['admin', 'feature-switches'] as const;

const changedAt = (iso: string | null) =>
  iso
    ? `Poslednja izmena: ${new Date(iso).toLocaleString('sr-Latn-RS', { dateStyle: 'medium', timeStyle: 'short' })}`
    : 'Podrazumevano podešavanje';

const FeatureCard = ({ feature }: { feature: TFeatureSwitch }) => {
  const queryClient = useQueryClient();
  const [isEnabled, setIsEnabled] = useState(feature.isEnabled);
  const [reason, setReason] = useState('');
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.PUT('/v1/admin/settings/features/{key}', {
          params: { path: { key: feature.key } },
          body: { isEnabled, reason },
        }),
      ),
    onSuccess: (rows) => {
      queryClient.setQueryData(KEY, rows);
      setReason('');
    },
  });
  const changed = isEnabled !== feature.isEnabled;
  return (
    <Card as="article" padding="lg" aria-label={feature.label}>
      <SStack $gap={4}>
        <SRow>
          <strong>{feature.label}</strong>
          <Badge tone={feature.isEnabled ? 'success' : 'neutral'}>
            {feature.isEnabled ? 'Uključeno' : 'Isključeno'}
          </Badge>
          <SMuted>{changedAt(feature.updatedAt)}</SMuted>
        </SRow>
        <SMuted>{feature.description}</SMuted>
        {save.isError && (
          <Alert tone="danger">
            {[errorMessage(save.error), ...errorLines(save.error)].join(' ')}
          </Alert>
        )}
        <Switch
          label={isEnabled ? 'Uključeno' : 'Isključeno'}
          checked={isEnabled}
          onChange={(e) => setIsEnabled(e.target.checked)}
        />
        <SRow>
          <Input label="Razlog izmene" value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={!changed || reason.trim().length < 3}
          >
            Sačuvaj
          </Button>
        </SRow>
      </SStack>
    </Card>
  );
};

/** Technical feature switches (ADR 033); the API enforces each one wherever it applies. */
export const FeatureSwitches = () => {
  const features = useQuery({
    queryKey: KEY,
    queryFn: () => unwrap(api.GET('/v1/admin/settings/features')),
  });
  return (
    <SStack>
      {features.isError && <Alert tone="danger">{errorMessage(features.error)}</Alert>}
      {features.data?.map((f) => (
        <FeatureCard key={`${f.key}-${f.isEnabled}-${f.updatedAt}`} feature={f} />
      ))}
    </SStack>
  );
};
