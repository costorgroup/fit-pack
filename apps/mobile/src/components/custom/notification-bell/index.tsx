import styled from '@emotion/native';
import { useTheme } from '@emotion/react';
import { unwrap } from '@fitpack/api-client';
import { useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { SettingsIcon } from '../settings-list';

export const NOTIFICATION_KEYS = {
  unread: ['me', 'notifications', 'unread'] as const,
  list: ['me', 'notifications', 'list'] as const,
};

const SBadge = styled.View({
  position: 'absolute',
  top: 2,
  right: 0,
  minWidth: 18,
  height: 18,
  paddingHorizontal: 4,
  borderRadius: 9,
  backgroundColor: '#c2410c',
  alignItems: 'center',
  justifyContent: 'center',
});
const SBadgeText = styled.Text({ color: '#ffffff', fontSize: 11, fontWeight: '700' });

/** Bell in the tab header with the unread count (ADR 033). */
export const NotificationBell = () => {
  const theme = useTheme();
  const router = useRouter();
  const auth = useAuth();
  const unread = useQuery({
    queryKey: NOTIFICATION_KEYS.unread,
    queryFn: () => unwrap(api.GET('/v1/me/notifications/unread')),
    enabled: auth.status === 'signedIn',
    refetchInterval: 60_000,
  });
  const count = unread.data?.unread ?? 0;
  if (auth.status !== 'signedIn') return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `Obaveštenja, nepročitanih: ${count}` : 'Obaveštenja'}
      onPress={() => router.push('/notifications' as Href)}
      hitSlop={8}
      style={{ padding: 8, marginRight: 4 }}
    >
      <SettingsIcon name="bell" color={theme.colors.text.primary} size={24} />
      {count > 0 ? (
        <SBadge>
          <SBadgeText>{count > 9 ? '9+' : count}</SBadgeText>
        </SBadge>
      ) : null}
    </Pressable>
  );
};
