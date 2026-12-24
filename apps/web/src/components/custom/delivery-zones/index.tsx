'use client';

import type { TIconName } from '@fitpack/theme';
import { Icon } from '@fitpack/ui-web';
import { parseMarkdown } from '@fitpack/utils';
import { toSections } from '@/lib/cms-sections';
import { useText } from '../locale-provider';
import { inline } from '../rich-text';
import { TEXT } from './data';
import { SFact, SFacts, SHeader, STile, SWrap } from './styles';
import type { TDeliveryZonesProps } from './types';
import { ZoneCheck } from './zone-check';

/** Pictures of the published sections, in their order; any further one gets the last. */
const ICONS: TIconName[] = ['moon', 'sun', 'mapPin'];

/** Map with a check of any address, then the delivery facts written in admin. */
export const DeliveryZones = ({ city, zones, page, registerUrl }: TDeliveryZonesProps) => {
  const text = useText(TEXT);
  const facts = toSections(page?.body ?? '');
  return (
    <SWrap>
      <SHeader>
        <h1>{page?.title ?? text.title}</h1>
        {page?.summary && <p>{page.summary}</p>}
      </SHeader>
      {city && <ZoneCheck city={city} zones={zones} registerUrl={registerUrl} />}
      {/* A text written without headings shows as plain paragraphs. */}
      {facts.length === 0 &&
        parseMarkdown(page?.body ?? '').map(
          (block, i) => block.type !== 'ul' && <p key={i}>{inline(block.inline)}</p>,
        )}
      {facts.length > 0 && (
        <SFacts>
          {facts.map((fact, i) => (
            <SFact key={fact.title}>
              <STile>
                <Icon name={ICONS[i] ?? 'box'} size={24} />
              </STile>
              <h2>{fact.title}</h2>
              {fact.body.map((part, j) => (
                <p key={j}>{inline(part)}</p>
              ))}
            </SFact>
          ))}
        </SFacts>
      )}
    </SWrap>
  );
};
