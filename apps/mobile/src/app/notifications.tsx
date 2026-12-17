import styled from '@emotion/native';
import { unwrap } from '@fitpack/api-client';
import { formatInstant } from '@fitpack/contracts';
import { Alert, Button } from '@fitpack/ui-native';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable } from 'react-native';
import { NOTIFICATION_KEYS } from '@/components/custom/notification-bell';
import { SHint, STitle } from '@/components/custom/form-layout';
import { Screen } from '@/components/custom/screen';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useActivePerson } from '@/lib/household';
import { appRoute } from '@/lib/links';

const CATEGORY: Record<string, string> = {
  SECURITY: 'Bezbednost',
  ACCOUNT: 'Nalog',
  ORDERS: 'Porudžbine',
  DELIVERY: 'Dostava',
  REMINDERS: 'Podsetnik',
  SUPPORT: 'Podrška',
  ANNOUNCEMENT: 'Obaveštenje',
};

const SItem = styled.View<{ unread: boolean; security: boolean }>(
  ({ theme, unread, security }) => ({
    padding: theme.spacingNumber[4],
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: security && unread ? '#c2410c' : theme.colors.border.subtle,
    backgroundColor: unread ? theme.colors.accent.soft : theme.colors.surface.primary,
    gap: 4,
  }),
);
const STitleText = styled.Text(({ theme }) => ({
  color: theme.colors.text.primary,
  fontSize: theme.typography.sizesNumber.md,
  fontWeight: '700',
}));
const SBody = styled.Text(({ theme }) => ({
  color: theme.colors.text.secondary,
  fontSize: theme.typography.sizesNumber.sm,
}));

/** Notification center on the phone (ADR 033). */
const NotificationsScreen = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setPerson } = useActivePerson();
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

  return (
    <Screen onRefresh={() => void pages.refetch()} refreshing={pages.isRefetching}>
      <STitle accessibilityRole="header">Obaveštenja</STitle>
      {unread > 0 ? (
        <Button
          label="Označi sve kao pročitano"
          variant="secondary"
          onPress={() => read.mutate(undefined)}
          loading={read.isPending}
        />
      ) : null}
      {pages.isPending ? <ActivityIndicator /> : null}
      {pages.error ? <Alert tone="danger" message={errorMessage(pages.error)} /> : null}
      {pages.data && items.length === 0 ? (
        <SHint>Još nemate obaveštenja. Ovde stižu podsetnici, dostave i poruke podrške.</SHint>
      ) : null}
      {items.map((n) => (
        <Pressable
          key={n.id}
          accessibilityRole="button"
          onPress={() => {
            if (!n.read) read.mutate([n.id]);
            if (n.personId) setPerson(n.personId);
            const route = appRoute(n.href);
            if (route) router.push(route);
          }}
        >
          <SItem unread={!n.read} security={n.category === 'SECURITY'}>
            <STitleText>{n.title}</STitleText>
            <SBody>{n.body}</SBody>
            <SHint>
              {CATEGORY[n.category] ?? n.category} · {formatInstant(n.createdAt)}
            </SHint>
          </SItem>
        </Pressable>
      ))}
      {pages.hasNextPage ? (
        <Button
          label="Starija obaveštenja"
          variant="ghost"
          onPress={() => void pages.fetchNextPage()}
          loading={pages.isFetchingNextPage}
        />
      ) : null}
    </Screen>
  );
};

export default NotificationsScreen;
