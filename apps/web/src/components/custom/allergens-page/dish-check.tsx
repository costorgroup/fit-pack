import { mealPhotoUrl } from '@fitpack/contracts';
import { Button, Icon } from '@fitpack/ui-web';
import { useState } from 'react';
import { allergenName, dishName } from '@/lib/i18n/content';
import { publicEnv } from '@/lib/public-env';
import { useSiteLocale, useText } from '../locale-provider';
import { TEXT } from './data';
import { SCheck, SCount, SNames, SNote, SPhotos, SPicks, SResult } from './styles';
import type { TDishCheckProps } from './types';

const PHOTOS = 5;

/** Marks allergens and counts the dishes of the menu whose data leaves them out. */
export const DishCheck = ({ allergens, dishes }: TDishCheckProps) => {
  const text = useText(TEXT);
  const locale = useSiteLocale();
  const [picked, setPicked] = useState<string[]>([]);
  // Incomplete data never counts as "without".
  const left = dishes.filter(
    (d) =>
      picked.length === 0 ||
      (d.allergenDataComplete &&
        ![...d.contains, ...d.mayContain, ...d.crossContact].some((a) => picked.includes(a.code))),
  );
  const names = allergens
    .filter((a) => picked.includes(a.code))
    .map((a) => allergenName(a, locale))
    .join(', ');
  const toggle = (code: string) =>
    setPicked((now) => (now.includes(code) ? now.filter((c) => c !== code) : [...now, code]));
  return (
    <SCheck aria-labelledby="dish-check">
      <div>
        <h2 id="dish-check">{text.title}</h2>
        <p>{text.intro}</p>
        <SPicks>
          {allergens.map((a) => {
            const isPicked = picked.includes(a.code);
            return (
              <li key={a.code}>
                <button type="button" aria-pressed={isPicked} onClick={() => toggle(a.code)}>
                  {isPicked && <Icon name="close" size={16} />}
                  <span>{allergenName(a, locale)}</span>
                </button>
              </li>
            );
          })}
        </SPicks>
        {picked.length > 0 && (
          <Button variant="ghost" onClick={() => setPicked([])}>
            {text.clear}
          </Button>
        )}
      </div>
      <SResult>
        <div role="status">
          {/* A new key plays the entrance again. */}
          <SCount key={left.length}>{left.length}</SCount>
          <p>{text.of(dishes.length)}</p>
          <SNames>{names ? `${text.without}: ${names}` : text.any}</SNames>
        </div>
        <SPhotos aria-hidden="true">
          {left
            .filter((d) => d.photoPath && !d.photoPath.endsWith('/bez-fotografije.jpg'))
            .slice(0, PHOTOS)
            .map((d) => (
              // eslint-disable-next-line @next/next/no-img-element -- already sized, served by the API
              <img
                key={d.name}
                src={mealPhotoUrl(publicEnv.apiUrl, d.photoPath) ?? undefined}
                alt=""
                title={dishName(d, locale)}
              />
            ))}
        </SPhotos>
      </SResult>
      <SNote>
        <Icon name="info" size={22} />
        <span>{text.note}</span>
      </SNote>
    </SCheck>
  );
};
