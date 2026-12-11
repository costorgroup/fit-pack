'use client';

import { ButtonLink } from '@fitpack/ui-web';
import { routes } from '@/lib/routes';
import { MealVisual } from '../meal-visual';
import { StoreButtons } from '../store-buttons';
import { HERO_POINTS } from './data';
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

export const HomeHero = ({ registerUrl, appStoreUrl, playStoreUrl }: THomeHeroProps) => (
  <SSection aria-labelledby="home-hero-title">
    <SInner>
      <SCopy>
        <SEyebrow>
          <span>Kragujevac</span>
          Pripremljeni obroci sa dostavom
        </SEyebrow>
        <STitle id="home-hero-title">
          Planirani obroci, <SMark>dostavljeni</SMark> kad vama odgovara
        </STitle>
        <SLead>
          Izaberite plan, obroke i dvočasovni termin dostave. Jelovnik znate unapred, izmene pravite
          do jasno označenog roka, a alergene vodimo odvojeno od namirnica koje ne volite.
        </SLead>
        <SActions>
          {registerUrl && (
            <ButtonLink
              href={registerUrl}
              size="lg"
              endIcon={
                <SArrow viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M5 12h14m-6-6 6 6-6 6" />
                </SArrow>
              }
            >
              Napravi nalog
            </ButtonLink>
          )}
          <ButtonLink
            href={routes.howItWorks}
            size="lg"
            variant={registerUrl ? 'outline' : 'primary'}
          >
            Kako funkcioniše
          </ButtonLink>
        </SActions>
        <StoreButtons appStoreUrl={appStoreUrl} playStoreUrl={playStoreUrl} />
        <SPoints>
          {HERO_POINTS.map((point) => (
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
