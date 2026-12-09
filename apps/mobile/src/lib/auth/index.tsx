import { ApiError, type TAuthResult, type TMe, unwrap } from '@fitpack/api-client';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { loadActivePerson, setActivePerson } from '../active-person';
import { api, setSessionExpiredListener } from '../api';
import { disablePush, refreshPush } from '../push';
import { secureSession } from '../secure-session';

type TAuthState =
  | { status: 'loading'; me: null }
  | { status: 'signedOut'; me: null }
  | { status: 'signedIn'; me: TMe };

type TAuthContext = TAuthState & {
  signIn: (result: TAuthResult) => Promise<void>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
};

const AuthContext = createContext<TAuthContext | null>(null);

/** Session state for the app. Tokens never leave secure storage except in requests. */
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const queryClient = useQueryClient();
  const [state, setState] = useState<TAuthState>({ status: 'loading', me: null });

  const reload = useCallback(async () => {
    await loadActivePerson();
    const token = await secureSession.getRefreshToken();
    if (!token) {
      setState({ status: 'signedOut', me: null });
      return;
    }
    try {
      const me = await unwrap(api.GET('/v1/me'));
      setState({ status: 'signedIn', me });
      void refreshPush(me.id);
    } catch (error) {
      // Offline or server errors keep the stored session; only 401 signs out.
      if (error instanceof ApiError && error.status === 401) {
        await secureSession.clear();
        setState({ status: 'signedOut', me: null });
      } else {
        setState((s) => (s.status === 'loading' ? { status: 'signedOut', me: null } : s));
      }
    }
  }, []);

  useEffect(() => {
    setSessionExpiredListener(() => {
      void secureSession.clear();
      queryClient.clear();
      setState({ status: 'signedOut', me: null });
    });
    // reload() only sets state after awaiting secure storage, never synchronously.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [queryClient, reload]);

  const signIn = useCallback(async (result: TAuthResult) => {
    if (!result.accessToken || !result.refreshToken)
      throw new Error('Missing tokens for mobile client');
    await secureSession.save({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
    // Never carry a household person over to another session (ADR 019).
    setActivePerson(null);
    setState({ status: 'signedIn', me: result.user });
    void refreshPush(result.user.id);
  }, []);

  const signOut = useCallback(async () => {
    // While still signed in: this phone stops getting this account's notifications.
    await disablePush();
    const refreshToken = await secureSession.getRefreshToken();
    await api
      .POST('/v1/auth/logout', { body: { refreshToken: refreshToken ?? undefined } })
      .catch(() => undefined);
    await secureSession.clear();
    setActivePerson(null);
    queryClient.clear();
    setState({ status: 'signedOut', me: null });
  }, [queryClient]);

  const value = useMemo(
    () => ({ ...state, signIn, signOut, reload }),
    [state, signIn, signOut, reload],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): TAuthContext => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
};
