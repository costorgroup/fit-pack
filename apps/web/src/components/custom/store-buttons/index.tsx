'use client';

import { defineText } from '@/lib/i18n/locale';
import { useText } from '../locale-provider';
import { APPLE_PATH, PLAY_PATH } from './data';
import { SList, SStore, SText } from './styles';
import type { TStoreButtonsProps } from './types';

const STORES = [
  { key: 'ios', name: 'App Store', path: APPLE_PATH },
  { key: 'android', name: 'Google Play', path: PLAY_PATH },
] as const;

const TEXT = defineText({
  sr: { ios: 'Preuzmi na', android: 'Nabavi na', soon: 'uskoro', soonOn: 'Uskoro na' },
  en: { ios: 'Download on', android: 'Get it on', soon: 'coming soon', soonOn: 'Coming soon to' },
});

/**
 * Store download buttons. A store without a configured URL renders as a non-link "uskoro"
 * label (never a dead link); brand admins set the URLs in brand settings.
 */
export const StoreButtons = ({
  appStoreUrl,
  playStoreUrl,
  size = 'regular',
}: TStoreButtonsProps) => {
  const text = useText(TEXT);
  const compact = size === 'compact';
  const urls = { ios: appStoreUrl, android: playStoreUrl };
  return (
    <SList>
      {STORES.map((store) => {
        const url = urls[store.key];
        return (
          <SStore
            key={store.key}
            $compact={compact}
            href={url ?? undefined}
            aria-disabled={url ? undefined : true}
            role={url ? undefined : 'note'}
            aria-label={url ? `${text[store.key]} ${store.name}` : `${store.name} — ${text.soon}`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={store.path} />
            </svg>
            <SText aria-hidden="true">
              {!compact && <small>{url ? text[store.key] : text.soonOn}</small>}
              <strong>{store.name}</strong>
            </SText>
          </SStore>
        );
      })}
    </SList>
  );
};
