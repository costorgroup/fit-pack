'use client';

import { APPLE_PATH, PLAY_PATH } from './data';
import { SList, SStore, SText } from './styles';
import type { TStoreButtonsProps } from './types';

const STORES = [
  { key: 'ios', name: 'App Store', kicker: 'Preuzmite na', path: APPLE_PATH },
  { key: 'android', name: 'Google Play', kicker: 'Nabavite na', path: PLAY_PATH },
] as const;

/**
 * Store download buttons. A store without a configured URL renders as a non-link "uskoro"
 * label (never a dead link); brand admins set the URLs in brand settings.
 */
export const StoreButtons = ({
  appStoreUrl,
  playStoreUrl,
  size = 'regular',
}: TStoreButtonsProps) => {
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
            aria-label={url ? `${store.kicker} ${store.name}` : `${store.name} — uskoro`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={store.path} />
            </svg>
            <SText aria-hidden="true">
              {!compact && <small>{url ? store.kicker : 'Uskoro na'}</small>}
              <strong>{store.name}</strong>
            </SText>
          </SStore>
        );
      })}
    </SList>
  );
};
