'use client';

import { ButtonLink } from '@fitpack/ui-web';
import { routes } from '@/lib/routes';
import { useHref, useText } from '../locale-provider';
import { MealVisual } from '../meal-visual';
import { StoreButtons } from '../store-buttons';
import { TEXT } from './data';
import {
  SActions,
  SArrow,
  SCopy,
  SEyebrow,
  SInner,
  SLead,
  SMark,
  SPoints,
  SSection,
  STitle,
  SVisual,
} from './styles';
import type { THomeHeroProps } from './types';

export const HomeHero = ({ city, appStoreUrl, playStoreUrl }: THomeHeroProps) => {
  const text = useText(TEXT);
  const href = useHref();
  return (
    <SSection aria-labelledby="home-hero-title">
      <SInner>
        <SCopy>
          <SEyebrow>
            <span>{city}</span>
            {text.eyebrow}
          </SEyebrow>
          <STitle id="home-hero-title">
            {text.title} <SMark>{text.mark}</SMark>
          </STitle>
          <SLead>{text.lead}</SLead>
          <SActions>
            <ButtonLink
              href={href(routes.mealPlans)}
              size="lg"
              endIcon={
                <SArrow viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12h14m-6-6 6 6-6 6" />
                </SArrow>
              }
            >
              {text.plans}
            </ButtonLink>
            <ButtonLink href={href(routes.weeklyMenu)} size="lg" variant="outline">
              {text.menu}
            </ButtonLink>
          </SActions>
          {(appStoreUrl || playStoreUrl) && (
            <StoreButtons appStoreUrl={appStoreUrl} playStoreUrl={playStoreUrl} />
          )}
          <SPoints>
            {text.points.map((point) => (
              <li key={point}>
                <svg viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3.5 8.5l3 3 6-7" />
                </svg>
                {point}
              </li>
            ))}
          </SPoints>
        </SCopy>
        <SVisual>
          <MealVisual />
        </SVisual>
      </SInner>
    </SSection>
  );
};
