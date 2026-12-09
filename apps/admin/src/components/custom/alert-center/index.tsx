'use client';

import { unwrap } from '@fitpack/api-client';
import { Badge, ButtonLink, Card } from '@fitpack/ui-web';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { SMuted, SSectionHeader, SSectionTitle } from '../catalog-layout';
import { SAlertList } from './styles';

/** Alert center (spec §15.1): what needs a person now, with where to act. */
export const AlertCenter = () => {
  const alerts = useQuery({
    queryKey: ['admin', 'alerts'],
    queryFn: () => unwrap(api.GET('/v1/admin/alerts')),
    refetchInterval: 60_000,
  });
  return (
    <Card as="section" padding="lg" aria-labelledby="alerts">
      <SSectionHeader>
        <SSectionTitle id="alerts">Treba reagovati</SSectionTitle>
      </SSectionHeader>
      {alerts.data?.length === 0 && <SMuted>Ništa ne čeka odluku.</SMuted>}
      <SAlertList>
        {alerts.data?.map((a) => (
          <li key={a.key}>
            <Badge tone={a.tone}>{a.count}</Badge>
            <span>{a.title}</span>
            <ButtonLink href={a.href} size="sm" variant="ghost">
              Otvori
            </ButtonLink>
          </li>
        ))}
      </SAlertList>
    </Card>
  );
};
