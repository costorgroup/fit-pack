'use client';

import { CmsArticle } from '../cms-article';
import { CtaCard } from '../cta-card';
import { SHero, SLead, SMark, STitle, SWrap } from '../how-it-works/styles';
import { useText } from '../locale-provider';
import { TEXT } from './data';
import { DishCheck } from './dish-check';
import { SPolicy } from './styles';
import type { TAllergensPageProps } from './types';

/** Allergen overview of the menu, then the published policy with its review status. */
export const AllergensPage = ({
  page,
  fallbackTitle,
  allergens,
  dishes,
  registerUrl,
}: TAllergensPageProps) => {
  const text = useText(TEXT);
  const words = (page?.title ?? fallbackTitle).split(' ');
  const last = words.pop();
  return (
    <SWrap>
      <SHero>
        <STitle>
          {words.join(' ')} <SMark>{last}</SMark>
        </STitle>
        {page?.summary && <SLead>{page.summary}</SLead>}
      </SHero>
      {allergens.length > 0 && dishes.length > 0 && (
        <DishCheck allergens={allergens} dishes={dishes} />
      )}
      <SPolicy aria-labelledby="allergen-policy">
        <h2 id="allergen-policy">{text.policy}</h2>
        <CmsArticle page={page} fallbackTitle={fallbackTitle} showTitle={false} />
      </SPolicy>
      <CtaCard registerUrl={registerUrl} />
    </SWrap>
  );
};
