'use client';

import { FoodGroupPicture, Icon } from '@fitpack/ui-web';
import { useId } from 'react';
import { SBadge, SCaption, SFieldset, SGrid, SInput, SLabel, SLegend, STile } from './styles';
import type { TChoiceTilesProps } from './types';

const BADGE_ICON = { select: 'check', exclude: 'close', flag: 'exclamation' } as const;

/** Large tiles fill their rows: 2 and 4 in pairs, 3 in one row, more in threes. */
const largeColumns = (count: number) => (count === 2 || count === 4 ? 2 : Math.min(count, 3));

/** Picture tiles over real checkboxes/radios, so keyboard and screen readers just work. */
export const ChoiceTiles = ({
  legend,
  hideLegend = false,
  options,
  selected,
  onChange,
  multiple = true,
  tone = 'select',
  size = 'md',
}: TChoiceTilesProps) => {
  const name = useId();
  const iconSize = size === 'lg' ? 72 : 56;
  return (
    <SFieldset>
      <SLegend $hidden={hideLegend}>{legend}</SLegend>
      <SGrid $size={size} $columns={largeColumns(options.length)}>
        {options.map((option) => {
          const checked = selected.includes(option.value);
          return (
            <STile key={option.value} $tone={tone} $size={size} $disabled={!!option.disabled}>
              <SInput
                type={multiple ? 'checkbox' : 'radio'}
                name={name}
                value={option.value}
                checked={checked}
                disabled={option.disabled}
                onChange={() =>
                  onChange(
                    multiple
                      ? checked
                        ? selected.filter((v) => v !== option.value)
                        : [...selected, option.value]
                      : [option.value],
                  )
                }
              />
              <SBadge $tone={tone} aria-hidden="true">
                <Icon name={BADGE_ICON[tone]} size={14} strokeWidth={3} />
              </SBadge>
              <FoodGroupPicture
                illustration={option.illustration}
                svgMarkup={option.svgMarkup}
                size={iconSize}
              />
              <SLabel data-label>{option.label}</SLabel>
              {option.caption && <SCaption>{option.caption}</SCaption>}
            </STile>
          );
        })}
      </SGrid>
    </SFieldset>
  );
};
