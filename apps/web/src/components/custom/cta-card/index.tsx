'use client';

import { ButtonLink } from '@fitpack/ui-web';
import { useText } from '../locale-provider';
import { TEXT } from './data';
import { SCta } from './styles';
import type { TCtaCardProps } from './types';

/** Closing invitation to order, the same on every page that ends with one. */
export const CtaCard = ({ registerUrl }: TCtaCardProps) => {
  const text = useText(TEXT);
  return (
    registerUrl && (
      <SCta aria-labelledby="cta-card">
        <div>
          <h2 id="cta-card">{text.title}</h2>
          <p>{text.body}</p>
        </div>
        <ButtonLink href={registerUrl} variant="secondary" size="lg">
          {text.action}
        </ButtonLink>
      </SCta>
    )
  );
};
