'use client';

import { unwrap } from '@fitpack/api-client';
import { Alert, Badge, Button, Card, Skeleton } from '@fitpack/ui-web';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/catalog';
import { SMuted, SRowLink, SSectionHeader, SSectionTitle } from '../catalog-layout';
import { SCheck, SCheckText, SChecks } from './styles';
import type { TCityLaunchChecklistProps } from './types';

/**
 * What a city still needs before customers see it (ADR 014). The API refuses activation until
 * every other item passes, so the button only saves operators a round trip.
 */
export const CityLaunchChecklist = ({ city, onSaved }: TCityLaunchChecklistProps) => {
  const queryClient = useQueryClient();
  const key = ['admin', 'city-launch', city.id];
  const launch = useQuery({
    queryKey: key,
    queryFn: () =>
      unwrap(
        api.GET('/v1/admin/cities/{id}/launch-checklist', { params: { path: { id: city.id } } }),
      ),
  });
  const toggle = useMutation({
    mutationFn: (isActive: boolean) =>
      unwrap(
        api.PUT('/v1/admin/cities/{id}', {
          params: { path: { id: city.id } },
          body: {
            name: city.name,
            isActive,
            centerLat: Number(city.centerLat),
            centerLng: Number(city.centerLng),
          },
        }),
      ),
    onSuccess: async (d) => {
      onSaved(d);
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const pending = launch.data?.checks.filter((c) => !c.ok && c.key !== 'city-active') ?? [];

  return (
    <Card as="section" padding="lg" aria-labelledby="launch-title">
      <SSectionHeader>
        <div>
          <SSectionTitle id="launch-title">Spremnost grada {city.name}</SSectionTitle>
          <p>Grad postaje vidljiv kupcima tek kada su sve stavke ispunjene.</p>
        </div>
        {city.isActive ? (
          <Button
            variant="secondary"
            onClick={() => toggle.mutate(false)}
            loading={toggle.isPending}
          >
            Sakrij grad od kupaca
          </Button>
        ) : (
          <Button
            onClick={() => toggle.mutate(true)}
            disabled={!launch.data || pending.length > 0}
            loading={toggle.isPending}
          >
            Pokreni grad
          </Button>
        )}
      </SSectionHeader>
      {toggle.error && <Alert tone="danger">{errorMessage(toggle.error)}</Alert>}
      {launch.isPending && <Skeleton height={240} />}
      {launch.error && <Alert tone="danger">{errorMessage(launch.error)}</Alert>}
      {launch.data && (
        <SChecks>
          {launch.data.checks.map((c) => (
            <SCheck key={c.key}>
              <Badge tone={c.ok ? 'success' : 'warning'}>{c.ok ? '✓ U redu' : '! Nedostaje'}</Badge>
              <SCheckText>
                <span>{c.title}</span>
                <SMuted>{c.detail}</SMuted>
              </SCheckText>
              {!c.ok && <SRowLink href={c.href as Route}>Podesi</SRowLink>}
            </SCheck>
          ))}
        </SChecks>
      )}
    </Card>
  );
};
