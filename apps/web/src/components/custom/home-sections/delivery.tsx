'use client';

import { Icon } from '@fitpack/ui-web';
import { splitWindows } from '@/lib/delivery-windows';
import { routes } from '@/lib/routes';
import { useHref, useText } from '../locale-provider';
import { TEXT } from './data';
import { Landscape, Route } from './landscape';
import {
  KmCounter,
  SDawn,
  SDay,
  SDistance,
  SFill,
  SMarker,
  SMoon,
  SNight,
  SPart,
  SScene,
  SStage,
  SStars,
  SSun,
  STrack,
  SZone,
} from './scene-styles';
import { SHead, SInner, SSection, SZoneLink } from './styles';
import type { TDeliveryProps } from './types';

/**
 * One round of the van while the page scrolls: the first house gets its box in the evening, the
 * second one in the morning. The scale below shows how far from the centre the van is.
 * Without scroll-driven animations the night and the day stand next to each other.
 */
export const HomeDelivery = ({ windows, zones }: TDeliveryProps) => {
  const text = useText(TEXT).delivery;
  const href = useHref();
  const { evening, morning } = splitWindows(windows);
  const hasOuterZone = zones.some((z) => Number(z.surcharge) > 0);
  const part = (title: string, body: string, times: string[]) => (
    <SPart>
      <h3>{title}</h3>
      <ul>
        {times.map((time) => (
          <li key={time}>{time}</li>
        ))}
      </ul>
      <p>{body}</p>
    </SPart>
  );
  return (
    <SSection aria-labelledby="home-delivery">
      <KmCounter />
      <STrack>
        <div>
          <SInner>
            <SHead>
              <div>
                <h2 id="home-delivery">{text.title}</h2>
                <p>{text.intro}</p>
              </div>
            </SHead>
          </SInner>
          {evening.length > 0 && morning.length > 0 && (
            <SScene>
              <SStage>
                <SNight>
                  <SDawn aria-hidden="true" />
                  <SStars aria-hidden="true" />
                  <SMoon aria-hidden="true">
                    <Icon name="moon" size={96} />
                  </SMoon>
                  <Landscape time="night" />
                  {part(text.evening, text.eveningText, evening)}
                </SNight>
                <SDay>
                  <SSun aria-hidden="true" />
                  <Landscape time="day" />
                  {part(text.morning, text.morningText, morning)}
                </SDay>
                <Route />
              </SStage>
            </SScene>
          )}
          <SInner>
            <SDistance>
              <SFill $hasOuterZone={hasOuterZone} aria-hidden="true" />
              <SMarker aria-hidden="true" />
              <SZone $zone={hasOuterZone ? 'inner' : 'only'}>
                <strong>{text.near[0]}</strong> {text.near[1]}
              </SZone>
              {hasOuterZone && (
                <SZone $zone="outer">
                  <strong>{text.far[0]}</strong> {text.far[1]}
                </SZone>
              )}
              <SZoneLink href={href(routes.deliveryAreas)}>{text.map}</SZoneLink>
            </SDistance>
          </SInner>
        </div>
      </STrack>
    </SSection>
  );
};
