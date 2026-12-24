'use client';

import { ButtonLink, Icon } from '@fitpack/ui-web';
import { useEffect, useRef, useState } from 'react';
import { toSections } from '@/lib/cms-sections';
import { routes } from '@/lib/routes';
import { CtaCard } from '../cta-card';
import { SActions, SHero, SLead, SMark, STitle, SWrap } from '../how-it-works/styles';
import { useHref, useText } from '../locale-provider';
import { inline } from '../rich-text';
import { SECTION_ICONS, TEXT } from './data';
import { MealLabel } from './meal-label';
import { SGuide, SIcon, SSection, SSections, SStage } from './styles';
import type { TFoodSafetyProps } from './types';

/** The published "Hrana i bezbednost" text next to a label that shows what each part means. */
export const FoodSafety = ({ page, registerUrl }: TFoodSafetyProps) => {
  const text = useText(TEXT);
  const href = useHref();
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const sections = toSections(page.body);
  useEffect(() => {
    if (!list.current) return;
    const items = [...list.current.children];
    // The section that crosses the upper middle of the screen is the one being read.
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((e) => e.isIntersecting);
        if (entry) setActive(items.indexOf(entry.target));
      },
      { rootMargin: '-40% 0px -59% 0px' },
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [sections.length]);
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
          <ButtonLink href={href(routes.allergens)} size="lg">
            {text.allergens}
          </ButtonLink>
          <ButtonLink href={href(routes.weeklyMenu)} size="lg" variant="outline">
            {text.menu}
          </ButtonLink>
        </SActions>
      </SHero>
      <SGuide>
        <SStage>
          <MealLabel active={active} />
        </SStage>
        <SSections ref={list}>
          {sections.map((section, i) => (
            <SSection key={section.title}>
              <SIcon $isActive={i === active} aria-hidden="true">
                <Icon name={SECTION_ICONS[i] ?? 'check'} size={26} />
              </SIcon>
              <div>
                <h2>{section.title}</h2>
                {section.body.map((part, j) => (
                  <p key={j}>{inline(part)}</p>
                ))}
              </div>
            </SSection>
          ))}
        </SSections>
      </SGuide>
      <CtaCard registerUrl={registerUrl} />
    </SWrap>
  );
};
