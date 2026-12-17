import AsyncStorage from '@react-native-async-storage/async-storage';
import { unwrap } from '@fitpack/api-client';
import { Alert, Button } from '@fitpack/ui-native';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

const STORAGE_KEY = 'fitpack:hidden-announcements';

/**
 * Announcements for everyone on the home screen (ADR 035): maintenance, price changes, news.
 * "Sakrij" hides one on this phone; it stays in the notification center.
 */
export const AnnouncementBanners = () => {
  const auth = useAuth();
  const banners = useQuery({
    queryKey: ['me', 'announcements'],
    queryFn: () => unwrap(api.GET('/v1/me/announcements')),
    enabled: auth.status === 'signedIn',
    refetchInterval: 5 * 60_000,
  });
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) setHidden(parsed.filter((x) => typeof x === 'string'));
      })
      .catch(() => undefined);
  }, []);
  const items = banners.data ?? [];
  const visible = items.filter((a) => !hidden.includes(a.id));
  if (visible.length === 0) return null;
  const hide = (id: string) => {
    const next = [...hidden.filter((h) => items.some((a) => a.id === h)), id];
    setHidden(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => undefined);
  };
  return (
    <>
      {visible.map((a) => (
        <Alert
          key={a.id}
          tone={a.kind === 'MAINTENANCE' ? 'warning' : 'info'}
          title={a.title}
          message={a.body}
          action={<Button label="Sakrij" variant="secondary" onPress={() => hide(a.id)} />}
        />
      ))}
    </>
  );
};
