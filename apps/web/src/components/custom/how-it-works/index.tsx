'use client';

import { ButtonLink } from '@fitpack/ui-web';
import { toSections } from '@/lib/cms-sections';
import { defineText } from '@/lib/i18n/locale';
import { routes } from '@/lib/routes';
import { CtaCard } from '../cta-card';
import { useHref, useText } from '../locale-provider';
import { StepRow } from './step-row';
import { SActions, SHero, SLead, SMark, SSteps, STitle, SWrap } from './styles';
import type { THowItWorksProps } from './types';

const TEXT = defineText({
  sr: { plan: 'Napravi plan', menu: 'Pogledaj meni' },
  en: { plan: 'Make a plan', menu: 'See the menu' },
});

/** The published "Kako funkcioniše" text (admin → Sadržaj sajta) as illustrated steps. */
export const HowItWorks = ({ page, registerUrl }: THowItWorksProps) => {
  const text = useText(TEXT);
  const href = useHref();
  const words = page.title.split(' ');
  const last = words.pop();
  return (
    <SWrap>
      <SHero>
        <STitle>
          {words.join(' ')} <SMark>{last}</SMark>
        </STitle>
        {page.summary && <SLead>{page.summary}</SLead>}
        <SActions>
          {registerUrl && (
            <ButtonLink href={registerUrl} size="lg">
              {text.plan}
            </ButtonLink>
          )}
          <ButtonLink href={href(routes.weeklyMenu)} size="lg" variant="outline">
            {text.menu}
          </ButtonLink>
        </SActions>
      </SHero>
      <SSteps>
        {toSections(page.body).map((step, i) => (
          <StepRow key={step.title} step={step} index={i} />
        ))}
      </SSteps>
      <CtaCard registerUrl={registerUrl} />
    </SWrap>
  );
};
