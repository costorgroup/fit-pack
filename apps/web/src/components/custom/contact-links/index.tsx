'use client';

import { defineText } from '@/lib/i18n/locale';
import { useText } from '../locale-provider';
import { toChannels } from './channels';
import { SGlyph, SLinks } from './styles';
import type { TContactLinksProps } from './types';

const TEXT = defineText({
  sr: { phone: 'Telefon', email: 'E-pošta' },
  en: { phone: 'Phone', email: 'E-mail' },
});

/** Phone, chats and networks; nothing at all while none is set. */
export const ContactLinks = ({ channels, look }: TContactLinksProps) => {
  const links = toChannels(channels, useText(TEXT));
  if (links.length === 0) return null;
  return (
    <SLinks $look={look}>
      {links.map((l) => (
        <li key={l.name}>
          <a
            href={l.href}
            aria-label={`${l.name}: ${l.value}`}
            {...(l.href.startsWith('https') ? { target: '_blank', rel: 'noopener' } : {})}
          >
            <SGlyph viewBox="0 0 24 24" aria-hidden="true" $filled={l.isMark}>
              <path d={l.path} />
            </SGlyph>
            {look === 'list' && (
              <span>
                <small>{l.name}</small>
                {l.value}
              </span>
            )}
          </a>
        </li>
      ))}
    </SLinks>
  );
};
