'use client';

import { mealPhotoUrl } from '@fitpack/contracts';
import { ButtonLink, Icon, IconButton, SegmentedControl } from '@fitpack/ui-web';
import { useRef, useState } from 'react';
import { dishName, programName } from '@/lib/i18n/content';
import { publicEnv } from '@/lib/public-env';
import { routes } from '@/lib/routes';
import { useHref, useSiteLocale, useText } from '../locale-provider';
import { TEXT } from './data';
import { pickDishes } from './pick';
import { SArrows, SDish, SDishes, SHead, SInner, SPills, SSection, STools } from './styles';
import type { TDishesProps } from './types';

/** Dishes of the published menu for the picked diet, in a row that scrolls sideways. */
export const HomeDishes = ({ menu, programs }: TDishesProps) => {
  const text = useText(TEXT).dishes;
  const locale = useSiteLocale();
  const href = useHref();
  const [diet, setDiet] = useState(programs[0]?.id);
  const rail = useRef<HTMLUListElement>(null);
  const dishes = pickDishes(menu, diet);
  const turn = (direction: 1 | -1) =>
    rail.current?.scrollBy({
      left: direction * rail.current.clientWidth * 0.7,
      behavior: 'smooth',
    });
  if (pickDishes(menu, undefined, 1).length === 0) return null;
  return (
    <SSection aria-labelledby="home-dishes">
      <SInner>
        <SHead>
          <div>
            <h2 id="home-dishes">{text.title}</h2>
            <p>{text.intro}</p>
          </div>
          <ButtonLink href={href(routes.weeklyMenu)} variant="outline">
            {text.all}
          </ButtonLink>
        </SHead>
        <STools>
          {diet && (
            <SPills>
              <SegmentedControl
                legend={text.diet}
                options={programs.map((p) => ({ value: p.id, label: programName(p, locale) }))}
                value={diet}
                onChange={setDiet}
              />
            </SPills>
          )}
          <SArrows>
            <IconButton
              label={text.back}
              icon={<Icon name="chevronLeft" />}
              variant="outline"
              onClick={() => turn(-1)}
            />
            <IconButton
              label={text.forward}
              icon={<Icon name="chevronRight" />}
              variant="outline"
              onClick={() => turn(1)}
            />
          </SArrows>
        </STools>
      </SInner>
      {/* A new diet starts from its first dish. */}
      <SDishes key={diet} ref={rail} tabIndex={0} aria-labelledby="home-dishes">
        {dishes.map((dish) => {
          const kcal = dish.nutrition.find((n) => n.code === 'ENERGY_KCAL')?.amount.split('.')[0];
          return (
            <SDish key={dish.name}>
              {/* eslint-disable-next-line @next/next/no-img-element -- already sized, served by the API */}
              <img
                src={mealPhotoUrl(publicEnv.apiUrl, dish.photoPath) ?? undefined}
                alt=""
                loading="lazy"
                width={480}
                height={320}
              />
              <div>
                <h3>{dishName(dish, locale)}</h3>
                {kcal && <p>≈ {kcal} kcal</p>}
              </div>
            </SDish>
          );
        })}
      </SDishes>
    </SSection>
  );
};
