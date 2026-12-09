'use client';

import { type TMe, unwrap } from '@fitpack/api-client';
import { useThemeMode } from '@fitpack/ui-web';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { api } from './api';
import { ME_QUERY_KEY } from './session';

type TMode = 'light' | 'dark' | 'system';

/**
 * Keeps the account's theme and this device in step, on every page: the account's choice
 * applies once per signed-in account, then each change (theme modal, Profil → Izgled) is saved
 * on the account.
 */
export const useThemeSync = (me: TMe | null | undefined) => {
  const queryClient = useQueryClient();
  const { mode, setMode } = useThemeMode();
  const appliedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!me || appliedFor.current === me.id) return;
    const fromAccount = me.themeMode.toLowerCase() as TMode;
    // Wait until the device shows the account's choice before saving any change back.
    if (fromAccount !== mode) return setMode(fromAccount);
    appliedFor.current = me.id;
  }, [me, mode, setMode]);
  useEffect(() => {
    if (!me || appliedFor.current !== me.id) return;
    const value = mode.toUpperCase() as TMe['themeMode'];
    if (value === me.themeMode) return;
    void unwrap(api.PATCH('/v1/me', { body: { themeMode: value } }))
      .then((next) => queryClient.setQueryData(ME_QUERY_KEY, next))
      .catch(() => undefined);
  }, [mode, me, queryClient]);
};
