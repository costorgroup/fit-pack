'use client';

import { useText } from '../locale-provider';
import { SCredits } from './styles';
import type { TPhotoCreditsProps } from './types';

const TITLE = { sr: 'Autori fotografija', en: 'Photo credits' };

/** Licences of the photos ask for the author's name; one closed list keeps it off the cards. */
export const PhotoCredits = ({ photos }: TPhotoCreditsProps) => {
  const title = useText(TITLE);
  const credits = new Map(
    photos.flatMap((p) => (p.photoCredit ? [[p.name, p.photoCredit] as const] : [])),
  );
  if (credits.size === 0) return null;
  return (
    <SCredits>
      <summary>{title}</summary>
      <ul>
        {[...credits].map(([name, credit]) => (
          <li key={name}>
            {name}: {credit}
          </li>
        ))}
      </ul>
    </SCredits>
  );
};
