'use client';

import { groupFoodTiles } from '@fitpack/contracts';
import { Button, FoodGroupPicture, Icon } from '@fitpack/ui-web';
import { useId, useState } from 'react';
import { ChoiceTiles } from '../choice-tiles';
import { SChevron, SCount, SGroup, SGroups, SHead, SInner, SPanel, SPicture } from './styles';
import type { TFoodGroupsProps } from './types';

/** Foods to leave out, one category open at a time, so the screen stays short. */
export const FoodGroups = ({ tiles, excluded, onChange }: TFoodGroupsProps) => {
  const id = useId();
  const [openName, setOpenName] = useState<string | null>(null);
  const picked = tiles.filter((t) => excluded.has(t.id)).map((t) => t.id);
  return (
    <SGroups>
      {groupFoodTiles(tiles).map((group, i) => {
        const isOpen = group.name === openName;
        const ids = group.tiles.map((t) => t.id);
        const out = group.tiles.filter((t) => excluded.has(t.id));
        const isAllOut = out.length === ids.length;
        const others = picked.filter((p) => !ids.includes(p));
        const cover = group.tiles.find((t) => t.svgMarkup || t.illustration);
        return (
          <SGroup key={group.name} data-open={isOpen}>
            <SHead
              type="button"
              aria-expanded={isOpen}
              aria-controls={`${id}-${i}`}
              onClick={() => setOpenName(isOpen ? null : group.name)}
            >
              <SPicture aria-hidden="true">
                <FoodGroupPicture
                  illustration={cover?.illustration}
                  svgMarkup={cover?.svgMarkup}
                  size={36}
                />
              </SPicture>
              <span>
                <strong>{group.name}</strong>
                <small data-out={out.length > 0}>
                  {(out.length > 0 ? out : group.tiles).map((t) => t.label).join(', ')}
                </small>
              </span>
              {out.length > 0 && <SCount>Bez {out.length}</SCount>}
              <SChevron data-chevron aria-hidden="true">
                <Icon name="chevronDown" size={20} />
              </SChevron>
            </SHead>
            <SPanel id={`${id}-${i}`} $open={isOpen} inert={!isOpen}>
              <SInner>
                <div>
                  <ChoiceTiles
                    legend={`${group.name}: šta ne jedete`}
                    hideLegend
                    tone="exclude"
                    options={group.tiles.map((t) => ({
                      value: t.id,
                      label: t.label,
                      illustration: t.illustration,
                      svgMarkup: t.svgMarkup,
                    }))}
                    selected={out.map((t) => t.id)}
                    onChange={(next) => onChange([...others, ...next])}
                  />
                  {ids.length > 1 && (
                    <Button
                      variant="ghost"
                      onClick={() => onChange(isAllOut ? others : [...others, ...ids])}
                    >
                      {isAllOut ? 'Vrati sve' : 'Ne jedem ništa od ovoga'}
                    </Button>
                  )}
                </div>
              </SInner>
            </SPanel>
          </SGroup>
        );
      })}
    </SGroups>
  );
};
