import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { type Href, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { api } from './api';
import { useActivePerson } from './household';

const ENABLED_KEY = 'fp-push-enabled';
const TOKEN_KEY = 'fp-push-token';
const DEV_TOKEN_KEY = 'fp-dev-push-token';
/** Screens a notification may open (never an arbitrary link from a payload). */
const ROUTES = new Set(['/', '/calendar', '/deliveries', '/progress', '/household', '/support']);

export type TPushOutcome =
  | { status: 'enabled'; development: boolean }
  | { status: 'denied' }
  | { status: 'unavailable'; reason: string };

let configured = false;
/** Foreground behaviour and the Android channel; call once at start. */
export const configurePush = () => {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
  });
  if (Platform.OS === 'android') {
    void Notifications.setNotificationChannelAsync('default', {
      name: 'Obaveštenja',
      importance: Notifications.AndroidImportance.HIGH,
    }).catch(() => undefined);
  }
};

const read = async (key: string) => {
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
};

/** The flag holds the account that turned notifications on here, never anyone else's. */
export const isPushEnabled = async (userId: string) => (await read(ENABLED_KEY)) === userId;
export const isDevelopmentToken = (token: string | null) => !!token?.startsWith('DevPushToken[');
export const storedPushToken = () => read(TOKEN_KEY);

/**
 * An Expo push token when the build has an EAS project. Otherwise, in development builds
 * only, a labelled development token: the API's development adapter records the messages and
 * admin shows them under "Razvojna obaveštenja" (ADR 021). Nothing reaches the phone then.
 */
const pushToken = async (): Promise<{ token: string; development: boolean } | null> => {
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)
    ?.eas?.projectId;
  if (projectId && Device.isDevice) {
    try {
      return {
        token: (await Notifications.getExpoPushTokenAsync({ projectId })).data,
        development: false,
      };
    } catch (error) {
      if (!__DEV__) throw error;
    }
  }
  if (!__DEV__) return null;
  let dev = await read(DEV_TOKEN_KEY);
  if (!dev) {
    const random = Array.from({ length: 24 }, () =>
      'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36)),
    ).join('');
    dev = `DevPushToken[${random}]`;
    await AsyncStorage.setItem(DEV_TOKEN_KEY, dev).catch(() => undefined);
  }
  return { token: dev, development: true };
};

const register = async (userId: string, token: string) => {
  const { error } = await api.PUT('/v1/me/push-devices', {
    body: {
      token,
      platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      appVersion: Constants.expoConfig?.version ?? undefined,
    },
  });
  if (error) throw new Error('Uređaj nije prijavljen za obaveštenja.');
  await AsyncStorage.multiSet([
    [ENABLED_KEY, userId],
    [TOKEN_KEY, token],
  ]).catch(() => undefined);
};

/** Asks for permission (once) and registers this phone for the signed-in account. */
export const enablePush = async (userId: string): Promise<TPushOutcome> => {
  configurePush();
  const current = await Notifications.getPermissionsAsync();
  const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return { status: 'denied' };
  const token = await pushToken().catch(() => null);
  if (!token)
    return {
      status: 'unavailable',
      reason: 'Ova verzija aplikacije još ne može da prima obaveštenja.',
    };
  await register(userId, token.token);
  return { status: 'enabled', development: token.development };
};

/** Stops notifications on this phone (also before signing out, so the next person opts in). */
export const disablePush = async () => {
  const token = await read(TOKEN_KEY);
  if (token)
    await api.POST('/v1/me/push-devices/unregister', { body: { token } }).catch(() => undefined);
  await AsyncStorage.multiRemove([ENABLED_KEY, TOKEN_KEY]).catch(() => undefined);
};

/** After start or sign-in: keep the phone registered if this account turned it on here. */
export const refreshPush = async (userId: string) => {
  if (!(await isPushEnabled(userId))) return;
  const permission = await Notifications.getPermissionsAsync().catch(() => null);
  if (!permission?.granted) return;
  const token = await pushToken().catch(() => null);
  if (token) await register(userId, token.token).catch(() => undefined);
};

/**
 * Opening a notification goes to its screen; a household member's notification switches the
 * app to that person first (ADR 019). Works for a cold start too.
 */
export const usePushNavigation = (ready: boolean) => {
  const response = Notifications.useLastNotificationResponse();
  const router = useRouter();
  const { setPerson } = useActivePerson();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !response) return;
    const id = response.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const data = response.notification.request.content.data as {
      href?: unknown;
      personId?: unknown;
    };
    if ('personId' in data) setPerson(typeof data.personId === 'string' ? data.personId : null);
    if (typeof data.href !== 'string') return;
    // Renewal reminders open the renewal of one plan (ADR 030).
    const renew = /^\/renew\?subscription=([0-9a-f-]{36})$/.exec(data.href);
    if (renew) router.push({ pathname: '/renew', params: { subscription: renew[1]! } });
    else if (ROUTES.has(data.href)) router.push(data.href as Href);
  }, [ready, response, router, setPerson]);
};
