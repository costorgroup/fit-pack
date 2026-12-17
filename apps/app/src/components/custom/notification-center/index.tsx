'use client';

import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { Alert, Button, Skeleton } from '@fitpack/ui-web';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { apiErrorText } from '@/lib/form-errors';
import { useHousehold } from '@/lib/household';
import { SDot, SHeader, SItem, SList, SPage } from './styles';

export const NOTIFICATION_KEYS = {
  unread: ['me', 'notifications', 'unread'] as const,
  list: ['me', 'notifications', 'list'] as const,
};

const CATEGORY_LABELS: Record<string, string> = {
  SECURITY: 'Bezbednost',
  ACCOUNT: 'Nalog',
  ORDERS: 'Porudžbine',
  DELIVERY: 'Dostava',
  REMINDERS: 'Podsetnik',
  SUPPORT: 'Podrška',
  ANNOUNCEMENT: 'Obaveštenje',
};

/** Notification center (ADR 033): everything we told the customer, newest first. */
export const NotificationCenter = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const household = useHousehold();
  const pages = useInfiniteQuery({
    queryKey: NOTIFICATION_KEYS.list,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/me/notifications', {
          params: { query: pageParam ? { before: pageParam } : {} },
        }),
      ),
    getNextPageParam: (last) => last.next ?? undefined,
  });
  const read = useMutation({
    mutationFn: (ids?: string[]) =>
      unwrap(api.POST('/v1/me/notifications/read', { body: ids ? { ids } : {} })),
    onSuccess: (r) => {
      queryClient.setQueryData(NOTIFICATION_KEYS.unread, r);
      void queryClient.invalidateQueries({ queryKey: NOTIFICATION_KEYS.list });
    },
  });
  const items = pages.data?.pages.flatMap((p) => p.items) ?? [];
  const unread = pages.data?.pages[0]?.unread ?? 0;

  const open = (n: (typeof items)[number]) => {
    if (!n.read) read.mutate([n.id]);
    // A household member's notice opens the app as that person (ADR 019).
    if (n.personId) household.setPerson(n.personId);
    if (n.href) router.push(n.href as Route);
  };

  return (
    <SPage>
      <SHeader>
        <h1>Obaveštenja</h1>
        {unread > 0 && (
          <Button
            variant="secondary"
            onClick={() => read.mutate(undefined)}
            loading={read.isPending}
          >
            Označi sve kao pročitano
          </Button>
        )}
      </SHeader>
      {pages.isPending && <Skeleton height={240} />}
      {pages.error && <Alert tone="danger">{apiErrorText(pages.error)}</Alert>}
      {pages.data && items.length === 0 && (
        <Alert tone="info">
          Još nemate obaveštenja. Ovde stižu podsetnici, dostave i poruke podrške.
        </Alert>
      )}
      <SList>
        {items.map((n) => (
          <li key={n.id}>
            <SItem
              type="button"
              $unread={!n.read}
              $security={n.category === 'SECURITY'}
              onClick={() => open(n)}
            >
              <SDot $unread={!n.read} aria-label={n.read ? undefined : 'Nepročitano'} />
              <span>
                <strong>{n.title}</strong>
                <p>{n.body}</p>
                <small>
                  {CATEGORY_LABELS[n.category] ?? n.category} · {formatInstant(n.createdAt)}
                </small>
              </span>
            </SItem>
          </li>
        ))}
      </SList>
      {pages.hasNextPage && (
        <Button
          variant="ghost"
          onClick={() => void pages.fetchNextPage()}
          loading={pages.isFetchingNextPage}
        >
          Starija obaveštenja
        </Button>
      )}
    </SPage>
  );
};
