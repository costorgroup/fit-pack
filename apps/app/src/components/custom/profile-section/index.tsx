'use client';

import { Icon } from '@fitpack/ui-web';
import { SBack, SHead, SPage } from './styles';
import type { TProfileSectionProps } from './types';

/** One Profil section: back to Profil, its title, then its cards. */
export const ProfileSection = ({ title, description, children }: TProfileSectionProps) => (
  <SPage>
    <SBack href="/profile">
      <Icon name="chevronLeft" size={18} aria-hidden="true" /> Profil
    </SBack>
    <SHead>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </SHead>
    {children}
  </SPage>
);
